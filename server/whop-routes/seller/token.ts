import { WhopClient, WhopEnvironment } from '@whop/sdk';
import { adminDb, verifyFirebaseRequest } from '../../../server/firebase-admin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const provider = await adminDb().collection('providers').doc(user.uid).get();
    const companyId = String(provider.data()?.whopConnectedAccountId ?? '');
    if (!companyId.startsWith('biz_')) return res.status(409).json({ error: 'Connect a Whop seller account first.' });
    const apiKey = process.env.WHOP_API_KEY?.trim();
    if (!apiKey) return res.status(503).json({ error: 'Whop API key is not configured.' });
    const whop = new WhopClient({
      token: apiKey,
      environment: process.env.WHOP_SANDBOX === 'true' ? WhopEnvironment.Sandbox : WhopEnvironment.Production,
    });
    const session = await whop.accessTokens.create({ account_id: companyId });
    return res.status(200).json({ token: session.token, companyId });
  } catch (error) {
    console.error('Whop seller token failed:', error);
    return res.status(503).json({ error: error instanceof Error ? error.message : 'Could not create payout session.' });
  }
}
