import { handleInnerTubeProxy } from '../server/ytmProxy';

export default async function handler(req: Request): Promise<Response> {
  return handleInnerTubeProxy(req);
}

export const config = {
  runtime: 'edge',
};
