import { verifyCheckoutVerificationToken, getWhopApiBaseUrl } from '../../server/whop.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
  const checkoutId = typeof body.checkoutId === 'string' ? body.checkoutId.trim() : '';
  const amountCents = Number(body.amountCents);
  const verificationToken = typeof body.verificationToken === 'string' ? body.verificationToken : '';

  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId) || !/^ch_[A-Za-z0-9]+$/.test(checkoutId) ||
      !Number.isSafeInteger(amountCents) || amountCents <= 0 ||
      !verifyCheckoutVerificationToken(checkoutId, amountCents, verificationToken)) {
    return res.status(400).json({ error: 'Invalid payment verification details' });
  }

  const apiKey = process.env.WHOP_API_KEY?.trim();
  const companyId = process.env.WHOP_COMPANY_ID?.trim();
  if (!apiKey || !companyId) {
    return res.status(503).json({ error: 'Whop is not configured for live verification' });
  }

  try {
    const response = await fetch(
      `${getWhopApiBaseUrl()}/payments/${encodeURIComponent(paymentId)}`,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Api-Version-Date': '2026-12-04',
        },
      }
    );

    if (response.status === 404) return res.status(202).json({ verified: false, pending: true });
    if (!response.ok) {
      console.error('Whop payment lookup failed:', response.status, await response.text().catch(() => ''));
      return res.status(502).json({ error: 'Whop could not verify this payment yet' });
    }

    const payment = await response.json() as {
      id?: string;
      account_id?: string;
      checkout_configuration_id?: string | null;
      status?: string;
      substatus?: string;
      currency?: string;
      amount_charged?: { amount?: string | number; currency?: string };
      refunded_amount?: { amount?: string | number } | null;
      auto_refunded?: boolean;
    };

    const charged = Math.abs(Number(payment.amount_charged?.amount));
    const actualCents = Math.round(charged * 100);
    const currency = String(payment.currency ?? payment.amount_charged?.currency ?? '').toLowerCase();

    if (payment.id !== paymentId || payment.account_id !== companyId ||
        payment.checkout_configuration_id !== checkoutId || currency !== 'usd' ||
        !Number.isFinite(actualCents) || actualCents !== amountCents) {
      return res.status(400).json({ error: 'Payment does not match this Getrich1 checkout' });
    }

    if (payment.status !== 'paid' || payment.substatus !== 'succeeded' ||
        payment.auto_refunded === true || Math.abs(Number(payment.refunded_amount?.amount ?? 0)) > 0) {
      return res.status(202).json({ verified: false, pending: true, status: payment.substatus ?? payment.status });
    }

    return res.status(200).json({
      verified: true,
      paymentId,
      checkoutId,
      amountCents: actualCents,
      currency,
    });
  } catch (error) {
    console.error('Whop verification error:', error);
    return res.status(502).json({ error: 'Unable to contact Whop for payment verification' });
  }
}
