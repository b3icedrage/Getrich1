import { isAddress, isHash, type Address, type Hash } from 'viem';
import { adminDb, FirebaseRequestAuthError, verifyFirebaseRequest } from '../../server/firebase-admin.js';
import { celoChain, celoToken, sendSellerPayout, verifyStablecoinTransfer, type CeloTokenSymbol } from '../../server/celo.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const paymentIntentId = typeof req.body?.paymentIntentId === 'string' ? req.body.paymentIntentId.trim() : '';
    const txHash = typeof req.body?.txHash === 'string' ? req.body.txHash.trim() : '';
    if (!/^celo_[a-f0-9]{32}$/.test(paymentIntentId) || !isHash(txHash)) {
      return res.status(400).json({ error: 'Invalid payment intent or transaction hash.' });
    }

    const db = adminDb();
    const intentRef = db.collection('celoPaymentIntents').doc(paymentIntentId);
    const intentSnap = await intentRef.get();
    if (!intentSnap.exists) return res.status(404).json({ error: 'Payment intent not found.' });
    const intent = intentSnap.data()!;
    if (intent.buyerUid !== user.uid) return res.status(403).json({ error: 'Payment intent belongs to another customer.' });
    if (intent.status === 'paid') {
      return res.status(200).json({ ok: true, paymentStatus: 'paid', payoutStatus: intent.payoutStatus ?? 'pending', txHash: intent.txHash });
    }
    const intentExpiryMs = intent.expiresAt?.toDate?.().getTime();
    if (intent.status !== 'created' || !Number.isFinite(intentExpiryMs) || intentExpiryMs <= Date.now()) {
      return res.status(409).json({ error: 'Payment intent expired or is no longer payable.' });
    }

    if (Number(intent.chainId) !== celoChain().id) return res.status(409).json({ error: 'Payment intent belongs to a different Celo network.' });
    const symbol = intent.symbol as CeloTokenSymbol;
    const token = celoToken(symbol);
    if (token.address.toLowerCase() !== String(intent.tokenAddress).toLowerCase()) {
      return res.status(409).json({ error: 'Payment token configuration mismatch.' });
    }
    const expectedAmount = BigInt(String(intent.amountBaseUnits));
    const verified = await verifyStablecoinTransfer({
      hash: txHash as Hash,
      expectedFrom: intent.payerAddress as Address,
      expectedTo: intent.treasuryAddress as Address,
      expectedToken: token.address,
      expectedAmount,
    });
    if (!verified.confirmed) {
      return res.status(202).json({ ok: false, paymentStatus: 'confirming', message: 'Your payment is on-chain and awaiting an additional confirmation.' });
    }

    const bookingRef = db.collection('bookings').doc(String(intent.bookingId));
    const txRef = db.collection('celoTxHashes').doc(txHash.toLowerCase());
    await db.runTransaction(async (tx) => {
      const [freshIntent, freshBooking, existingTx] = await Promise.all([
        tx.get(intentRef), tx.get(bookingRef), tx.get(txRef),
      ]);
      if (!freshIntent.exists || !freshBooking.exists) throw new Error('Payment intent or booking no longer exists.');
      if (existingTx.exists && existingTx.data()?.paymentIntentId !== paymentIntentId) {
        throw new Error('This blockchain transaction has already been used.');
      }
      const fresh = freshIntent.data()!;
      const booking = freshBooking.data()!;
      if (fresh.buyerUid !== user.uid) throw new Error('Payment intent owner mismatch.');
      if (fresh.status === 'paid') return;
      if (booking.clientId !== user.uid || booking.paymentStatus !== 'pending' || booking.status !== 'delivered') {
        throw new Error('Booking is no longer eligible for payment.');
      }
      tx.create(txRef, {
        txHash,
        paymentIntentId,
        bookingId: intent.bookingId,
        payerAddress: verified.from,
        createdAt: new Date(),
      });
      tx.update(intentRef, {
        status: 'paid',
        txHash,
        payerAddress: verified.from,
        paidAt: new Date(),
        updatedAt: new Date(),
      });
      tx.update(bookingRef, {
        paymentStatus: 'paid',
        paymentProvider: 'celo',
        celoPaymentTxHash: txHash,
        celoPaymentSymbol: symbol,
        celoPayerAddress: verified.from,
        payoutStatus: 'pending',
        paidAt: new Date(),
        updatedAt: new Date(),
      });
    });

    const sellerWalletSnap = await db.collection('celoWallets').doc(String(intent.sellerUid)).get();
    const sellerAddress = sellerWalletSnap.data()?.address;
    if (!sellerWalletSnap.exists || !isAddress(String(sellerAddress ?? ''))) {
      await bookingRef.update({ payoutStatus: 'not_ready', updatedAt: new Date() });
      await intentRef.update({ payoutStatus: 'not_ready', updatedAt: new Date() });
      return res.status(200).json({ ok: true, paymentStatus: 'paid', payoutStatus: 'not_ready', message: 'Payment received. The seller must link a verified Celo wallet before payout.' });
    }

    if (process.env.CELO_AUTO_PAYOUT_ENABLED?.trim().toLowerCase() !== 'true') {
      await bookingRef.update({ payoutStatus: 'paused', updatedAt: new Date() });
      await intentRef.update({ payoutStatus: 'paused', updatedAt: new Date() });
      return res.status(200).json({
        ok: true,
        paymentStatus: 'paid',
        payoutStatus: 'paused',
        paymentTxHash: txHash,
        message: 'Payment is confirmed. Seller payout is paused until the marketplace enables Celo payouts.',
      });
    }

    let payout: Awaited<ReturnType<typeof sendSellerPayout>>;
    try {
      payout = await sendSellerPayout({
        bookingId: String(intent.bookingId),
        recipient: sellerAddress as Address,
        symbol,
        amountCents: Number(intent.sellerNetCents),
      });
    } catch (payoutError) {
      // The buyer payment is already verified and must remain successful.
      // An uncertain treasury broadcast is held for manual reconciliation.
      const payoutRecord = await db.collection('celoPayouts').doc(String(intent.bookingId)).get();
      const uncertainBroadcast = payoutRecord.exists && payoutRecord.data()?.status === 'manual_review';
      const payoutStatus = uncertainBroadcast ? 'manual_review' : 'failed';
      await bookingRef.update({ payoutStatus, updatedAt: new Date() });
      await intentRef.update({ payoutStatus, updatedAt: new Date() });
      console.error('Celo seller payout needs attention:', payoutError);
      return res.status(200).json({
        ok: true,
        paymentStatus: 'paid',
        payoutStatus,
        paymentTxHash: txHash,
        message: uncertainBroadcast
          ? 'Your payment is confirmed. The seller payout needs a treasury reconciliation check before any retry.'
          : 'Your payment is confirmed. The seller payout could not be sent yet and can be retried after the treasury issue is resolved.',
      });
    }
    await bookingRef.update({
      payoutStatus: payout.status === 'confirmed' ? 'paid' : payout.status === 'manual_review' ? 'manual_review' : 'processing',
      ...(payout.txHash ? { celoPayoutTxHash: payout.txHash } : {}),
      ...(payout.status === 'confirmed' ? { status: 'completed', payoutSettledAt: new Date() } : {}),
      updatedAt: new Date(),
    });
    await intentRef.update({ payoutStatus: payout.status, payoutTxHash: payout.txHash ?? null, updatedAt: new Date() });

    return res.status(200).json({
      ok: true,
      paymentStatus: 'paid',
      payoutStatus: payout.status,
      paymentTxHash: txHash,
      payoutTxHash: payout.txHash ?? null,
    });
  } catch (error) {
    if (error instanceof FirebaseRequestAuthError) return res.status(error.statusCode).json({ error: error.message });
    console.error('Celo payment verification failed:', error);
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to verify payment.' });
  }
}
