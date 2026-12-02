import { ApiError } from '../lib/errors.js';

export interface Place {
  label: string;
  city: string | null;
  state: string | null;
  lat: number;
  lng: number;
}

export interface Geocoder {
  search(query: string): Promise<Place[]>;
  reverse(lat: number, lng: number): Promise<Place | null>;
}

interface NominatimResult {
  display_name: string;
  lat: string;
  lon: string;
  address?: Record<string, string>;
}

const cityOf = (a?: Record<string, string>) =>
  a?.city ?? a?.town ?? a?.village ?? a?.municipality ?? a?.county ?? a?.state_district ?? null;

function toPlace(r: NominatimResult): Place {
  return {
    label: r.display_name,
    city: cityOf(r.address),
    state: r.address?.state ?? null,
    lat: Number(r.lat),
    lng: Number(r.lon),
  };
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

function photonToPlace(f: PhotonFeature): Place | null {
  const coords = f.geometry?.coordinates;
  const p = f.properties;
  if (!coords || coords.length < 2 || !p) return null;
  const city = p.city ?? p.town ?? p.village ?? p.county ?? null;
  const parts = [p.name, city, p.state, p.country].filter((v, i, a) => Boolean(v) && a.indexOf(v) === i);
  return {
    label: parts.join(', ') || `${coords[1].toFixed(4)}, ${coords[0].toFixed(4)}`,
    city: city ?? p.name ?? null,
    state: p.state ?? null,
    lat: coords[1],
    lng: coords[0],
  };
}

interface OpenMeteoResult {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  admin2?: string;
}

function openMeteoToPlace(r: OpenMeteoResult): Place {
  const parts = [r.name, r.admin2, r.admin1, r.country].filter((v, i, a) => Boolean(v) && a.indexOf(v) === i);
  return {
    label: parts.join(', '),
    city: r.name || r.admin2 || null,
    state: r.admin1 ?? null,
    lat: r.latitude,
    lng: r.longitude,
  };
}

interface BigDataCloudReverse {
  latitude?: number;
  longitude?: number;
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryName?: string;
}

function bdcToPlace(r: BigDataCloudReverse, lat: number, lng: number): Place | null {
  const city = r.city || r.locality || null;
  const state = r.principalSubdivision || null;
  const parts = [r.locality && r.locality !== city ? r.locality : null, city, state, r.countryName].filter(
    (v, i, a): v is string => Boolean(v) && a.indexOf(v) === i,
  );
  if (!parts.length) return null;
  return {
    label: parts.join(', '),
    city,
    state,
    lat: typeof r.latitude === 'number' ? r.latitude : lat,
    lng: typeof r.longitude === 'number' ? r.longitude : lng,
  };
}

interface Provider<T> {
  url: string;
  headers?: Record<string, string>;
  map: (json: unknown) => T;
}

export interface NominatimOptions {
  baseUrl: string;
  userAgent: string;
  countryCodes: string;
  fetchImpl?: typeof fetch;
}

/**
 * Nominatim usage policy: max 1 request per second, identify the app, cache results.
 * Calls are serialised through a queue and answers are cached for 10 minutes.
 * Falls back to cloud-friendly geocoders (Open-Meteo / BigDataCloud / Photon) when Nominatim is unavailable.
 */
export function createGeocoder(opts: NominatimOptions): Geocoder {
  const doFetch = opts.fetchImpl ?? fetch;
  const cache = new Map<string, { at: number; value: unknown }>();
  let chain: Promise<unknown> = Promise.resolve();
  let lastCall = 0;

  const allowedCountries = new Set(
    opts.countryCodes
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );

  const run = <T>(key: string, providers: Provider<T>[]): Promise<T> => {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < 600_000) return Promise.resolve(hit.value as T);

    const task = chain.then(async () => {
      const wait = Math.max(0, lastCall + 1100 - Date.now());
      if (wait) await new Promise((r) => setTimeout(r, wait));
      lastCall = Date.now();

      for (const p of providers) {
        try {
          const res = await doFetch(p.url, {
            headers: { 'User-Agent': opts.userAgent, 'Accept-Language': 'en', ...p.headers },
            signal: AbortSignal.timeout(10_000),
          });
          if (!res.ok) continue;
          const value = p.map(await res.json());
          cache.set(key, { at: Date.now(), value });
          if (cache.size > 500) cache.delete(cache.keys().next().value as string);
          return value;
        } catch {
          // Try next provider.
        }
      }

      throw new ApiError(502, 'geocoder_unavailable', 'Location search is unavailable right now. Try again shortly.');
    });
    chain = task.catch(() => undefined);
    return task as Promise<T>;
  };

  return {
    search(query) {
      const trimmed = query.trim();
      const q = trimmed.toLowerCase();
      const params = new URLSearchParams({ q: trimmed, format: 'jsonv2', addressdetails: '1', limit: '6' });
      if (opts.countryCodes) params.set('countrycodes', opts.countryCodes);
      const openMeteoParams = new URLSearchParams({ name: trimmed, count: '10', language: 'en', format: 'json' });
      const photonParams = new URLSearchParams({ q: trimmed, limit: '6', lang: 'en' });

      return run<Place[]>(`s:${q}`, [
        {
          url: `${opts.baseUrl}/search?${params}`,
          map: (json) => (json as NominatimResult[]).map(toPlace),
        },
        {
          url: `https://geocoding-api.open-meteo.com/v1/search?${openMeteoParams}`,
          map: (json) => {
            const rows = (json as { results?: OpenMeteoResult[] }).results ?? [];
            const filtered = allowedCountries.size
              ? rows.filter((r) => r.country_code && allowedCountries.has(r.country_code.toLowerCase()))
              : rows;
            return (filtered.length ? filtered : rows).slice(0, 6).map(openMeteoToPlace);
          },
        },
        {
          url: `https://photon.komoot.io/api/?${photonParams}`,
          map: (json) => ((json as { features?: PhotonFeature[] }).features ?? []).map(photonToPlace).filter((x): x is Place => x !== null),
        },
      ]);
    },
    reverse(lat, lng) {
      const params = new URLSearchParams({ lat: String(lat), lon: String(lng), format: 'jsonv2', zoom: '16', addressdetails: '1' });
      const bdcParams = new URLSearchParams({ latitude: String(lat), longitude: String(lng), localityLanguage: 'en' });
      const photonParams = new URLSearchParams({ lat: String(lat), lon: String(lng), lang: 'en' });

      return run<Place | null>(`r:${lat.toFixed(3)}:${lng.toFixed(3)}`, [
        {
          url: `${opts.baseUrl}/reverse?${params}`,
          map: (json) => {
            const r = json as NominatimResult & { error?: string };
            return r.error ? null : toPlace(r);
          },
        },
        {
          url: `https://api.bigdatacloud.net/data/reverse-geocode-client?${bdcParams}`,
          map: (json) => bdcToPlace(json as BigDataCloudReverse, lat, lng),
        },
        {
          url: `https://photon.komoot.io/reverse?${photonParams}`,
          map: (json) => {
            const first = (json as { features?: PhotonFeature[] }).features?.[0];
            return first ? photonToPlace(first) : null;
          },
        },
      ]);
    },
  };
}
