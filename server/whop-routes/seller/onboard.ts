import { WhopClient, WhopEnvironment } from '@whop/sdk';
import { adminDb, verifyFirebaseRequest } from '../../../server/firebase-admin.js';

function whopClient() {
  const token = process.env.WHOP_API_KEY?.trim();
  if (!token) throw new Error('WHOP_API_KEY is not configured.');
  return new WhopClient({
    token,
    environment: process.env.WHOP_SANDBOX === 'true' ? WhopEnvironment.Sandbox : WhopEnvironment.Production,
  });
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    if (!user.email) return res.status(400).json({ error: 'A verified email is required for seller onboarding.' });
    const country = String(req.body?.country ?? 'KE').toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) return res.status(400).json({ error: 'Enter a valid two-letter country code.' });
    const db = adminDb();
    const providerRef = db.collection('providers').doc(user.uid);
    const userRef = db.collection('users').doc(user.uid);
    const [provider, userSnap] = await Promise.all([providerRef.get(), userRef.get()]);
    if (!provider.exists || provider.data()?.ownerId !== user.uid) {
      return res.status(403).json({ error: 'Create your seller profile before connecting payouts.' });
    }
    const existing = String(userSnap.data()?.whopSubaccountId ?? provider.data()?.whopSubaccountId ?? provider.data()?.whopConnectedAccountId ?? '');
    if (existing.startsWith('biz_')) {
      await userRef.set({ whopSubaccountId: existing, updatedAt: new Date() }, { merge: true });
      return res.status(200).json({ companyId: existing, alreadyConnected: true });
    }

    const account = await whopClient().accounts.create({
      email: user.email,
      title: String(provider.data()?.fullName ?? user.name ?? 'Getrich1 seller').slice(0, 60),
      country: country.toLowerCase() as never,
      send_customer_emails: false,
      metadata: { getrich1_user_id: user.uid },
    });
    if (!account.id) throw new Error('Whop did not return a connected seller account ID.');
    await Promise.all([
      userRef.set({ whopSubaccountId: account.id, updatedAt: new Date() }, { merge: true }),
      providerRef.update({
      whopSubaccountId: account.id,
      whopConnectedAccountId: account.id,
      whopKycStatus: 'not_started',
      whopPayoutReady: false,
      updatedAt: new Date(),
      }),
    ]);
    return res.status(201).json({ companyId: account.id, alreadyConnected: false });
  } catch (error) {
    console.error('Whop seller onboarding failed:', error);
    return res.status(503).json({ error: error instanceof Error ? error.message : 'Seller onboarding failed.' });
  }
}
