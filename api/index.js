// Vercel serverless entry: every /api/* request is routed here (see vercel.json).
// The web app itself is served as static files from dist/ by Vercel's CDN.
import { app } from '../server/app.js';

export default app;
