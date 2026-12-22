import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

import { validPrice, checkoutEnvironment } from '@/lib/checkout';

export async function POST(req: Request) {
  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

    if (!serviceRoleKey || !checkoutEnvironment(stripeSecretKey,supabaseUrl)) {
      return NextResponse.json({error:'Checkout environment unavailable.'},{status:503});
    }
    if (!stripeSecretKey) {
      return NextResponse.json(
        { error: 'Stripe is not configured on the server (missing STRIPE_SECRET_KEY).' },
        { status: 500 }
      );
    }

    if (stripeSecretKey.startsWith('sb_')) {
      return NextResponse.json(
        {
          error:
            'STRIPE_SECRET_KEY is set to a Supabase key (sb_...) instead of a Stripe secret key (sk_live_... or sk_test_...).',
        },
        { status: 500 }
      );
    }

    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json(
        { error: 'Supabase configuration is missing on the server.' },
        { status: 500 }
      );
    }

    // 1. Verify authenticated user from Bearer token
    const authHeader = req.headers.get('authorization');
    let verifiedUserId: string | null = null;
    let verifiedEmail: string | undefined;

    if (authHeader && authHeader.startsWith('Bearer ') && authHeader !== 'Bearer ') {
      const token = authHeader.replace('Bearer ', '').trim();
      const supabaseUserClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const {
        data: { user },
        error: authError,
      } = await supabaseUserClient.auth.getUser();

      if (!authError && user) {
        verifiedUserId = user.id;
        verifiedEmail = user.email;
      }
    }

    if (!verifiedUserId) {
      return NextResponse.json(
        { error: 'Unauthorized: Please sign in before starting checkout.' },
        { status: 401 }
      );
    }

    // 2. Parse & validate request payload
    const body = await req.json();
    const { filmId, tier } = body ?? {};

    if (!filmId || typeof filmId !== 'string') {
      return NextResponse.json({ error: 'A valid filmId is required.' }, { status: 400 });
    }

    if (tier !== 'boost' && tier !== 'featured' && tier !== 'pro') {
      return NextResponse.json(
        {
          error:
            'Invalid paid tier. Expected "boost" ($15), "featured" ($25/drop), or "pro" ($75/mo).',
        },
        { status: 400 }
      );
    }

    // 3. Verify the film exists and belongs to the authenticated user
    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey || supabaseAnonKey,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const { data: film, error: filmError } = await supabaseAdmin
      .from('films')
      .select('id, user_id, title, tier, genre, payment_status')
      .eq('id', filmId)
      .maybeSingle();

    if (filmError || !film) {
      return NextResponse.json({ error: 'Drop not found.' }, { status: 404 });
    }

    if (film.user_id !== verifiedUserId) {
      return NextResponse.json(
        { error: 'Forbidden: You can only upgrade your own drops.' },
        { status: 403 }
      );
    }

    const {data:profile,error:profileError}=await supabaseAdmin.from('profiles')
      .select('block_purchases,subscription_tier,stripe_subscription_id,subscription_status').eq('id',verifiedUserId).maybeSingle();
    if (profileError) throw profileError;
    if (profile?.block_purchases || (film.genre==='AI Movies' && tier==='boost')) {
      return NextResponse.json({error:'This purchase is unavailable.'},{status:403});
    }
    if (film.tier===tier || film.tier==='pro' || (film.tier==='featured' && tier==='boost') ||
        (tier==='pro' && (profile?.subscription_tier==='pro' || (profile?.stripe_subscription_id && profile.subscription_status!=='canceled')))) {
      return NextResponse.json({error:'This benefit is already active or a subscription exists.'},{status:409});
    }
    const origin = 'https://apex-platform-live-git-staging-infernocomputerspecialist-5250.vercel.app';
    const stripe = new Stripe(stripeSecretKey);

    const isPro = tier === 'pro';
    const isBoost = tier === 'boost';
    const boostPriceId =
      process.env.STRIPE_PRICE_BOOST?.trim() ||
      process.env.STRIPE_BOOST_PRICE_ID?.trim();
    const featuredPriceId =
      process.env.STRIPE_PRICE_FEATURED?.trim() ||
      process.env.STRIPE_CREATOR_PRO_PRICE_ID?.trim();
    const proPriceId =
      process.env.STRIPE_PRICE_PRO?.trim() ||
      process.env.STRIPE_PRO_PASS_PRICE_ID?.trim();

    let lineItem: Stripe.Checkout.SessionCreateParams.LineItem;

    if (isPro) {
      lineItem = proPriceId
        ? { price: proPriceId, quantity: 1 }
        : {
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'Project-Apex Pro Pass ($75/mo)',
                description:
                  'Priority AI studio access, AI Movies publishing, leaderboard boost & Battle Stadium bracket priority.',
              },
              unit_amount: 7500, // $75.00
              recurring: { interval: 'month' },
            },
            quantity: 1,
          };
    } else if (isBoost) {
      lineItem = boostPriceId
        ? { price: boostPriceId, quantity: 1 }
        : {
            price_data: {
              currency: 'usd',
              product_data: {
                name: `Project-Apex Drop Boost — ${film.title}`,
                description: 'Single-drop feed & Battle Stadium visibility boost.',
              },
              unit_amount: 1500, // $15.00 one-time boost
            },
            quantity: 1,
          };
    } else {
      lineItem = featuredPriceId
        ? { price: featuredPriceId, quantity: 1 }
        : {
            price_data: {
              currency: 'usd',
              product_data: {
                name: `Project-Apex Featured Spotlight — ${film.title}`,
                description:
                  'Homepage spotlight pinning, Featured badge & AI Movies release unlock.',
              },
              unit_amount: 2500, // $25.00 one-time drop boost
            },
            quantity: 1,
          };
    }

    const priceId=isPro ? proPriceId : isBoost ? boostPriceId : featuredPriceId;
    if (priceId && !validPrice(await stripe.prices.retrieve(priceId),tier)) {
      return NextResponse.json({error:'Price configuration does not match this tier.'},{status:503});
    }
    const orders=()=>supabaseAdmin.from('apex_checkout_orders');
    const {data:created,error:reserveError}=await orders().insert({film_id:film.id,user_id:verifiedUserId,tier}).select().single();
    if (reserveError && reserveError.code!=='23505') throw reserveError;
    const order=created || (await orders().select().eq('film_id',film.id).eq('user_id',verifiedUserId).eq('state','open').maybeSingle()).data;
    if (!order || order.tier!==tier) return NextResponse.json({error:'Finish the existing checkout or wait for it to expire.'},{status:409});
    const metadata = {
      orderId: order.id,
      filmId: String(film.id),
      userId: verifiedUserId,
      tier,
    };

    // 5. Create Stripe Checkout Session
    const session = order.session_id ? await stripe.checkout.sessions.retrieve(order.session_id) : await stripe.checkout.sessions.create({
      mode: isPro ? 'subscription' : 'payment',
      customer_email: verifiedEmail,
      line_items: [lineItem],
      metadata,
      ...(isPro
        ? {
            subscription_data: {
              metadata,
            },
          }
        : {}),
      success_url: `${origin}/dashboard?checkout=success&tier=${tier}&filmId=${encodeURIComponent(
        String(film.id)
      )}`,
      cancel_url: `${origin}/dashboard?checkout=cancelled&filmId=${encodeURIComponent(
        String(film.id)
      )}`,
    }, {idempotencyKey:'apex-'+order.id});

    if (!session.url || session.status!=='open') {
      if(session.status==='expired') await orders().update({state:'expired'}).eq('id',order.id).eq('state','open');
      return NextResponse.json({error:'Checkout closed. Refresh your dashboard before retrying.'},{status:409});
    }
    const bound=await orders().update({session_id:session.id}).eq('id',order.id).eq('state','open').select('id').single();
    if (bound.error) throw bound.error;
    const pending=await supabaseAdmin.from('films').update({requested_tier:tier,payment_status:'pending'})
      .eq('id',film.id).eq('user_id',verifiedUserId).eq('tier','free');
    if (pending.error) throw pending.error;
    if (!session.url) {
      throw new Error('Stripe did not return a checkout redirect URL.');
    }

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to create Stripe checkout session.';
    console.error('Create Checkout Session Error:', message);
    return NextResponse.json({ error: 'Unable to start checkout.' }, { status: 500 });
  }
}