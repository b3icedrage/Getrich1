import route from '../../server/whop-routes/webhook.js';

export const config = { api: { bodyParser: false } };

export default async function handler(req: any, res: any) {
  return route(req, res);
}
