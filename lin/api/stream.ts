import { handleStreamProxy } from '../server/ytmProxy';

export default async function handler(req: Request): Promise<Response> {
  return handleStreamProxy(req);
}

export const config = {
  runtime: 'edge',
};
