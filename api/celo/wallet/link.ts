import { isAddress, isHash, type Address, type Hash } from 'viem';
import { adminMarketplaceDb, FirebaseRequestAuthError, verifyFirebaseRequest } from '../../../server/firebase-admin.js';
import { verifyWalletControlTransfer } from '../../../server/celo.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    const txHash = typeof req.body?.txHash === 'string' ? req.body.txHash.trim() : '';
    if (!isAddress(address) || !isHash(txHash)) {
      return res.status(400).json({ error: 'Wallet address or verification transaction hash is invalid.' });
    }

    const db = adminMarketplaceDb();
    const challengeRef = db.collection('celoWalletChallenges').doc(user.uid);
    const challengeSnap = await challengeRef.get();
    if (!challengeSnap.exists) return res.status(409).json({ error: 'Request a fresh wallet verification challenge.' });
    const challenge = challengeSnap.data()!;
    const expiry = challenge.expiresAt?.toDate?.().getTime();
    if (!Number.isFinite(expiry) || expiry <= Date.now() ||
        String(challenge.address).toLowerCase() !== address.toLowerCase()) {
      return res.status(409).json({ error: 'Wallet verification request expired or does not match.' });
    }

    await verifyWalletControlTransfer({
      hash: txHash as Hash,
      expectedAddress: address as Address,
      expectedTreasury: challenge.treasuryAddress as Address,
      tokenAddress: challenge.tokenAddress as Address,
    });

    const userSnap = await db.collection('users').doc(user.uid).get();
    const providerSnap = await db.collection('providers').doc(user.uid).get();
    if (!userSnap.exists || userSnap.data()?.role !== 'seller' ||
        !providerSnap.exists || providerSnap.data()?.ownerId !== user.uid) {
      return res.status(403).json({ error: 'Only an existing seller with a professional profile can link a payout wallet.' });
    }

    await db.collection('celoWallets').doc(user.uid).set({
      uid: user.uid,
      address: address.toLowerCase(),
      verified: true,
      phoneE164: typeof user.phone_number === 'string' ? user.phone_number : null,
      proofTxHash: txHash,
      linkedAt: new Date(),
      updatedAt: new Date(),
    }, { merge: true });
    await challengeRef.delete();
    return res.status(200).json({ ok: true, linked: true });
  } catch (error) {
    if (error instanceof FirebaseRequestAuthError) return res.status(error.statusCode).json({ error: error.message });
    console.error('Celo wallet ownership verification failed:', error);
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to verify wallet ownership.' });
  }
}
