import { adminMarketplaceDb, FirebaseRequestAuthError, verifyFirebaseRequest } from '../../../server/firebase-admin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const user = await verifyFirebaseRequest(req);
    const db = adminMarketplaceDb();
    const snap = await db.collection('celoWallets').doc(user.uid).get();
    const data = snap.data();
    return res.status(200).json({
      linked: snap.exists && data?.verified === true,
      phoneLinked: Boolean(user.phone_number),
      phoneNumber: typeof user.phone_number === 'string' ? user.phone_number : null,
    });
  } catch (error) {
    if (error instanceof FirebaseRequestAuthError) return res.status(error.statusCode).json({ error: error.message });
    return res.status(500).json({ error: 'Unable to load Celo wallet status.' });
  }
}
