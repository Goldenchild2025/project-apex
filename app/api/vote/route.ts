import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function getAdminClient() {
  if (!supabaseServiceKey) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    const token = authHeader?.replace(/^Bearer\s+/i, '').trim();

    if (!token) {
      return NextResponse.json({ error: 'Authentication required to vote.' }, { status: 401 });
    }

    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 });
    }

    const body = (await req.json().catch(() => null)) as {
      filmId?: string;
      film_id?: string;
    } | null;

    const rawFilmId = body?.filmId ?? body?.film_id;
    const filmId = typeof rawFilmId === 'string' ? rawFilmId.trim() : '';
    if (!filmId) {
      return NextResponse.json({ error: 'filmId is required.' }, { status: 400 });
    }

    // Require the production environment for this release.
    if (new URL(supabaseUrl).hostname !== 'flqxswsiescshbdzcqwj.supabase.co' || process.env.VERCEL_ENV !== 'production') {
      return NextResponse.json({ error: 'Voting upgrade is not configured for this environment.' }, { status: 503 });
    }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(filmId)) {
      return NextResponse.json({ error: 'Drop not found.' }, { status: 404 });
    }

    const admin = getAdminClient();
    const { data, error } = await admin.rpc('apex_record_verified_vote', {
      p_user_id: user.id,
      p_film_id: filmId,
    }).single();

    if (error || !data) {
      console.error('Atomic vote failed:', error?.code);
      return NextResponse.json({ error: 'Failed to process vote.' }, { status: 500 });
    }

    const vote = data as { result: string; new_upvotes: number | null; voted_film_id: string | null };
    if (vote.result === 'not_found') return NextResponse.json({ error: 'Drop not found.' }, { status: 404 });
    if (vote.result === 'self_vote') return NextResponse.json({ error: 'You cannot vote on your own drop.' }, { status: 403 });
    if (vote.result === 'owner_unverified') return NextResponse.json({ error: 'This drop requires verified creator ownership before voting.' }, { status: 403 });
    if (vote.result === 'duplicate') return NextResponse.json({
      error: 'Your account has already cast its vote across the platform.',
      votedFilmId: vote.voted_film_id,
      upvotes: vote.new_upvotes,
      newUpvotes: vote.new_upvotes,
    }, { status: 409 });
    if (vote.result !== 'recorded') return NextResponse.json({ error: 'Invalid vote.' }, { status: 400 });

    return NextResponse.json({
      success: true,
      filmId,
      votedFilmId: vote.voted_film_id,
      upvotes: vote.new_upvotes,
      newUpvotes: vote.new_upvotes,
    });
  } catch (err) {
    console.error('Vote route error:', err);
    return NextResponse.json({ error: 'Failed to process vote.' }, { status: 500 });
  }
}
