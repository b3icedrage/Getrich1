import { getSupportedStablecoins, isNowPaymentsConfigured } from '../../server/nowpayments.js';
export default async function handler(req:any,res:any) {
 if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
 if(!isNowPaymentsConfigured()) return res.status(503).json({error:'NOWPayments is not configured.'});
 try { return res.status(200).json({currencies:await getSupportedStablecoins()}); }
 catch(error) { console.error('NOWPayments currency lookup failed:',error); return res.status(503).json({error:error instanceof Error?error.message:'Could not load supported currencies.'}); }
}
