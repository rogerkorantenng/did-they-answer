import { createHandler, isLive } from '../server/reader.js';

const handle = createHandler();

/** Tells the page, before anyone types, whether new letters are being read. */
export function GET() {
  return Response.json({ live: isLive() }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(request) {
  return handle(request);
}
