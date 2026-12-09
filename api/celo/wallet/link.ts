import { recoverMessageAddress, isAddress } from 'viem';
import { adminMarketplaceDb, FirebaseRequestAuthError, verifyFirebaseRequest } from '../../../server/firebase-admin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    const signature = typeof req.body?.signature === 'string' ? req.body.signature.trim() : '';
    if (!isAddress(address) || !/^0x[0-9a-fA-F]{130}$/.test(signature)) {
      return res.status(400).json({ error: 'Wallet address or signature is invalid.' });
    }

    const db = adminMarketplaceDb();
    const challengeRef = db.collection('celoWalletChallenges').doc(user.uid);
    const challengeSnap = await challengeRef.get();
    if (!challengeSnap.exists) return res.status(409).json({ error: 'Request a fresh wallet verification challenge.' });
    const challenge = challengeSnap.data()!;
    if (challenge.expiresAt?.toDate?.().getTime() <= Date.now() ||
        String(challenge.address).toLowerCase() !== address.toLowerCase()) {
      return res.status(409).json({ error: 'Wallet verification challenge expired or does not match.' });
    }

    const recovered = await recoverMessageAddress({ message: String(challenge.message), signature: signature as `0x${string}` });
    if (recovered.toLowerCase() !== address.toLowerCase()) {
      return res.status(403).json({ error: 'Signature does not prove ownership of this wallet.' });
    }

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
      linkedAt: new Date(),
      updatedAt: new Date(),
    }, { merge: true });
    await challengeRef.delete();
    return res.status(200).json({ ok: true, linked: true });
  } catch (error) {
    if (error instanceof FirebaseRequestAuthError) return res.status(error.statusCode).json({ error: error.message });
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to link wallet.' });
  }
}
