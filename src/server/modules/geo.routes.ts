import { z } from 'zod';
import { ApiRouter } from '../http';
import { parse } from '../lib/validate';
import { latSchema, lngSchema } from './schemas';

export function geoRouter() {
  const r = new ApiRouter();

  r.get('/search', async ({ query, deps: d }) => {
    const { q } = parse(
      z.object({ q: z.string().trim().min(2, 'Type at least 2 characters').max(120) }),
      Object.fromEntries(query),
    );
    return { places: await d.geocoder.search(q) };
  });

  r.get('/reverse', async ({ query, deps: d }) => {
    const { lat, lng } = parse(
      z.object({ lat: latSchema, lng: lngSchema }),
      Object.fromEntries(query),
    );
    return { place: await d.geocoder.reverse(lat, lng) };
  });

  return r;
}

