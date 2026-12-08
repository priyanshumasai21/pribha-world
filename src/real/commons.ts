/**
 * Real 360° photos from Wikimedia Commons, found by location.
 *
 * Commons hosts freely licensed (Creative Commons / public domain) photo spheres. We ask the Commons API
 * for geotagged files near each destination and keep the ones shaped like full photo spheres
 * (2:1 equirectangular). Images load straight from upload.wikimedia.org and are always shown with the
 * photographer's name, licence and a link back to the file page, as the licences require.
 */

export interface RealPhoto {
  id: string;
  title: string;
  url: string; // image to load (≤ 4096 px wide where possible)
  thumb: string;
  width: number;
  height: number;
  lat: number;
  lon: number;
  distance: number; // metres from the destination
  artist: string;
  license: string;
  licenseUrl: string;
  pageUrl: string;
  source: 'commons' | 'local';
}

const API = 'https://commons.wikimedia.org/w/api.php';

/** upload.wikimedia.org/…/commons/a/ab/Name.jpg → …/commons/thumb/a/ab/Name.jpg/320px-Name.jpg */
const thumbOf = (url: string, w: number) => {
  const m = url.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/(\w\/\w\w)\/([^/]+)$/);
  return m ? `${m[1]}/thumb/${m[2]}/${m[3]}/${w}px-${m[3]}` : url;
};

const stripHtml = (s: string) => {
  const d = document.createElement('div');
  d.innerHTML = s;
  return (d.textContent || '').replace(/\s+/g, ' ').trim();
};

const haversine = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371000;
  const toR = Math.PI / 180;
  const dLat = (lat2 - lat1) * toR;
  const dLon = (lon2 - lon1) * toR;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

interface CommonsPage {
  pageid: number;
  title: string;
  coordinates?: { lat: number; lon: number }[];
  imageinfo?: {
    url: string;
    thumburl?: string;
    width: number;
    height: number;
    descriptionurl: string;
    extmetadata?: Record<string, { value: string }>;
  }[];
}

async function query(lat: number, lon: number, radius: number, signal?: AbortSignal): Promise<RealPhoto[]> {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'geosearch',
    ggscoord: `${lat}|${lon}`,
    ggsradius: String(radius),
    ggsnamespace: '6',
    ggslimit: '400',
    prop: 'imageinfo|coordinates',
    iiprop: 'url|size|extmetadata',
    iiurlwidth: '4096',
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl|ImageDescription',
  });
  const res = await fetch(`${API}?${params}`, { signal });
  if (!res.ok) throw new Error(`Commons API ${res.status}`);
  const json = (await res.json()) as { query?: { pages?: Record<string, CommonsPage> } };
  const pages = Object.values(json.query?.pages ?? {});
  const out: RealPhoto[] = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const ratio = ii.width / ii.height;
    // full photo spheres only: 2:1 and big enough to look good on a sphere
    if (Math.abs(ratio - 2) > 0.04 || ii.width < 3000) continue;
    if (!/\.(jpe?g|png|webp)$/i.test(p.title)) continue;
    const c = p.coordinates?.[0] ?? { lat, lon };
    const m = ii.extmetadata ?? {};
    out.push({
      id: `commons-${p.pageid}`,
      title: p.title.replace(/^File:/, '').replace(/\.[^.]+$/, ''),
      url: ii.width > 4096 && ii.thumburl ? ii.thumburl : ii.url,
      thumb: thumbOf(ii.url, 320),
      width: ii.width,
      height: ii.height,
      lat: c.lat,
      lon: c.lon,
      distance: haversine(lat, lon, c.lat, c.lon),
      artist: stripHtml(m.Artist?.value ?? 'Unknown photographer'),
      license: stripHtml(m.LicenseShortName?.value ?? 'See file page'),
      licenseUrl: m.LicenseUrl?.value ?? ii.descriptionurl,
      pageUrl: ii.descriptionurl,
      source: 'commons',
    });
  }
  return out.sort((a, b) => a.distance - b.distance);
}

const cache = new Map<string, Promise<RealPhoto[]>>();

/** Photo spheres near a point: tries 1 km, widens to 5 km if nothing turns up. */
export function photosNear(key: string, lat: number, lon: number): Promise<RealPhoto[]> {
  if (!cache.has(key)) {
    const p = (async () => {
      const near = await query(lat, lon, 1000);
      if (near.length >= 3) return near;
      const wide = await query(lat, lon, 5000);
      const seen = new Set(near.map((x) => x.id));
      return [...near, ...wide.filter((x) => !seen.has(x.id))];
    })();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key)!;
}

export { haversine };

/** Rooftop / aerial / summit photo spheres: titles that suggest a high viewpoint. */
export const AERIAL = /aerial|drone|rooftop|roof|observ|tower|peak|summit|mountain|bird|sky|view|top|above|hill|전망|타워|산/i;

/** Real (flat) photographs for the landing screen background, with credits. */
export async function featuredPhotos(lat: number, lon: number): Promise<RealPhoto[]> {
  const params = new URLSearchParams({
    action: 'query', format: 'json', origin: '*', generator: 'geosearch', ggscoord: `${lat}|${lon}`, ggsradius: '1500',
    ggsnamespace: '6', ggslimit: '200', prop: 'imageinfo|coordinates', iiprop: 'url|size|extmetadata', iiurlwidth: '1920',
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
  });
  const res = await fetch(`${API}?${params}`);
  if (!res.ok) throw new Error('commons');
  const json = (await res.json()) as { query?: { pages?: Record<string, CommonsPage> } };
  return Object.values(json.query?.pages ?? {})
    .map((p) => ({ p, ii: p.imageinfo?.[0] }))
    .filter(({ p, ii }) => ii && ii.width >= 2400 && ii.width / ii.height > 1.3 && ii.width / ii.height < 1.9 && /\.jpe?g$/i.test(p.title))
    .slice(0, 8)
    .map(({ p, ii }) => {
      const m = ii!.extmetadata ?? {};
      return {
        id: `f-${p.pageid}`, title: p.title.replace(/^File:/, '').replace(/\.[^.]+$/, ''), url: ii!.thumburl ?? ii!.url, thumb: ii!.thumburl ?? ii!.url,
        width: ii!.width, height: ii!.height, lat, lon, distance: 0, artist: stripHtml(m.Artist?.value ?? 'Unknown'),
        license: stripHtml(m.LicenseShortName?.value ?? ''), licenseUrl: m.LicenseUrl?.value ?? ii!.descriptionurl, pageUrl: ii!.descriptionurl, source: 'commons' as const,
      };
    });
}
