import { WhopClient, WhopEnvironment } from '@whop/sdk';
import { adminDb, verifyFirebaseRequest } from '../../../server/firebase-admin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const providerRef = adminDb().collection('providers').doc(user.uid);
    const provider = await providerRef.get();
    const companyId = String(provider.data()?.whopConnectedAccountId ?? '');
    if (!companyId.startsWith('biz_')) return res.status(409).json({ error: 'No connected seller account.' });
    const apiKey = process.env.WHOP_API_KEY?.trim();
    if (!apiKey) return res.status(503).json({ error: 'Whop API key is not configured.' });
    const whop = new WhopClient({
      token: apiKey,
      environment: process.env.WHOP_SANDBOX === 'true' ? WhopEnvironment.Sandbox : WhopEnvironment.Production,
    });
    const ledger = await whop.ledgerAccounts.retrieve({ id: companyId });
    const status = String(ledger.payout_account_details?.latest_verification?.status ?? 'not_started');
    const verified = ['approved', 'verified'].includes(status.toLowerCase());
    await providerRef.update({ whopKycStatus: status, whopPayoutReady: verified, updatedAt: new Date() });
    return res.status(200).json({ companyId, status, verified });
  } catch (error) {
    console.error('Whop seller status sync failed:', error);
    return res.status(503).json({ error: error instanceof Error ? error.message : 'Could not read seller verification.' });
  }
}
