import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

function resolveOrigin(req: Request): string {
  const configured = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '');

  if (configured) return configured;

  const reqOrigin = req.headers.get('origin')?.trim().replace(/\/$/, '');
  if (reqOrigin && /^https?:\/\//i.test(reqOrigin)) {
    return reqOrigin;
  }

  return 'http://localhost:3000';
}

export async function POST(req: Request) {
  try {
    const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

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
    const { filmId, tier, email } = body ?? {};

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
      .select('id, user_id, title')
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

    // Record pending requested tier before redirecting to Stripe
    await supabaseAdmin
      .from('films')
      .update({
        requested_tier: tier,
        payment_status: 'pending',
      })
      .eq('id', film.id);

    // 4. Resolve origin URL for success / cancel redirects
    const origin = resolveOrigin(req);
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

    const metadata = {
      filmId: String(film.id),
      userId: verifiedUserId,
      tier,
    };

    // 5. Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      mode: isPro ? 'subscription' : 'payment',
      customer_email: verifiedEmail || (typeof email === 'string' ? email : undefined),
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
    });

    if (!session.url) {
      throw new Error('Stripe did not return a checkout redirect URL.');
    }

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Failed to create Stripe checkout session.';
    console.error('Create Checkout Session Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}