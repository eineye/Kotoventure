import { kmBetween } from '@kotoventure/shared';
/**
 * Address → latitude/longitude, so the admin only types the Korean address.
 * Uses OpenStreetMap Nominatim (free, no key, allows browser requests). Korean addresses are
 * often more detailed than OSM knows ("…리 만대항"), so we retry with the last words dropped
 * and then with the map search words – for a pin on the map of Korea, the village is enough.
 */
export interface GeoHit {
  lat: number;
  lng: number;
  /** what was found (OSM's name for the place) */
  label: string;
  /** the query that matched */
  query: string;
  /** true when only a shorter part of the address was found */
  approx: boolean;
}


const inKorea = (lat: number, lng: number) => lat > 33 && lat < 38.7 && lng > 124.5 && lng < 131.9;
const round = (n: number) => Math.round(n * 100000) / 100000;

async function search(q: string): Promise<{ lat: number; lng: number; label: string } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=kr&accept-language=ko&q=${encodeURIComponent(q)}`;
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`위치 검색 서버 오류 (${r.status})`);
  const [hit] = (await r.json()) as { lat: string; lon: string; display_name: string }[];
  if (!hit) return null;
  const lat = Number(hit.lat);
  const lng = Number(hit.lon);
  return inKorea(lat, lng) ? { lat: round(lat), lng: round(lng), label: hit.display_name } : null;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Try the full address, then shorter versions of it, then the extra search words (e.g. "만대항"). */
export async function geocodeKorea(address: string, extra: (string | undefined)[] = []): Promise<GeoHit | null> {
  const words = address.trim().split(/\s+/).filter(Boolean);
  const tries: string[] = [];
  for (let n = words.length; n >= 2; n--) tries.push(words.slice(0, n).join(' '));
  for (const e of extra) if (e?.trim()) tries.push(e.trim(), `${words.slice(0, 2).join(' ')} ${e.trim()}`);
  const seen = new Set<string>();
  for (const q of tries) {
    if (seen.has(q)) continue;
    seen.add(q);
    const hit = await search(q);
    if (hit) return { ...hit, query: q, approx: q !== words.join(' ') };
    await wait(1100); // Nominatim allows about one request per second
  }
  return null;
}

/**
 * A trek point by its name, near the trek's start: "<city/county/town of the address> <name>",
 * then shorter forms. Results farther than `maxKm` from the start are wrong matches (same name
 * elsewhere) and are skipped.
 */
export async function geocodePoint(name: string, address: string, near: { lat: number; lng: number }, maxKm = 20): Promise<GeoHit | null> {
  const clean = name.replace(/\(.*?\)/g, '').trim();
  if (!clean) return null;
  const words = address.trim().split(/\s+/).filter(Boolean);
  const tries = [words.slice(0, 3).join(' '), words.slice(0, 2).join(' '), ''].map((pre) => `${pre} ${clean}`.trim());
  const seen = new Set<string>();
  for (const q of tries) {
    if (seen.has(q)) continue;
    seen.add(q);
    const hit = await search(q);
    if (hit && kmBetween(hit, near) <= maxKm) return { ...hit, query: q, approx: false };
    await wait(1100);
  }
  return null;
}
