import { randomBytes } from 'node:crypto';
import { adminMarketplaceDb, FirebaseRequestAuthError, verifyFirebaseRequest } from '../../../server/firebase-admin.js';
import { isAddress, type Address } from 'viem';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    if (!isAddress(address)) return res.status(400).json({ error: 'Connect a valid Celo wallet first.' });

    const db = adminMarketplaceDb();
    const nonce = randomBytes(24).toString('hex');
    const domain = new URL(process.env.APP_URL || 'https://oryveka.qd.je').host;
    const message = [
      'Oryveka Celo wallet ownership verification',
      `Domain: ${domain}`,
      `Firebase account: ${user.uid}`,
      `Wallet: ${address.toLowerCase()}`,
      `Nonce: ${nonce}`,
      'Purpose: link this wallet to receive marketplace service payouts.',
    ].join('\n');
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await db.collection('celoWalletChallenges').doc(user.uid).set({
      nonce, address: address.toLowerCase(), message, expiresAt, createdAt: new Date(),
    });
    return res.status(200).json({ message, expiresAt: expiresAt.toISOString() });
  } catch (error) {
    if (error instanceof FirebaseRequestAuthError) return res.status(error.statusCode).json({ error: error.message });
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to create wallet challenge.' });
  }
}
