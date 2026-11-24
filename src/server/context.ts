import { loadEnv, userAgent } from './config/env';
import { createPrisma } from './lib/prisma';
import { createClerkAuth } from './auth';
import { createGeminiClient } from './services/ai';
import { createGeocoder } from './services/nominatim';
import { createOverpassClient } from './services/overpass';
import { createRazorpay } from './services/payments';
import { createSupabaseStorage } from './services/storage';
import type { Deps } from './deps';

const globalForDeps = globalThis as unknown as { __bbDeps?: Deps };

export function getDeps(): Deps {
  if (globalForDeps.__bbDeps) return globalForDeps.__bbDeps;

  const env = loadEnv();
  const db = createPrisma(env.DATABASE_URL);
  const ua = userAgent(env);

  const deps: Deps = {
    db,
    env,
    auth: createClerkAuth(env),
    storage: createSupabaseStorage(env),
    overpass: createOverpassClient({ urls: env.OVERPASS_URLS, userAgent: ua }),
    geocoder: createGeocoder({ baseUrl: env.NOMINATIM_URL, userAgent: ua, countryCodes: env.GEO_COUNTRY_CODES }),
    payments: createRazorpay({
      keyId: env.RAZORPAY_KEY_ID,
      keySecret: env.RAZORPAY_KEY_SECRET,
      webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
    }),
    ai: createGeminiClient({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }),
  };

  globalForDeps.__bbDeps = deps;
  return deps;
}

