import { createApp } from '../server/app.ts';

/**
 * Vercel Serverless Function entry point.
 * Serves all /api/* and /auth/callback* routes using the shared Express app
 * backed by Upstash Redis (fail-closed in production when Redis vars are missing).
 */
const app = createApp();

export default app;
