import { ApiRouter } from './http';
import { adminRouter } from './modules/admin.routes';
import { aiRouter } from './modules/ai.routes';
import { analyticsRouter } from './modules/analytics.routes';
import { billingRouter } from './modules/billing.routes';
import { campsRouter } from './modules/camps.routes';
import { dashboardRouter } from './modules/dashboard.routes';
import { donorsRouter } from './modules/donors.routes';
import { exportsRouter } from './modules/exports.routes';
import { geoRouter } from './modules/geo.routes';
import { hospitalsRouter } from './modules/hospitals.routes';
import { inventoryRouter } from './modules/inventory.routes';
import { notificationsRouter } from './modules/notifications.routes';
import { publicRouter } from './modules/public.routes';
import { donationsRouter, requestsRouter, responsesRouter } from './modules/requests.routes';
import { usersRouter } from './modules/users.routes';

let cachedRouter: ApiRouter | null = null;

export function getApiRouter(): ApiRouter {
  if (cachedRouter) return cachedRouter;

  const root = new ApiRouter();
  root.mount('/', publicRouter());
  root.mount('/geo', geoRouter());
  root.mount('/hospitals', hospitalsRouter());
  root.mount('/users', usersRouter(), { authed: true });
  root.mount('/donors', donorsRouter(), { authed: true });
  root.mount('/requests', requestsRouter(), { authed: true });
  root.mount('/responses', responsesRouter(), { authed: true });
  root.mount('/donations', donationsRouter(), { authed: true });
  root.mount('/notifications', notificationsRouter(), { authed: true });
  root.mount('/dashboard', dashboardRouter(), { authed: true });
  root.mount('/admin', adminRouter(), { authed: true });
  root.mount('/ai', aiRouter());
  root.mount('/inventory', inventoryRouter(), { authed: true });
  root.mount('/exports', exportsRouter(), { authed: true });
  root.mount('/camps', campsRouter());
  root.mount('/analytics', analyticsRouter(), { authed: true });
  root.mount('/billing', billingRouter());

  cachedRouter = root;
  return root;
}
