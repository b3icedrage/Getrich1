import { randomUUID } from 'node:crypto';
import { isAddress } from 'viem';
import { adminDb, FirebaseRequestAuthError, verifyFirebaseRequest } from '../../server/firebase-admin.js';
import { celoToken, centsToTokenUnits, celoChain, treasuryAddress, type CeloTokenSymbol } from '../../server/celo.js';
import { calculateBookingPricing } from '../../src/utils/marketplace.js';
import { resolveActiveSellerPlan } from '../../shared/marketplace-ledger.js';

const symbols: CeloTokenSymbol[] = ['USDC', 'USDT', 'cUSD'];

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const bookingId = typeof req.body?.bookingId === 'string' ? req.body.bookingId.trim() : '';
    const symbol = req.body?.symbol as CeloTokenSymbol;
    const payerAddress = typeof req.body?.payerAddress === 'string' ? req.body.payerAddress.trim() : '';
    if (!/^bk_[A-Za-z0-9_-]+$/.test(bookingId)) return res.status(400).json({ error: 'Invalid booking ID.' });
    if (!symbols.includes(symbol)) return res.status(400).json({ error: 'Select USDC, USDT or cUSD.' });
    if (!isAddress(payerAddress)) return res.status(400).json({ error: 'Connect your MiniPay wallet before creating a payment request.' });

    const db = adminDb();
    const bookingRef = db.collection('bookings').doc(bookingId);
    const bookingSnap = await bookingRef.get();
    if (!bookingSnap.exists) return res.status(404).json({ error: 'Booking not found.' });
    const booking = bookingSnap.data()!;
    if (booking.clientId !== user.uid) return res.status(403).json({ error: 'Only the booking customer can pay.' });
    if (booking.status !== 'delivered' || booking.paymentStatus !== 'pending') {
      return res.status(409).json({ error: 'This booking is not awaiting payment.' });
    }
    const expiry = booking.deliverablesExpireAt?.toDate?.();
    if (!expiry || expiry.getTime() <= Date.now()) {
      return res.status(410).json({ error: 'The delivery has expired. Ask the seller to submit the work again.' });
    }
    const activeDeliverable = await bookingRef.collection('deliverables').where('expiresAt', '>', new Date()).limit(1).get();
    if (activeDeliverable.empty) return res.status(409).json({ error: 'No active delivery files were found.' });

    const providerSnap = await db.collection('providers').doc(String(booking.providerId)).get();
    if (!providerSnap.exists) return res.status(409).json({ error: 'Seller profile is unavailable.' });
    const provider = providerSnap.data()!;
    if (provider.ownerId !== booking.providerOwnerId) return res.status(409).json({ error: 'Seller ownership mismatch.' });
    const sellerSnap = await db.collection('users').doc(String(booking.providerOwnerId)).get();
    if (!sellerSnap.exists || sellerSnap.data()?.role !== 'seller') return res.status(403).json({ error: 'Verified seller account required.' });

    const subscriptionSnap = await db.collection('subscriptions').doc(String(booking.providerOwnerId)).get();
    const planId = resolveActiveSellerPlan(subscriptionSnap.exists ? subscriptionSnap.data() : null);
    const pricing = calculateBookingPricing(Number(provider.hourlyRate), Number(booking.durationHours), planId);
    if (Number(booking.subtotalCents) !== pricing.subtotalCents) {
      return res.status(409).json({ error: 'Seller pricing changed. Create a new booking before paying.' });
    }

    const token = celoToken(symbol);
    const amount = centsToTokenUnits(pricing.totalCents, token.decimals);

    // Reuse a still-valid intent so a double tap cannot create two payable
    // requests for one booking. Expired intents are closed before replacement.
    const existingIntentId = String(booking.celoPaymentIntentId ?? '');
    if (existingIntentId) {
      const existingRef = db.collection('celoPaymentIntents').doc(existingIntentId);
      const existingSnap = await existingRef.get();
      if (existingSnap.exists) {
        const existing = existingSnap.data()!;
        if (existing.status === 'paid') return res.status(409).json({ error: 'A payment has already been registered for this booking. Refresh your bookings.' });
        const existingExpiry = existing.expiresAt?.toDate?.().getTime();
        if (existing.status === 'created' && Number.isFinite(existingExpiry) && existingExpiry > Date.now()) {
          if (String(existing.payerAddress).toLowerCase() !== payerAddress.toLowerCase()) {
            return res.status(409).json({ error: 'The open payment request belongs to a different wallet. Wait for it to expire before switching wallets.' });
          }
          if (existing.symbol !== symbol) {
            return res.status(409).json({ error: `A ${String(existing.symbol)} payment request is already open for this booking. Complete it or wait for it to expire.` });
          }
          return res.status(200).json({
            paymentIntentId: existing.id,
            chainId: existing.chainId,
            symbol: existing.symbol,
            tokenAddress: existing.tokenAddress,
            feeCurrency: existing.feeCurrency,
            decimals: token.decimals,
            amountBaseUnits: existing.amountBaseUnits,
            amountCents: existing.amountCents,
            treasuryAddress: existing.treasuryAddress,
            expiresAt: existing.expiresAt.toDate().toISOString(),
          });
        }
        if (existing.status === 'created') await existingRef.update({ status: 'expired', updatedAt: new Date() });
      }
      await bookingRef.update({ celoPaymentIntentId: null, updatedAt: new Date() });
    }
    const intentId = `celo_${randomUUID().replace(/-/g, '')}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);
    const treasury = treasuryAddress();

    await db.runTransaction(async (tx) => {
      const fresh = await tx.get(bookingRef);
      if (!fresh.exists || fresh.data()?.paymentStatus !== 'pending' || fresh.data()?.status !== 'delivered') {
        throw new Error('Booking is no longer awaiting payment.');
      }
      const currentIntent = String(fresh.data()?.celoPaymentIntentId ?? '');
      if (currentIntent) throw new Error('A payment request was created at the same time. Refresh the booking before retrying.');
      tx.create(db.collection('celoPaymentIntents').doc(intentId), {
        id: intentId,
        bookingId,
        buyerUid: user.uid,
        sellerUid: String(booking.providerOwnerId),
        payerAddress: payerAddress.toLowerCase(),
        symbol,
        tokenAddress: token.address,
        feeCurrency: token.feeCurrency ?? null,
        amountBaseUnits: amount.toString(),
        amountCents: pricing.totalCents,
        subtotalCents: pricing.subtotalCents,
        platformFeeCents: pricing.platformFeeCents,
        sellerNetCents: pricing.sellerNetCents,
        planId,
        treasuryAddress: treasury,
        chainId: celoChain().id,
        status: 'created',
        createdAt: now,
        expiresAt,
      });
      tx.update(bookingRef, {
        paymentProvider: 'celo',
        celoPaymentIntentId: intentId,
        celoPaymentSymbol: symbol,
        subtotalCents: pricing.subtotalCents,
        platformFeeCents: pricing.platformFeeCents,
        totalCents: pricing.totalCents,
        sellerPlanId: planId,
        feeRatePercent: pricing.feeRatePercent,
        updatedAt: now,
      });
    });

    return res.status(201).json({
      paymentIntentId: intentId,
      chainId: celoChain().id,
      symbol,
      tokenAddress: token.address,
      feeCurrency: token.feeCurrency ?? null,
      decimals: token.decimals,
      amountBaseUnits: amount.toString(),
      amountCents: pricing.totalCents,
      treasuryAddress: treasury,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    if (error instanceof FirebaseRequestAuthError) return res.status(error.statusCode).json({ error: error.message });
    console.error('Celo payment intent failed:', error);
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to create payment intent.' });
  }
}
