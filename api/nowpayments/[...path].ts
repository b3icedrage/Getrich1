import type { IncomingMessage } from 'node:http';
type Handler=(req:any,res:any)=>any;
const routes:Record<string,()=>Promise<{default:Handler}>>={
 'booking-checkout':()=>import('../../server/nowpayments-routes/booking-checkout.js'),
 'currencies':()=>import('../../server/nowpayments-routes/currencies.js'),
 'webhook':()=>import('../../server/nowpayments-routes/webhook.js'),
 'payout/retry':()=>import('../../server/nowpayments-routes/payout-retry.js'),
 'seller/wallet':()=>import('../../server/nowpayments-routes/seller-wallet.js'),
};
async function parseJsonBody(req:IncomingMessage&{body?:unknown}){if(req.body!==undefined)return;const chunks:Buffer[]=[];for await(const chunk of req)chunks.push(Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk));const raw=Buffer.concat(chunks).toString('utf8');if(!raw){req.body={};return;}try{req.body=JSON.parse(raw);}catch{throw new Error('Invalid JSON request body.');}}
export const config={api:{bodyParser:false}};
export default async function handler(req:any,res:any){
 const qp=Array.isArray(req.query?.path)?req.query.path.map(String):typeof req.query?.path==='string'?req.query.path.split('/').filter(Boolean):[];
 const pathname=typeof req.url==='string'?req.url.split('?')[0]:'';
 const up=pathname.startsWith('/api/nowpayments/')?pathname.slice('/api/nowpayments/'.length).split('/').filter(Boolean).map((p:string)=>decodeURIComponent(p)):[];
 const key=(qp.length?qp:up).join('/'),loader=routes[key];
 if(!loader)return res.status(404).json({error:'NOWPayments API route not found.'});
 if(key!=='webhook'){try{await parseJsonBody(req);}catch{return res.status(400).json({error:'Invalid JSON request body.'});}}
 const route=await loader();return route.default(req,res);
}
