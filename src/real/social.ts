import { create } from 'zustand';
import { joinRoom, type Room } from 'trystero';
import type { Look } from '../realtour/GuideCharacter';
import { shrinkPhoto, useProfile } from '../state/profile';
import { haversine } from './commons';

/**
 * Live travelers — peer-to-peer (WebRTC) via Trystero with public Nostr relays for discovery.
 * No PriBha server: presence, chat and push-to-talk voice go directly between browsers.
 */
const APP = { appId: 'pribha-world-sk-v1' };

export interface Traveler {
  id: string;
  name: string;
  country: string;
  look?: Look;
  photo?: string;
  lat?: number;
  lon?: number;
  heading?: number | null;
  talking?: boolean;
  gesture?: string;
  seen: number;
}

export interface ChatMsg {
  id: string;
  scope: 'global' | 'place';
  from: string;
  name: string;
  country: string;
  text: string;
  at: number;
  mine?: boolean;
}

type Hello = { name: string; country: string; look: Look; photo?: string };
type Pos = { lat: number; lon: number; heading: number | null };
type ChatPayload = { scope: 'global' | 'place'; text: string; name: string; country: string; at: number };
type Signal = { kind: 'talk' | 'emote'; value: string | boolean };

interface SocialState {
  status: 'off' | 'connecting' | 'live' | 'error' | 'private';
  /** Per-session safety controls. */
  muted: Record<string, true>;
  blocked: Record<string, true>;
  place: string;
  peers: Record<string, Traveler>;
  globalCount: number;
  messages: ChatMsg[];
  mic: 'off' | 'ready' | 'talking' | 'denied';
  unread: number;
}

export const useSocial = create<SocialState>(() => ({ status: 'off', place: '', peers: {}, globalCount: 0, messages: [], mic: 'off', unread: 0, muted: {}, blocked: {} }));

let placeRoom: Room | null = null;
let globalRoom: Room | null = null;
let sendHello: ((d: Hello, o?: { target?: string }) => Promise<void>) | null = null;
let sendPos: ((d: Pos) => Promise<void>) | null = null;
let sendChatPlace: ((d: ChatPayload) => Promise<void>) | null = null;
let sendChatGlobal: ((d: ChatPayload) => Promise<void>) | null = null;
let sendSignal: ((d: Signal) => Promise<void>) | null = null;
let micStream: MediaStream | null = null;
let myPos: Pos | null = null;
const audio = new Map<string, { el: HTMLAudioElement; gain: GainNode }>();
let actx: AudioContext | null = null;

/** A 96 px copy of your photo, shared with travelers you meet. */
let smallPhoto = '';
let smallFor = '';
export async function preparePhoto() {
  const full = useProfile.getState().photo;
  if (full === smallFor) return;
  smallFor = full;
  smallPhoto = await shrinkPhoto(full);
}
const safePhoto = (x: unknown) => (typeof x === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x) && x.length < 24000 ? x : undefined);

const me = (): Hello => {
  const p = useProfile.getState();
  return { name: p.name.slice(0, 24) || 'Traveler', country: p.country, look: p.look, photo: smallPhoto };
};
const patch = (id: string, t: Partial<Traveler>) =>
  !useSocial.getState().blocked[id] &&
  useSocial.setState((s) => ({ peers: { ...s.peers, [id]: { ...(s.peers[id] ?? { id, name: '…', country: '', seen: 0 }), ...t, seen: Date.now() } } }));
const addMsg = (m: ChatMsg) =>
  !useSocial.getState().blocked[m.from ?? ''] &&
  useSocial.setState((s) => ({ messages: [...s.messages.slice(-199), m], unread: m.mine ? s.unread : s.unread + 1 }));

/** Volume by real-world distance between you and the other traveler (full within 5 m, silent past ~120 m). */
function updateGain(id: string) {
  const a = audio.get(id);
  const p = useSocial.getState().peers[id];
  if (!a) return;
  const { muted, blocked } = useSocial.getState();
  if (muted[id] || blocked[id]) {
    a.gain.gain.value = 0;
    return;
  }
  if (!myPos || p?.lat === undefined || p.lon === undefined) {
    a.gain.gain.value = 0.6;
    return;
  }
  const d = haversine(myPos.lat, myPos.lon, p.lat, p.lon!);
  a.gain.gain.value = d < 5 ? 1 : Math.max(0, 1 - d / 120);
}

/** Mute a traveler's voice for this session. */
export function mutePeer(id: string, on: boolean) {
  useSocial.setState((s) => {
    const muted = { ...s.muted };
    if (on) muted[id] = true;
    else delete muted[id];
    return { muted };
  });
  updateGain(id);
}

/** Block a traveler: hide them, their messages and their voice for this session. */
export function blockPeer(id: string) {
  useSocial.setState((s) => {
    const peers = { ...s.peers };
    delete peers[id];
    return { blocked: { ...s.blocked, [id]: true }, peers, messages: s.messages.filter((m) => m.from !== id) };
  });
  updateGain(id);
}

export async function connect(destId: string) {
  await preparePhoto();
  if (useProfile.getState().privateMode) {
    disconnectAll();
    useSocial.setState({ status: 'private', place: destId, peers: {} });
    return;
  }
  if (useSocial.getState().place === destId && placeRoom) return;
  await leavePlace();
  useSocial.setState({ status: 'connecting', place: destId, peers: {} });
  try {
    if (!globalRoom) {
      globalRoom = joinRoom(APP, 'lobby');
      const g = globalRoom.makeAction<ChatPayload>('chat');
      sendChatGlobal = (d) => g.send(d);
      g.onMessage((d, ctx) => addMsg({ id: `${ctx.peerId}-${d.at}`, scope: 'global', from: ctx.peerId, name: d.name, country: d.country, text: String(d.text).slice(0, 500), at: d.at }));
      const count = () => useSocial.setState({ globalCount: Object.keys(globalRoom?.getPeers() ?? {}).length });
      globalRoom.onPeerJoin(count);
      globalRoom.onPeerLeave(count);
    }
    const room = joinRoom(APP, `place-${destId}`);
    placeRoom = room;
    const hello = room.makeAction<Hello>('hello');
    const pos = room.makeAction<Pos>('pos');
    const chat = room.makeAction<ChatPayload>('chat');
    const signal = room.makeAction<Signal>('signal');
    const sh = (d: Hello, o?: { target?: string }) => hello.send(d, o);
    const sp = (d: Pos) => pos.send(d);
    sendHello = sh;
    sendPos = sp;
    sendChatPlace = (d) => chat.send(d);
    sendSignal = (d) => signal.send(d);
    hello.onMessage((d, ctx) => patch(ctx.peerId, { name: String(d.name).slice(0, 24), country: String(d.country).slice(0, 2), look: d.look, photo: safePhoto(d.photo) }));
    pos.onMessage((d, ctx) => {
      patch(ctx.peerId, { lat: Number(d.lat), lon: Number(d.lon), heading: d.heading });
      updateGain(ctx.peerId);
    });
    chat.onMessage((d, ctx) => addMsg({ id: `${ctx.peerId}-${d.at}`, scope: 'place', from: ctx.peerId, name: d.name, country: d.country, text: String(d.text).slice(0, 500), at: d.at }));
    signal.onMessage((d, ctx) => {
      if (d.kind === 'talk') patch(ctx.peerId, { talking: !!d.value });
      else {
        patch(ctx.peerId, { gesture: String(d.value) });
        window.setTimeout(() => patch(ctx.peerId, { gesture: undefined }), 2600);
      }
    });
    room.onPeerJoin(({ peerId }) => {
      patch(peerId, {});
      void sh(me(), { target: peerId });
      if (myPos) void sp(myPos);
      if (micStream) void room.addStream(micStream, { target: peerId });
    });
    room.onPeerLeave(({ peerId }) => {
      useSocial.setState((s) => {
        const peers = { ...s.peers };
        delete peers[peerId];
        return { peers };
      });
      audio.get(peerId)?.el.remove();
      audio.delete(peerId);
    });
    room.onPeerStream((stream, { peerId }) => {
      actx ??= new AudioContext();
      const el = new Audio();
      el.srcObject = stream;
      el.muted = true; // Chrome needs the element attached for WebAudio to receive remote audio
      void el.play().catch(() => {});
      const gain = actx.createGain();
      actx.createMediaStreamSource(stream).connect(gain).connect(actx.destination);
      audio.set(peerId, { el, gain });
      updateGain(peerId);
    });
    useSocial.setState({ status: 'live' });
    void sh(me());
  } catch {
    useSocial.setState({ status: 'error' });
  }
}

export async function leavePlace() {
  audio.forEach((a) => a.el.remove());
  audio.clear();
  const r = placeRoom;
  placeRoom = null;
  sendHello = sendPos = sendChatPlace = sendSignal = null;
  await r?.leave();
  useSocial.setState({ peers: {}, place: '' });
}

export function disconnectAll() {
  void leavePlace();
  void globalRoom?.leave();
  globalRoom = null;
  micStream?.getTracks().forEach((t) => t.stop());
  micStream = null;
  useSocial.setState({ status: 'off', mic: 'off', globalCount: 0 });
}

let lastPos = 0;
export function sharePosition(p: Pos) {
  myPos = p;
  Object.keys(useSocial.getState().peers).forEach(updateGain);
  const now = Date.now();
  if (now - lastPos < 700) return;
  lastPos = now;
  void sendPos?.(p);
}

export function reannounce() {
  void preparePhoto().then(() => sendHello?.(me()));
}

export function sendChat(scope: 'global' | 'place', text: string) {
  const t = text.trim().slice(0, 500);
  if (!t) return;
  const m = me();
  const payload: ChatPayload = { scope, text: t, name: m.name, country: m.country, at: Date.now() };
  void (scope === 'global' ? sendChatGlobal : sendChatPlace)?.(payload);
  addMsg({ id: `me-${payload.at}`, scope, from: 'me', name: m.name, country: m.country, text: t, at: payload.at, mine: true });
}

export function sendEmote(gesture: string) {
  void sendSignal?.({ kind: 'emote', value: gesture });
}

/** Push-to-talk: the first press asks for the microphone; afterwards it just opens and closes it. */
export async function setTalking(on: boolean) {
  if (on && !micStream) {
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      micStream.getAudioTracks().forEach((t) => (t.enabled = false));
      if (placeRoom) await placeRoom.addStream(micStream);
    } catch {
      useSocial.setState({ mic: 'denied' });
      return;
    }
  }
  if (!micStream) return;
  micStream.getAudioTracks().forEach((t) => (t.enabled = on));
  useSocial.setState({ mic: on ? 'talking' : 'ready' });
  void sendSignal?.({ kind: 'talk', value: on });
}
