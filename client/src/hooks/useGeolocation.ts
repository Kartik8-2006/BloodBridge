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
          { enableHighAccuracy: highAccuracy, timeout, maximumAge: 0 },
        );
      });

    return getPos(true, 12_000)
      .catch((err: GeolocationPositionError) => {
        if (err.code === err.PERMISSION_DENIED) throw err;
        return getPos(false, 8_000);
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
