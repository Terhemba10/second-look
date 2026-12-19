// Serverless entry for Vercel. vercel.json sends every /api/* request here.
import { buildApp } from '../server/runtime.js';

const app = await buildApp();
const handler = (request: Request) => app.fetch(request);
export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const DELETE = handler;
