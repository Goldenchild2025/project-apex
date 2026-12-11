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

    const admin = getAdminClient();

    const { data: targetFilm, error: filmError } = await admin
      .from('films')
      .select('id, user_id, upvotes')
      .eq('id', filmId)
      .single();

    if (filmError || !targetFilm) {
      return NextResponse.json({ error: 'Drop not found.' }, { status: 404 });
    }

    if (targetFilm.user_id && targetFilm.user_id === user.id) {
      return NextResponse.json(
        { error: 'You cannot vote on your own drop.' },
        { status: 403 }
      );
    }

    const { data: existingVote, error: existingVoteError } = await admin
      .from('user_votes')
      .select('id')
      .eq('film_id', filmId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (existingVoteError) {
      return NextResponse.json({ error: existingVoteError.message }, { status: 500 });
    }

    if (existingVote) {
      return NextResponse.json(
        { error: 'You have already voted on this drop.', upvotes: targetFilm.upvotes ?? 0, newUpvotes: targetFilm.upvotes ?? 0 },
        { status: 409 }
      );
    }

    const { error: insertError } = await admin.from('user_votes').insert({
      film_id: filmId,
      user_id: user.id,
    });

    if (insertError) {
      if (insertError.code === 'P0001') {
        return NextResponse.json(
          { error: 'You cannot vote on your own drop.' },
          { status: 403 }
        );
      }
      if (insertError.code === '23505') {
        return NextResponse.json(
          { error: 'You have already voted on this drop.', upvotes: targetFilm.upvotes ?? 0, newUpvotes: targetFilm.upvotes ?? 0 },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    const nextUpvotes = Number(targetFilm.upvotes ?? 0) + 1;

    const { data: updatedFilm, error: updateError } = await admin
      .from('films')
      .update({ upvotes: nextUpvotes })
      .eq('id', filmId)
      .select('id, upvotes')
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      filmId,
      upvotes: updatedFilm?.upvotes ?? nextUpvotes,
      newUpvotes: updatedFilm?.upvotes ?? nextUpvotes,
    });
  } catch (err) {
    console.error('Vote route error:', err);
    return NextResponse.json({ error: 'Failed to process vote.' }, { status: 500 });
  }
}
