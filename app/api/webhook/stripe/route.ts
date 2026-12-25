import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkoutEnvironment, prices, validPrice } from '@/lib/checkout';
import Stripe from 'stripe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

    if (!checkoutEnvironment(stripeSecretKey,supabaseUrl) || !webhookSecret) {
      return NextResponse.json(
        { error: 'Missing STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET.' },
        { status: 500 }
      );
    }

    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json(
        { error: 'Missing Supabase URL or service role key.' },
        { status: 500 }
      );
    }

    const bodyText = await req.text();
    const signature = req.headers.get('stripe-signature');

    if (!signature) {
      return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
    }

    const stripe = new Stripe(stripeSecretKey);

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(bodyText, signature, webhookSecret);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Invalid signature';
      console.error('Webhook signature verification failed:', message);
      return NextResponse.json({ error: 'Invalid Stripe signature' }, { status: 400 });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const live = stripeSecretKey.startsWith('sk_live_');
    if (event.livemode !== live) return NextResponse.json({error:'Wrong mode'},{status:400});
    const ok=()=>NextResponse.json({received:true});
    if (event.type==='customer.subscription.updated' || event.type==='customer.subscription.deleted') {
      const sub=await stripe.subscriptions.retrieve(event.data.object.id);
      const customer=typeof sub.customer==='string'?sub.customer:sub.customer.id;
      const item=sub.items.data[0];
      const active=sub.status==='active' && sub.items.data.length===1 && item?.quantity===1 &&
        validPrice(item.price,'pro');
      // Only a previously settled, linked subscription can change an account.
      const result=await supabaseAdmin.from('profiles').update({
        subscription_tier:active?'pro':'free',subscription_status:sub.status,
        ...(sub.status==='canceled'?{stripe_subscription_id:null}:{})
      }).eq('stripe_subscription_id',sub.id).eq('stripe_customer_id',customer).select('id');
      if(result.error) throw result.error;
      for(const profile of result.data || []) {
        if(!active) {
          const reset=await supabaseAdmin.from('films').update({tier:'free',is_featured:false})
            .eq('user_id',profile.id).eq('tier','pro').eq('payment_status','paid');
          if(reset.error) throw reset.error;
        }
      }
      return ok();
    }
    if(event.type!=='checkout.session.completed' && event.type!=='checkout.session.async_payment_succeeded' &&
       event.type!=='checkout.session.expired' && event.type!=='checkout.session.async_payment_failed') return ok();
    const meta=event.data.object.metadata;
    // The previous production flow issued per-drop sessions without an order ID.
    const legacy = live && !meta?.orderId && meta?.filmId && meta?.userId &&
      (meta.tier==='boost' || meta.tier==='featured');
    if(!meta?.orderId && !legacy) return ok();
    const session=await stripe.checkout.sessions.retrieve(event.data.object.id,{expand:['line_items','subscription']});
    const {orderId,filmId,userId,tier}=session.metadata || {};
    if((!orderId && !legacy) || !filmId || !userId || (tier!=='pro' && tier!=='boost' && tier!=='featured') || session.livemode !== live) return ok();
    const expired=session.status==='expired' || (event.type==='checkout.session.async_payment_failed' && session.payment_status==='unpaid');
    const sub=typeof session.subscription==='object'?session.subscription:null;
    const customer=typeof session.customer==='string'?session.customer:session.customer?.id;
    if(!expired){
      if(session.status!=='complete' || session.payment_status!=='paid') return ok();
      const item=session.line_items?.data[0];
      if(session.mode!==(tier==='pro'?'subscription':'payment') || session.currency!=='usd' ||
         session.amount_total!==prices[tier] || !item?.price || item.quantity!==1 ||
         session.line_items?.has_more || session.line_items?.data.length!==1 || !validPrice(item.price,tier))
        throw new Error('Checkout pricing mismatch');
      if(tier==='pro' && (!sub || sub.status!=='active' || sub.customer!==customer ||
          sub.items.data.length!==1 || sub.items.data[0].price.id!==item.price.id ||
          sub.metadata.orderId!==orderId)) throw new Error('Subscription not verified');
    }
    if (!orderId) {
      if (!legacy || tier !== meta?.tier || filmId !== meta.filmId || userId !== meta.userId ||
          session.id !== event.data.object.id || session.mode !== 'payment') return ok();
      const newer = await supabaseAdmin.from('apex_checkout_orders').select('id')
        .eq('film_id',filmId).limit(1);
      if (newer.error) throw newer.error;
      if (newer.data.length) return ok();
      const patch = expired ? {payment_status:'expired'} :
        {payment_status:'paid', tier, is_featured:tier==='featured'};
      const result = await supabaseAdmin.from('films').update(patch)
        .eq('id',filmId).eq('user_id',userId).eq('requested_tier',tier)
        .eq('tier','free').eq('payment_status','pending');
      if (result.error) throw result.error;
      return ok();
    }
    const {error}=await supabaseAdmin.rpc('apex_settle_checkout',{
      p_order:orderId,p_session:session.id,p_film:filmId,p_user:userId,p_tier:tier,
      p_expired:expired,p_customer:customer||null,p_subscription:sub?.id||null
    });
    if(error) throw error;
    return ok();
  } catch {
    return NextResponse.json({error:'Stripe reconciliation failed'},{status:500});
  }
}
