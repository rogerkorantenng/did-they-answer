import { createHandler } from '../server/reader.js';

const handle = createHandler();

export async function POST(request) {
  return handle(request);
}
