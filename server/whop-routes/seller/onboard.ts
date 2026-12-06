import { WhopClient, WhopEnvironment } from '@whop/sdk';
import { FirebaseRequestAuthError, verifySellerRequest } from '../../../server/firebase-admin.js';
import { isWhopSandbox } from '../../../server/whop.js';

function whopClient() {
  const token = process.env.WHOP_API_KEY?.trim();
  if (!token) throw new Error('WHOP_API_KEY is not configured.');
  return new WhopClient({
    token,
    environment: isWhopSandbox() ? WhopEnvironment.Sandbox : WhopEnvironment.Production,
  });
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const { user, providerRef, providerData } = await verifySellerRequest(req);
    if (!user.email) return res.status(400).json({ error: 'A verified email is required for seller onboarding.' });
    const country = String(req.body?.country ?? 'KE').toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) return res.status(400).json({ error: 'Enter a valid two-letter country code.' });
    const existing = String(providerData.whopConnectedAccountId ?? '');
    if (existing.startsWith('biz_')) return res.status(200).json({ companyId: existing, alreadyConnected: true });

    const account = await whopClient().accounts.create({
      email: user.email,
      title: String(providerData.fullName ?? user.name ?? 'Getrich1 seller').slice(0, 60),
      country: country.toLowerCase() as never,
      send_customer_emails: false,
      metadata: { getrich1_user_id: user.uid },
    });
    if (!account.id) throw new Error('Whop did not return a connected seller account ID.');
    await providerRef.update({
      whopConnectedAccountId: account.id,
      whopKycStatus: 'not_started',
      whopPayoutReady: false,
      updatedAt: new Date(),
    });
    return res.status(201).json({ companyId: account.id, alreadyConnected: false });
  } catch (error) {
    console.error('Whop seller onboarding failed:', error);
    if (error instanceof FirebaseRequestAuthError) return res.status(error.statusCode).json({ error: error.message });
    return res.status(503).json({ error: error instanceof Error ? error.message : 'Seller onboarding failed.' });
  }
}
