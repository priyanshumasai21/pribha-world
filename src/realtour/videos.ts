/**
 * Real 360° video tours, played through YouTube's official embedded player.
 * Built-ins come from the creators' public YouTube pages (official city channels where possible).
 * Users can add any other YouTube 360° video by link or search.
 */
export interface TourVideo {
  id: string; // YouTube video ID
  title: string;
  channel: string;
  city: string;
  /** Place keys the guide narrates about, in the order the video roughly visits them. */
  places: PlaceKey[];
  source?: string; // where we found it
  custom?: boolean;
}

export type PlaceKey =
  | 'seoul'
  | 'gyeongbokgung'
  | 'gwanghwamun'
  | 'deoksugung'
  | 'myeongdong'
  | 'namsan'
  | 'seoullo'
  | 'busan'
  | 'haeundae'
  | 'busan-sea'
  | 'jeju'
  | 'bukchon'
  | 'hanriver'
  | 'banpo'
  | 'hongdae'
  | 'gamcheon'
  | 'olle'
  | 'haenyeo';

export const PLACE_NAMES: Record<PlaceKey, string> = {
  seoul: 'Seoul',
  gyeongbokgung: 'Gyeongbokgung Palace',
  gwanghwamun: 'Gwanghwamun Square',
  deoksugung: 'Deoksugung Palace',
  myeongdong: 'Myeongdong',
  namsan: 'Namsan & N Seoul Tower',
  seoullo: 'Seoullo 7017',
  busan: 'Busan',
  haeundae: 'Haeundae Beach',
  'busan-sea': 'Busan’s sea',
  jeju: 'Jeju Island',
  bukchon: 'Bukchon Hanok Village',
  hanriver: 'Han River',
  banpo: 'Banpo Bridge',
  hongdae: 'Hongdae',
  gamcheon: 'Gamcheon Culture Village',
  olle: 'Jeju Olle Trail',
  haenyeo: 'Jeju haenyeo divers',
};

export const BUILTIN_VIDEOS: TourVideo[] = [
  {
    id: 'FymAubx1lGk',
    title: 'Seoul, South Korea — 4K Interactive 360° Walking Tour',
    channel: 'LEO SCOTIA',
    city: 'Seoul',
    places: ['gyeongbokgung', 'gwanghwamun', 'deoksugung', 'myeongdong', 'seoul'],
    source: 'youtube.com/watch?v=FymAubx1lGk',
  },
  {
    id: 'Xo9j3F7FECU',
    title: 'SEOUL 360: Seoullo 7017',
    channel: 'Seoul Metropolitan Government',
    city: 'Seoul',
    places: ['seoullo', 'seoul'],
    source: 'english.seoul.go.kr — SEOUL 360 series',
  },
  {
    id: 'QWEAyUQ9iy8',
    title: 'Day and Night in Busan — 360° VR',
    channel: 'Dynamic Busan (Busan City)',
    city: 'Busan',
    places: ['busan', 'haeundae', 'busan'],
    source: 'busan.go.kr — 360° VR video',
  },
  {
    id: 'iZTnVTxnBFk',
    title: 'Ride in BUSAN — VR ver. (Gwangandaegyo, Samnak Park, Geumjeongsan, Nakdong River)',
    channel: 'Dynamic Busan (Busan City)',
    city: 'Busan',
    places: ['busan', 'haeundae'],
    source: 'busan.go.kr — 360° VR video',
  },
  {
    id: 'whnCOiunrfo',
    title: 'Scuba Diving in Taejongdae Sea — 360°',
    channel: 'Dynamic Busan (Busan City)',
    city: 'Busan',
    places: ['busan-sea', 'busan'],
    source: 'busan.go.kr — 360° video',
  },
  {
    id: '1_CIt11CgWQ',
    title: 'Myeongdong 360° Video Walking Tour',
    channel: 'Yellow Productions',
    city: 'Seoul',
    places: ['myeongdong', 'seoul'],
    source: 'youtube.com/watch?v=1_CIt11CgWQ',
  },
  {
    id: 'Dzu-3wzfEUE',
    title: 'Bukchon Hanok Village 360° — Seoul VR Walk',
    channel: 'Go Nedvin Go',
    city: 'Seoul',
    places: ['bukchon', 'seoul'],
    source: 'youtube.com/watch?v=Dzu-3wzfEUE',
  },
  {
    id: 'waWQGsQO7Vs',
    title: 'Bukchon Hanok Village: the most Korean alley — VR 360°',
    channel: 'Virtua traveleR',
    city: 'Seoul',
    places: ['bukchon', 'seoul'],
    source: 'youtube.com/watch?v=waWQGsQO7Vs',
  },
  {
    id: 'c2FnqEqz6NE',
    title: 'Bukchon Hanok Village — 360° immersive postcard',
    channel: 'USC Annenberg (CPD × JOVRNALISM)',
    city: 'Seoul',
    places: ['bukchon'],
    source: 'youtube.com/watch?v=c2FnqEqz6NE',
  },
  {
    id: 'MRiSOWBY2HY',
    title: 'Rainbow Bridge VR 360° walk — Banpo Moonlight Fountain',
    channel: 'BuzzMoves365',
    city: 'Seoul',
    places: ['banpo', 'hanriver'],
    source: 'youtube.com/watch?v=MRiSOWBY2HY',
  },
  {
    id: '3h-WFVLqJ4I',
    title: 'Soaring above Seongsan Ilchulbong — 360° aerial VR',
    channel: '같이보고싶은제주',
    city: 'Jeju',
    places: ['jeju', 'olle', 'haenyeo'],
    source: 'youtube.com/watch?v=3h-WFVLqJ4I',
  },
];

const KEY = 'pribha.customVideos';

export function loadCustomVideos(): TourVideo[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]') as TourVideo[];
  } catch {
    return [];
  }
}

export function saveCustomVideos(v: TourVideo[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
}

/** Accepts watch?v=, youtu.be/, /shorts/, /embed/ links or a bare 11-character ID. */
export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

/** YouTube Data API search (needs a Google key with "YouTube Data API v3" enabled). */
export async function searchYouTube360(query: string, key: string): Promise<TourVideo[]> {
  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true',
    maxResults: '15',
    q: `${query} 360 VR walking tour`,
    key,
  });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
  if (!res.ok) throw new Error(res.status === 403 ? 'Enable “YouTube Data API v3” for your Google key to search.' : `YouTube search failed (${res.status})`);
  const json = (await res.json()) as { items: { id: { videoId: string }; snippet: { title: string; channelTitle: string } }[] };
  const decode = (t: string) => {
    const d = document.createElement('textarea');
    d.innerHTML = t;
    return d.value;
  };
  return json.items.map((it) => ({
    id: it.id.videoId,
    title: decode(it.snippet.title),
    channel: decode(it.snippet.channelTitle),
    city: query,
    places: ['seoul'],
    custom: true,
  }));
}
