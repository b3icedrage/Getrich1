import { FirebaseRequestAuthError, verifySellerRequest } from '../../server/firebase-admin.js';
import { validatePayoutAddress } from '../../server/nowpayments.js';
export default async function handler(req:any,res:any) {
 try {
  const {providerRef,providerData}=await verifySellerRequest(req);
  if(req.method==='GET') return res.status(200).json({address:String(providerData.nowPaymentsWalletAddress??''),currency:String(providerData.nowPaymentsPayoutCurrency??'')});
  if(req.method!=='POST') return res.status(405).json({error:'Method not allowed'});
  const address=typeof req.body?.address==='string'?req.body.address.trim():'';
  const currency=typeof req.body?.currency==='string'?req.body.currency.trim().toLowerCase():'';
  if(!address||address.length>200) return res.status(400).json({error:'Enter a valid wallet address.'});
  const ticker=await validatePayoutAddress(address,currency);
  await providerRef.update({nowPaymentsWalletAddress:address,nowPaymentsPayoutCurrency:ticker,nowPaymentsWalletValidatedAt:new Date(),updatedAt:new Date()});
  return res.status(200).json({address,currency:ticker,message:'Wallet address validated and saved.'});
 } catch(error) {
  if(error instanceof FirebaseRequestAuthError) return res.status(error.statusCode).json({error:error.message});
  console.error('NOWPayments seller wallet setup failed:',error);
  return res.status(503).json({error:error instanceof Error?error.message:'Could not validate payout wallet.'});
 }
}
