import { handleImageProxy } from '../server/ytmProxy';

export default async function handler(req: Request): Promise<Response> {
  return handleImageProxy(req);
}

export const config = {
  runtime: 'edge',
};
