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

const isSphere = (w: number, h: number) => Math.abs(w / h - 2) <= 0.04 && w >= 3000;

async function api<T>(params: Record<string, string>): Promise<T> {
  const res = await fetch(`${API}?${new URLSearchParams({ action: 'query', format: 'json', origin: '*', ...params })}`);
  if (!res.ok) throw new Error(`Commons API ${res.status}`);
  return (await res.json()) as T;
}
type Pages = { query?: { pages?: Record<string, CommonsPage> } };

/** Step 1: page ids of 2:1 photo spheres from a cheap size-only query. */
async function sphereIds(gen: Record<string, string>): Promise<number[]> {
  const json = await api<Pages>({ ...gen, prop: 'imageinfo', iiprop: 'size' });
  return Object.values(json.query?.pages ?? {})
    .filter((p) => p.imageinfo?.[0] && isSphere(p.imageinfo[0].width, p.imageinfo[0].height) && /\.(jpe?g|png|webp)$/i.test(p.title))
    .map((p) => p.pageid);
}

/** Step 2: full details (url, licence, coordinates) for up to 50 ids at a time. */
async function details(ids: number[], lat: number, lon: number): Promise<RealPhoto[]> {
  const out: RealPhoto[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const json = await api<Pages>({
      pageids: ids.slice(i, i + 50).join('|'),
      prop: 'imageinfo|coordinates',
      iiprop: 'url|size|extmetadata',
      iiurlwidth: '4096',
      iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
    });
    for (const p of Object.values(json.query?.pages ?? {})) {
      const ii = p.imageinfo?.[0];
      if (!ii) continue;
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
  }
  return out;
}

const cache = new Map<string, Promise<RealPhoto[]>>();

/**
 * Real photo spheres near a point. Geosearch only returns the 500 nearest files (mostly flat
 * photos), so we also run full-text searches that rank 360° material: big files near the point,
 * Mapillary 360° imports and files tagged with the Pano360 viewer template.
 */
export function photosNear(key: string, lat: number, lon: number): Promise<RealPhoto[]> {
  if (!cache.has(key)) {
    const p = (async () => {
      const search = (q: string) => ({ generator: 'search', gsrsearch: q, gsrnamespace: '6', gsrlimit: '500' });
      const lists = await Promise.allSettled([
        sphereIds({ generator: 'geosearch', ggscoord: `${lat}|${lon}`, ggsradius: '2000', ggsnamespace: '6', ggslimit: '500' }),
        sphereIds(search(`filew:>2999 nearcoord:4km,${lat},${lon}`)),
        sphereIds(search(`Mapillary nearcoord:6km,${lat},${lon}`)),
        sphereIds(search(`hastemplate:Pano360 nearcoord:10km,${lat},${lon}`)),
        sphereIds(search(`360 panorama nearcoord:10km,${lat},${lon}`)),
      ]);
      const ok = lists.filter((l): l is PromiseFulfilledResult<number[]> => l.status === 'fulfilled');
      if (!ok.length) throw new Error('Commons unreachable');
      const ids = [...new Set(ok.flatMap((l) => l.value))].slice(0, 150);
      const photos = await details(ids, lat, lon);
      return photos.filter((x) => x.distance < 12000).sort((a, b) => a.distance - b.distance);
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
