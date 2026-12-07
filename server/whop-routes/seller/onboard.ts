import { WhopClient, WhopEnvironment } from '@whop/sdk';
import { FirebaseRequestAuthError, verifySellerRequest } from '../../../server/firebase-admin.js';
import { isWhopSandbox } from '../../../server/whop.js';

function whopErrorMessage(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  const value = error as {
    body?: { error?: { message?: unknown; code?: unknown } | string; message?: unknown };
    response?: { status?: number; data?: { error?: { message?: unknown; code?: unknown } | string } };
    error?: { message?: unknown; code?: unknown } | string;
    message?: unknown;
    status?: number;
    statusCode?: number;
    code?: unknown;
  };
  const nested = value.body?.error ?? value.response?.data?.error;
  const nestedMessage = typeof nested === 'string' ? nested : nested?.message;
  const candidates = [nestedMessage, value.error && typeof value.error === 'object' ? value.error.message : value.error, value.body?.message, value.message];
  const status = value.status ?? value.statusCode ?? value.response?.status;
  const code = typeof nested === 'object' && nested ? nested.code : value.code;
  if (status === 403) return 'Whop denied account creation (403). WHOP_API_KEY must be an Account API key with the company:create_child permission enabled.';
  if (status === 401) return 'Whop rejected WHOP_API_KEY (401). Check that the production key matches the configured Whop environment.';
  if (status === 409) return 'Whop reports that this seller external ID is already assigned. Retry once; the same seller account should be reused.';
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim() && !/request failed/i.test(candidate)) {
      return `Whop: ${candidate.trim().slice(0, 200)}${status ? ` (HTTP ${status})` : ''}`;
    }
  }
  if (typeof status === 'number') return `Whop rejected the seller account request (HTTP ${status})${code ? ` · ${String(code).slice(0, 60)}` : ''}.`;
  return null;
}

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
      title: `${String(providerData.fullName ?? user.name ?? 'Oryveka seller').trim().slice(0, 48)} ${user.uid.slice(0, 6)}`.slice(0, 60),
      // Whop expects the ISO-3166 alpha-2 country code in uppercase (e.g. KE).
      country: country as never,
      send_customer_emails: false,
      // Stable external_id makes retries reuse this seller subaccount instead of
      // creating duplicates if Whop succeeds but our Firestore write is interrupted.
      external_id: user.uid,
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
    return res.status(503).json({ error: whopErrorMessage(error) || 'Whop could not create the seller account. Check that WHOP_API_KEY is an Account API key with company:create_child permission.' });
  }
}
