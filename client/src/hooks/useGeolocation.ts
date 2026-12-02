import { useCallback, useState } from 'react';

export interface Coords {
  latitude: number;
  longitude: number;
}

export function useGeolocation() {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locate = useCallback((): Promise<Coords | null> => {
    if (!('geolocation' in navigator)) {
      setError('Your browser does not support location.');
      return Promise.resolve(null);
    }
    setLoading(true);
    setError(null);

    const getPos = (highAccuracy: boolean, timeout: number) =>
      new Promise<Coords>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
          reject,
          { enableHighAccuracy: highAccuracy, timeout, maximumAge: 300_000 },
        );
      });

    const ipFallback = async (): Promise<Coords | null> => {
      try {
        const res = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en', { signal: AbortSignal.timeout(6_000) });
        if (!res.ok) return null;
        const data = (await res.json()) as { latitude?: number; longitude?: number };
        if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          return { latitude: data.latitude, longitude: data.longitude };
        }
      } catch {
        // Ignore IP fallback errors.
      }
      return null;
    };

    return getPos(false, 6_000)
      .catch((err: GeolocationPositionError) => {
        if (err.code === err.PERMISSION_DENIED) throw err;
        return getPos(true, 8_000);
      })
      .catch(async (err: GeolocationPositionError) => {
        if (err.code === err.PERMISSION_DENIED) throw err;
        const approx = await ipFallback();
        if (approx) return approx;
        throw err;
      })
      .then((c) => {
        setCoords(c);
        setLoading(false);
        return c;
      })
      .catch((err: GeolocationPositionError) => {
        setError(err.code === err.PERMISSION_DENIED ? 'Location permission was denied.' : 'Could not get your location.');
        setLoading(false);
        return null;
      });
  }, []);

  const clear = useCallback(() => {
    setCoords(null);
    setError(null);
  }, []);

  return { coords, loading, error, locate, clear };
}
