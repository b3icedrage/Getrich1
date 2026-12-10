export default async function handler(_req: any, res: any) {
  return res.status(410).json({ error: 'Booking checkout has moved to NOWPayments. Whop remains enabled for Oryveka subscriptions only.' });
}
