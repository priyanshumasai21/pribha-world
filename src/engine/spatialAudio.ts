/**
 * Binaural spatial audio from real field recordings (Freesound, Creative Commons).
 * Each destination gets a few recordings placed around you; they pan with HRTF as you turn.
 */
export interface SoundCredit {
  name: string;
  username: string;
  license: string;
  url: string;
}

const QUERIES: Record<string, [string, number][]> = {
  myeongdong: [['seoul street market crowd', 0], ['street food sizzling', 120], ['korea crosswalk signal', 240]],
  gyeongbokgung: [['korean temple bell', 30], ['wind chimes', 150], ['birds courtyard', 270]],
  hanriver: [['river water flowing', 0], ['bicycle bell park', 120], ['han river seoul', 240]],
  'hongdae-namsan': [['street busking guitar', 0], ['seoul night street', 130], ['wind hilltop city', 250]],
  busan: [['ocean waves beach', 0], ['seagulls harbour', 120], ['beach crowd', 240]],
  jeju: [['ocean waves rocks', 0], ['wind grass field', 140], ['seagulls', 260]],
};

export class SpatialAudio {
  private ctx: AudioContext | null = null;
  private nodes: { src: AudioBufferSourceNode; gain: GainNode }[] = [];
  private master: GainNode | null = null;
  credits: SoundCredit[] = [];

  async start(destId: string, token: string, onCredits: (c: SoundCredit[]) => void) {
    this.stop();
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(ctx.destination);
    const list = QUERIES[destId] ?? QUERIES.myeongdong;
    this.credits = [];
    await Promise.all(
      list.map(async ([q, az]) => {
        const params = new URLSearchParams({ query: q, fields: 'id,name,username,license,previews,url', filter: 'duration:[20 TO 600]', page_size: '3', token });
        const r = await fetch(`https://freesound.org/apiv2/search/text/?${params}`);
        if (!r.ok) throw new Error(r.status === 401 ? 'Freesound rejected the key' : 'Freesound search failed');
        const j = (await r.json()) as { results: { name: string; username: string; license: string; url: string; previews: Record<string, string> }[] };
        const hit = j.results[0];
        if (!hit) return;
        const buf = await (await fetch(hit.previews['preview-hq-mp3'])).arrayBuffer();
        const audio = await ctx.decodeAudioData(buf);
        if (this.ctx !== ctx) return;
        const src = ctx.createBufferSource();
        src.buffer = audio;
        src.loop = true;
        const panner = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1, positionX: Math.sin((az * Math.PI) / 180) * 3, positionY: 0, positionZ: -Math.cos((az * Math.PI) / 180) * 3 });
        const gain = ctx.createGain();
        gain.gain.value = 0.6;
        src.connect(gain).connect(panner).connect(this.master!);
        src.start(0, Math.random() * Math.max(0, audio.duration - 1));
        this.nodes.push({ src, gain });
        this.credits.push({ name: hit.name, username: hit.username, license: hit.license, url: hit.url });
      }),
    );
    onCredits(this.credits);
  }

  /** Turn your head: heading in degrees, 0 = north. */
  setHeading(deg: number) {
    const l = this.ctx?.listener;
    if (!l) return;
    const r = (deg * Math.PI) / 180;
    if (l.forwardX) {
      l.forwardX.value = Math.sin(r);
      l.forwardY.value = 0;
      l.forwardZ.value = -Math.cos(r);
      l.upY.value = 1;
    } else (l as unknown as { setOrientation: (...a: number[]) => void }).setOrientation(Math.sin(r), 0, -Math.cos(r), 0, 1, 0);
  }

  setVolume(v: number) {
    if (this.master) this.master.gain.value = v;
  }

  stop() {
    this.nodes.forEach((n) => {
      try {
        n.src.stop();
      } catch {
        /* already stopped */
      }
    });
    this.nodes = [];
    void this.ctx?.close();
    this.ctx = null;
  }
}

export const spatialAudio = new SpatialAudio();
