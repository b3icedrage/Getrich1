import { randomBytes } from 'node:crypto';
import { adminMarketplaceDb, FirebaseRequestAuthError, verifyFirebaseRequest } from '../../../server/firebase-admin.js';
import { celoToken, celoChain, treasuryAddress } from '../../../server/celo.js';
import type { Address } from 'viem';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return res.status(400).json({ error: 'Connect a valid Celo wallet first.' });

    const db = adminMarketplaceDb();
    const nonce = randomBytes(24).toString('hex');
    const proofToken = celoToken('cUSD');
    const treasury = treasuryAddress();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await db.collection('celoWalletChallenges').doc(user.uid).set({
      nonce, address: address.toLowerCase(), tokenAddress: proofToken.address,
      feeCurrency: proofToken.feeCurrency ?? null, treasuryAddress: treasury,
      chainId: celoChain().id, expiresAt, createdAt: new Date(),
    });
    return res.status(200).json({
      chainId: celoChain().id,
      tokenAddress: proofToken.address,
      feeCurrency: proofToken.feeCurrency ?? null,
      treasuryAddress: treasury,
      amountBaseUnits: '0',
      expiresAt: expiresAt.toISOString(),
      explanation: 'Approve a zero-value cUSD transfer to Oryveka to prove wallet ownership. No stablecoin principal is transferred; the network fee is paid using Celo fee abstraction.',
    });
  } catch (error) {
    if (error instanceof FirebaseRequestAuthError) return res.status(error.statusCode).json({ error: error.message });
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Unable to create wallet verification request.' });
  }
}
