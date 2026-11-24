import type { Env } from './config/env';
import type { Db } from './lib/prisma';
import type { AuthProvider } from './auth';
import type { AiClient } from './services/ai';
import type { PaymentGateway } from './services/payments';
import type { Geocoder } from './services/nominatim';
import type { OverpassClient } from './services/overpass';
import type { DocumentStorage } from './services/storage';

export interface Deps {
  db: Db;
  env: Env;
  auth: AuthProvider;
  storage: DocumentStorage;
  overpass: OverpassClient;
  geocoder: Geocoder;
  ai: AiClient;
  payments: PaymentGateway;
}
