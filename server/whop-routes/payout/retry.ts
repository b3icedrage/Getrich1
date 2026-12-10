export default async function handler(_req: any, res: any) {
  return res.status(410).json({ error: 'Seller crypto payouts have moved to NOWPayments.' });
}
