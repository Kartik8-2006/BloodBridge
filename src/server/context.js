import { loadEnv, userAgent } from './config/env.js';
import { createPrisma } from './lib/prisma.js';
import { createClerkAuth } from './auth.js';
import { createGeminiClient } from './services/ai.js';
import { createGeocoder } from './services/nominatim.js';
import { createOverpassClient } from './services/overpass.js';
import { createRazorpay } from './services/payments.js';
import { createSupabaseStorage } from './services/storage.js';
const globalForDeps = globalThis;
export function getDeps() {
    if (globalForDeps.__bbDeps)
        return globalForDeps.__bbDeps;
    const env = loadEnv();
    const db = createPrisma(env.DATABASE_URL);
    const ua = userAgent(env);
    const deps = {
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
