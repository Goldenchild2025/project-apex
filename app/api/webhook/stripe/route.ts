import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

    if (!stripeSecretKey || !webhookSecret) {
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
      return NextResponse.json({ error: `Webhook Error: ${message}` }, { status: 400 });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const filmId = session.metadata?.filmId || '';
      const rawTier = session.metadata?.tier || 'featured';
      const tier =
        rawTier === 'pro' ? 'pro' : rawTier === 'boost' ? 'boost' : 'featured';
      const userId = session.metadata?.userId || '';

      if (filmId) {
        const filmUpdate =
          tier === 'boost'
            ? {
                tier: 'boost',
                is_featured: false,
                payment_status: 'paid',
              }
            : {
                tier,
                is_featured: true,
                payment_status: 'paid',
              };

        const { error: updateError } = await supabaseAdmin
          .from('films')
          .update(filmUpdate)
          .eq('id', filmId);

        if (updateError) {
          console.error('Supabase Film Fulfillment Error:', updateError);
          return NextResponse.json({ error: updateError.message }, { status: 500 });
        }
      }

      if (userId) {
        const profilePatch: Record<string, string> = {};
        if (tier === 'pro') {
          profilePatch.subscription_tier = 'pro';
        }
        if (typeof session.customer === 'string' && session.customer) {
          profilePatch.stripe_customer_id = session.customer;
        }
        if (typeof session.subscription === 'string' && session.subscription) {
          profilePatch.stripe_subscription_id = session.subscription;
        }

        if (Object.keys(profilePatch).length > 0) {
          const { error: profileError } = await supabaseAdmin
            .from('profiles')
            .update(profilePatch)
            .eq('id', userId);

          if (profileError) {
            console.error('Supabase Profile Update Error:', profileError);
            return NextResponse.json({ error: profileError.message }, { status: 500 });
          }
        }
      }
    }

    if (event.type === 'checkout.session.expired') {
      const session = event.data.object as Stripe.Checkout.Session;
      const filmId = session.metadata?.filmId || '';
      if (filmId) {
        await supabaseAdmin
          .from('films')
          .update({ payment_status: 'expired' })
          .eq('id', filmId)
          .eq('payment_status', 'pending');
      }
    }

    if (
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      const subscription = event.data.object as Stripe.Subscription;
      const userId = subscription.metadata?.userId || '';
      const isActive =
        event.type === 'customer.subscription.updated' &&
        (subscription.status === 'active' || subscription.status === 'trialing');

      if (userId) {
        const { error: subSyncError } = await supabaseAdmin
          .from('profiles')
          .update({
            subscription_tier: isActive ? 'pro' : 'free',
            ...(isActive ? {} : { stripe_subscription_id: null }),
          })
          .eq('id', userId);

        if (subSyncError) {
          console.error('Subscription Sync Error:', subSyncError);
          return NextResponse.json({ error: subSyncError.message }, { status: 500 });
        }

        if (!isActive) {
          await supabaseAdmin
            .from('films')
            .update({
              tier: 'free',
              is_featured: false,
            })
            .eq('user_id', userId)
            .eq('tier', 'pro');
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Webhook internal error';
    console.error('Stripe Webhook Handler Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}