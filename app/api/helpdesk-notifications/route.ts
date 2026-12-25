import { createClient } from '@supabase/supabase-js';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAILBOX = 'projectapexhelpdesk@gmail.com';
const LEASE_MS = 5 * 60_000;
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: {'Cache-Control':'no-store'} });

export async function POST(req: NextRequest) {
  const signingKey = process.env.HELPDESK_DISPATCH_SIGNING_KEY;
  const bridgeSecret = process.env.HELPDESK_MAIL_BRIDGE_SECRET;
  const bridgeUrl = process.env.HELPDESK_MAIL_BRIDGE_URL;
  const production = process.env.VERCEL_ENV === 'production' ||
    (!process.env.VERCEL_ENV && !!process.env.NEXT_PUBLIC_SITE_URL);
  const environment = process.env.HELPDESK_ENVIRONMENT || (production ? 'production' : undefined);
  // Existing production dispatch began on Dec 13. Exclude earlier historical tickets.
  const cutover = process.env.HELPDESK_ALERT_CUTOVER || (production ? '2026-12-13T22:42:48Z' : undefined);
  const dbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const dbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!signingKey || signingKey.length < 32 || !bridgeSecret || bridgeSecret.length < 32 ||
      !bridgeUrl || !cutover || !Number.isFinite(Date.parse(cutover)) || !dbUrl || !dbKey ||
      !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(bridgeUrl)) {
    return json({error:'notification service not configured'},503);
  }
  // The explicit environment marker is required even when Vercel system variables are disabled.
  const expectedDbUrl = environment === 'staging'
    ? 'https://yixieujxjygnphefhtzm.supabase.co'
    : environment === 'production'
      ? 'https://flqxswsiescshbdzcqwj.supabase.co' : null;
  if (!expectedDbUrl || dbUrl !== expectedDbUrl ||
      (process.env.VERCEL_ENV === 'preview' && environment !== 'staging') ||
      (process.env.VERCEL_ENV === 'production' && environment !== 'production')) {
    return json({error:'notification database isolation check failed'},503);
  }
  const body = await req.json().catch(() => null);
  const ticketId = body?.ticketId;
  const stamp = body?.sentAt;
  const supplied = req.headers.get('x-apex-signature') || '';
  if ((ticketId !== null && (typeof ticketId !== 'string' || !UUID.test(ticketId))) ||
      typeof stamp !== 'string' || !/^\d{10}$/.test(stamp) ||
      Math.abs(Date.now()/1000 - Number(stamp)) > 600 || !/^[a-f0-9]{64}$/.test(supplied)) {
    return json({error:'invalid dispatch'},401);
  }
  const expected = createHmac('sha256', signingKey).update((ticketId ?? 'sweep') + ':' + stamp).digest();
  if (!timingSafeEqual(expected, Buffer.from(supplied,'hex'))) return json({error:'invalid dispatch'},401);

  const admin = createClient(dbUrl,dbKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const now = new Date().toISOString();
  // Do not read ticket bodies, contact details or categories.
  let query = admin.from('support_tickets').select('id,created_at')
    .gte('created_at',cutover).is('helpdesk_alerted_at',null)
    .or('helpdesk_alert_claim_until.is.null,helpdesk_alert_claim_until.lt.'+now)
    .order('created_at',{ascending:true}).limit(2);
  if(ticketId) query=query.eq('id',ticketId);
  const {data: rows,error} = await query;
  if(error) return json({error:'queue read failed'},503);
  let delivered=0, deferred=0;
  for(const row of rows || []) {
    const claim=randomUUID();
    const leasedAt=new Date().toISOString();
    const expires=new Date(Date.now()+LEASE_MS).toISOString();
    const {data: leased,error: leaseError}=await admin.from('support_tickets')
      .update({helpdesk_alert_claim_id:claim,helpdesk_alert_claim_until:expires})
      .eq('id',row.id).gte('created_at',cutover).is('helpdesk_alerted_at',null)
      .or('helpdesk_alert_claim_until.is.null,helpdesk_alert_claim_until.lt.'+leasedAt)
      .select('id,created_at').maybeSingle();
    if(leaseError){deferred++;continue;}
    if(!leased)continue;
    try {
      const resp=await fetch(bridgeUrl,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({secret:bridgeSecret,ticketId:leased.id,receivedAt:leased.created_at}),
        signal:AbortSignal.timeout(20_000),cache:'no-store'
      });
      const ack=await resp.json();
      if(!resp.ok||ack?.ok!==true||ack.ticketId!==leased.id||ack.mailbox!==MAILBOX||
         !['sent','already_sent'].includes(ack.result)) throw new Error('bridge did not confirm');
      const {data: marked,error: markError}=await admin.from('support_tickets')
        .update({helpdesk_alerted_at:new Date().toISOString(),helpdesk_alert_claim_id:null,helpdesk_alert_claim_until:null})
        .eq('id',leased.id).eq('helpdesk_alert_claim_id',claim).is('helpdesk_alerted_at',null).select('id').maybeSingle();
      if(markError||!marked) throw new Error('marker not confirmed');
      delivered++;
    }catch{
      // Never mark uncertain deliveries. Retain the short lease so Gmail Sent has time to index.
      deferred++;
    }
  }
  return json({delivered,deferred},deferred ? 503 : 200);
}
