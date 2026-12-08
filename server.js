import 'dotenv/config';
import { createServer } from 'node:http';
import { parse } from 'node:url';
import { verifyToken } from '@clerk/backend';
import next from 'next';
import { loadEnv } from './src/server/config/env.js';
import { logger } from './src/server/lib/logger.js';
import { createPrisma } from './src/server/lib/prisma.js';
import { startJobs } from './src/server/services/jobs.js';
import { attachSocket } from './src/server/services/realtime.js';
const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME ?? 'localhost';
const port = Number(process.env.PORT ?? 3000);
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();
app.prepare().then(() => {
    const env = loadEnv();
    const db = createPrisma(env.DATABASE_URL);
    const server = createServer((req, res) => {
        const parsedUrl = parse(req.url ?? '/', true);
        void handle(req, res, parsedUrl);
    });
    attachSocket(server, {
        db,
        env,
        auth: {
            async verifyToken(token) {
                try {
                    const claims = await verifyToken(token, { secretKey: env.CLERK_SECRET_KEY });
                    return claims.sub ?? null;
                }
                catch {
                    return null;
                }
            },
        },
    });
    const stopJobs = startJobs(db);
    server.listen(port, () => {
        logger.info(`BloodBridge Next.js server listening on http://${hostname}:${port}`);
    });
    const shutdown = (signal) => {
        logger.info(`${signal} received, shutting down`);
        stopJobs();
        server.close(async () => {
            await db['$disconnect']();
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 10_000).unref();
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
});
