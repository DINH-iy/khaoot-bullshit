import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify';
import helmet from '@fastify/helmet';
import { trace, SpanStatusCode, type Span } from '@opentelemetry/api';
import type { Identity, Health } from '@party/contracts';
import type { Config } from './config.js';
import type { DatabaseHealth } from './database/client.js';
import { AuthenticationUnavailable, createTokenVerifier, type TokenVerifier } from './auth/auth.js';
import { RequestMetrics, now } from './diagnostics/observability.js';
import type { PrismaClient } from './generated/prisma/client.js';
import { registerRoomNetworking } from './rooms/network.js';
import { registerGrapherImport } from './authoring/grapher-import.js';
import { registerLocalHosting } from './hosting/local-owner.js';
import { createOwnerAccess } from './hosting/owner-access.js';
import { registerFeedbackRoutes } from './feedback/routes.js';
import { registerProblemLog, recordProblem } from './diagnostics/problems.js';
import { registerDeviceLogs } from './diagnostics/device-logs.js';
import { registerPeopleRoutes } from './people/routes.js';
import { registerRoleRoutes } from './people/roles.js';
import { registerGroupRoutes } from './people/groups.js';
import { registerMediaLibrary } from './assets/library.js';
import { registerAdminRoutes } from './admin/routes.js';
import { registerSideGames } from './side-games/routes.js';
import { registerPackAdminRoutes } from './side-games/pack-admin-routes.js';
import { registerSiteLook } from './site/look.js';
import { mapOrigins, registerMapConfig } from './geo/map-config.js';
import { registerGeoPlaces } from './geo/routes.js';
import { registerMinigameCovers } from './site/covers.js';
import { registerKlipyKeys } from './site/klipy-keys.js';
import { registerMapillaryKey } from './site/mapillary-key.js';
import { registerFlags } from './minigames/where-in-the-world/flags.js';
import { registerStreetPictures } from './minigames/where-in-the-world/street-pictures.js';
import { registerArcade } from './arcade/routes.js';
import { createLobbies } from './arcade/lobbies.js';
import { createRounds } from './arcade/rounds.js';
import { registerPrefabRoutes } from './authoring/prefabs.js';
import { registerSavePointRoutes } from './authoring/save-points.js';
import { registerStyleRoutes } from './authoring/styles.js';
import { createEditorLive } from './authoring/live.js';
import { registerAssetRoutes } from './assets/routes.js';
import { registerGeoPhotoRoutes } from './assets/geo-photos.js';
import { registerGalleryRoutes } from './gallery/routes.js';
import { registerClientAddress } from './http/client-address.js';
import { registerTestSeats } from './rooms/test-seats.js';
import staticFiles from '@fastify/static';
import { fileURLToPath } from 'node:url';

const MAPILLARY_ORIGINS = ['https://graph.mapillary.com', 'https://tiles.mapillary.com', 'https://*.fbcdn.net'];
export function buildApp(config: Config, options: { verifyToken?: TokenVerifier; logStream?: NodeJS.WritableStream; database?: DatabaseHealth & { client?: PrismaClient } } = {}) {
  const app = Fastify({
    bodyLimit: 16 * 1024,
    // Long enough for a phone to upload a video over mobile data; idle sockets still time out after 10 s.
    requestTimeout: 120000,
    connectionTimeout: 10000,
    trustProxy: false,
    // Fastify's own two lines per request ("incoming request", "request completed") are off: the onResponse hook below
    // writes one with the route and the time. A vote on 40 photos made about 320 requests, each logged three times.
    disableRequestLogging: true,
    requestIdHeader: false,
    genReqId: () => randomUUID(),
    logger: {
      level: config.LOG_LEVEL,
      ...(options.logStream ? { stream: options.logStream } : {}),
      redact: { paths: ['req.headers.authorization', 'req.headers.cookie', 'token', 'authorization', 'cookie'], censor: '[REDACTED]' },
      serializers: { req: (request: FastifyRequest) => ({ method: request.method, path: request.url.split('?')[0] }) },
      base: { service: 'party-server', version: config.APP_VERSION },
    },
  });
  // First, so every limit below sees the visitor's address (only changes anything when TRUST_CLOUDFLARE_LOCAL is on).
  registerClientAddress(app, config.TRUST_CLOUDFLARE_LOCAL);
  // The test bench's phones (several players in one browser): rooms/test-seats.ts.
  registerTestSeats(app);
  // Unexpected server errors are saved for the owner's logs (Admin → Logs) next to what the devices send.
  registerProblemLog(app, options.database?.client);
  const verifier = options.verifyToken ?? createTokenVerifier(config);
  const metrics = new RequestMetrics();
  const requests = new WeakMap<FastifyRequest, { start: number; span: Span }>();
  const identities = new WeakMap<FastifyRequest, Identity>();
  void app.register(helmet, { contentSecurityPolicy: { directives: {
    'upgrade-insecure-requests': config.PUBLIC_ORIGIN.startsWith('https:') ? [] : null,
    // KLIPY GIFs in the chat: phones search KLIPY and load its media straight from KLIPY (its terms; decision 3).
    // Street view (page 45): MapillaryJS asks Mapillary's API and loads its pictures from Mapillary's image servers.
    'img-src': ["'self'", 'data:', 'blob:', 'https://*.klipy.com', ...MAPILLARY_ORIGINS],
    'media-src': ["'self'", 'blob:', 'https://*.klipy.com'],
    'frame-src': ["'self'", 'https://www.youtube-nocookie.com'],
    // Where in the world?: the map loads its tiles and fonts from the configured map server (geo/map-config.ts).
    'connect-src': ["'self'", config.PUBLIC_ORIGIN.replace(/^http/, 'ws'), 'https://api.klipy.com', ...mapOrigins(config), ...MAPILLARY_ORIGINS],
  } } });

  app.addHook('onRequest', async (request, reply) => {
    const span = trace.getTracer('party-server').startSpan('http.request', { attributes: { 'http.request.method': request.method } });
    requests.set(request, { start: now(), span });
    reply.header('x-request-id', request.id);
    reply.header('cache-control', 'no-store');
  });
  app.addHook('onSend', async (request, reply, payload) => {
    const state = requests.get(request);
    if (state) reply.header('server-timing', `app;dur=${(now() - state.start).toFixed(2)}`);
    // Built files carry a content hash in their name, so they never change: browsers may keep them, which makes
    // switching between parts of the app quick. Everything else (pages, API) stays no-store.
    if (config.SERVE_WEB && reply.statusCode === 200 && request.method === 'GET' && /^\/assets\/[\w.-]+-[\w-]{8,}\.(js|css|woff2?|svg|png|webp)$/.test(request.url)) reply.header('cache-control', 'public, max-age=31536000, immutable');
    return payload;
  });
  app.addHook('onResponse', async (request, reply) => {
    const state = requests.get(request);
    if (!state) return;
    const durationMs = now() - state.start;
    metrics.record(durationMs, reply.statusCode);
    state.span.setAttributes({ 'http.route': request.routeOptions.url ?? 'unmatched', 'http.response.status_code': reply.statusCode });
    if (reply.statusCode >= 500) state.span.setStatus({ code: SpanStatusCode.ERROR });
    state.span.end();
    request.log.info({ event: 'request_completed', route: request.routeOptions.url ?? 'unmatched', statusCode: reply.statusCode, durationMs }, 'Request completed');
  });
  app.addHook('onClose', async () => { metrics.close(); await options.database?.close(); });
  registerMapConfig(app, config);

  const problem = (request: FastifyRequest, reply: FastifyReply, status: number, code: string, message: string) => reply.code(status).send({ error: { code, message, requestId: request.id } });
  app.setErrorHandler((error, request, reply) => {
    const httpError = error instanceof Error && 'statusCode' in error ? error : undefined;
    const statusCode = typeof httpError?.statusCode === 'number' && httpError.statusCode >= 400 && httpError.statusCode < 500 ? httpError.statusCode : 500;
    if (statusCode === 500) recordProblem(app, { where: 'request', error, request });
    else request.log.warn({ event: 'request_rejected', statusCode }, 'Request rejected');
    return problem(request, reply, statusCode, statusCode === 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST', statusCode === 500 ? 'An unexpected error occurred.' : 'The request could not be processed.');
  });
  // A page address that leads nowhere (board StNotFound): a browser gets the app, which says so, still with 404.
  app.setNotFoundHandler((request, reply) => config.SERVE_WEB && request.method === 'GET' && !request.url.startsWith('/api/') && !/\.[a-z0-9]+(\?|$)/i.test(request.url)
    && (request.headers.accept ?? '').includes('text/html') ? reply.code(404).type('text/html').sendFile('index.html') : problem(request, reply, 404, 'NOT_FOUND', 'Route not found.'));

  const authenticate = async (request: FastifyRequest, reply: FastifyReply) => {
    if (!verifier) return problem(request, reply, 503, 'AUTH_UNAVAILABLE', 'Sign-in is not configured.');
    const authorization = request.headers.authorization;
    if (!authorization?.startsWith('Bearer ') || authorization.length > 8192) {
      reply.header('www-authenticate', 'Bearer');
      return problem(request, reply, 401, 'UNAUTHORIZED', 'A valid access token is required.');
    }
    try { identities.set(request, await verifier(authorization.slice(7))); }
    catch (error) {
      if (error instanceof AuthenticationUnavailable) return problem(request, reply, 503, 'AUTH_UNAVAILABLE', 'Sign-in is temporarily unavailable.');
      request.log.warn({ event: 'authentication_rejected' }, 'Access token rejected');
      reply.header('www-authenticate', 'Bearer');
      return problem(request, reply, 401, 'UNAUTHORIZED', 'A valid access token is required.');
    }
  };
  const health = (ready: boolean, database: Health['checks']['database']): Health => ({ status: ready ? 'ok' : 'not_ready', service: 'party-server', version: config.APP_VERSION, checks: { authentication: verifier ? 'configured' : 'not_configured', database } });
  app.get('/api/health/live', async () => health(true, options.database ? 'not_checked' : 'not_configured'));
  app.get('/api/health/ready', async (request, reply) => {
    let database: Health['checks']['database'] = 'not_configured';
    if (options.database) {
      try { await options.database.check(); database = 'available'; }
      catch { database = 'unavailable'; request.log.warn({ event: 'database_check_failed' }, 'Database readiness check failed'); }
    }
    const ready = Boolean(verifier) && database === 'available';
    return reply.code(ready ? 200 : 503).send(health(ready, database));
  });
  app.get('/api/me', { preHandler: authenticate }, async request => identities.get(request));
  app.get('/api/ops/metrics', { preHandler: authenticate }, async (request, reply) => {
    if (!identities.get(request)?.scopes.includes('ops:read')) return problem(request, reply, 403, 'FORBIDDEN', 'Operational access is required.');
    return { ...metrics.snapshot(), database: options.database?.snapshot() ?? null };
  });
  const rooms = options.database?.client && config.ROOM_TOKEN_SECRET ? registerRoomNetworking(app, options.database.client, config, verifier) : undefined;
  if (options.database?.client && config.ROOM_TOKEN_SECRET) { registerAssetRoutes(app, options.database.client, config); registerGeoPhotoRoutes(app, options.database.client, config); }
  // Editing together shares the rooms' socket server, under its own namespace and its own tickets.
  const live = rooms && config.ROOM_TOKEN_SECRET ? createEditorLive(rooms.io, config.ROOM_TOKEN_SECRET, app.log, config.TRUST_CLOUDFLARE_LOCAL) : undefined;
  if (options.database?.client) {
    const owner = createOwnerAccess(app, config, options.database.client);
    registerLocalHosting(app, options.database.client, config, owner, live);
    registerGrapherImport(app, owner);
    registerFeedbackRoutes(app, options.database.client, config, owner);
    registerDeviceLogs(app, options.database.client, config, owner);
    registerPeopleRoutes(app, options.database.client, config, owner, live);
    registerRoleRoutes(app, options.database.client, owner, live);
    registerGroupRoutes(app, options.database.client, owner);
    registerPrefabRoutes(app, options.database.client, owner);
    registerSavePointRoutes(app, options.database.client, owner);
    registerStyleRoutes(app, options.database.client, owner);
    if (config.ROOM_TOKEN_SECRET) registerGalleryRoutes(app, options.database.client, config, owner);
    registerPackAdminRoutes(app, options.database.client, config, owner);
    registerSiteLook(app, options.database.client, owner);
    registerMinigameCovers(app, options.database.client, owner);
    registerGeoPlaces(app, options.database.client, owner);
    registerKlipyKeys(app, options.database.client, owner);
    registerMapillaryKey(app, options.database.client, owner);
    registerFlags(app, options.database.client);
    registerStreetPictures(app, options.database.client);
    registerMediaLibrary(app, options.database.client, config, owner);
    registerAdminRoutes(app, options.database.client, config, owner, { metrics, database: options.database,
      connections: () => rooms?.io.engine.clientsCount ?? 0, connectedRoomIds: rooms?.connectedRoomIds ?? (() => []), reconnects: rooms?.reconnectsLastHour ?? (() => 0) });
    if (rooms) registerSideGames(app, options.database.client, config, rooms.gateway, rooms.io);
    if (rooms) { const lobbies = createLobbies(options.database.client); registerArcade(app, options.database.client, config, rooms.gateway, createRounds(options.database.client, config, rooms.service, lobbies), lobbies); }
  }
  if (config.SERVE_WEB) {
    // Files are looked up on each request (wildcard), not listed once at start: after a rebuild or deploy the new
    // files are served at once, instead of "not found" (which left pages that load a part on demand blank).
    // Each file goes out as the build's Brotli or gzip copy when the browser takes one (apps/web/tooling/compress-assets.ts).
    // Files under /assets/ have their content's hash in the name, so a browser keeps them for a year; the page itself
    // is checked every time, so a new release is seen at once.
    void app.register(staticFiles, { root: fileURLToPath(new URL('../../web/dist/', import.meta.url)), prefix: '/', wildcard: true, index: false, cacheControl: false, preCompressed: true,
      setHeaders: (response, path) => { response.header('cache-control', /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache'); } });
    app.get('/', async (_request, reply) => reply.sendFile('index.html'));
  }
  return app;
}
