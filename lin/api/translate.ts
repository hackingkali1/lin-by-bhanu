import { handleTranslateProxy } from '../server/ytmProxy';

export default async function handler(req: Request): Promise<Response> {
  return handleTranslateProxy(req);
}

export const config = {
  runtime: 'edge',
};
