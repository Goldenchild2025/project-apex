import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
      return NextResponse.json(
        { error: 'Server voting credentials are not configured.' },
        { status: 500 }
      );
    }

    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized: Sign in required to vote.' }, { status: 401 });
    }

    const token = authHeader.slice(7).trim();
    const supabaseUserClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabaseUserClient.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized: Invalid or expired session.' }, { status: 401 });
    }

    let body: { filmId?: string | number };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
    }

    const normalizedFilmId = body?.filmId !== undefined && body?.filmId !== null
      ? String(body.filmId).trim()
      : '';

    if (!normalizedFilmId) {
      return NextResponse.json({ error: 'Missing filmId' }, { status: 400 });
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    const { data, error } = await supabaseAdmin.rpc('cast_film_vote', {
      p_user_id: user.id,
      p_film_id: normalizedFilmId,
    });

    if (error) {
      if (error.message?.includes('FILM_NOT_FOUND')) {
        return NextResponse.json({ error: 'Film drop not found' }, { status: 404 });
      }
      throw error;
    }

    const row = Array.isArray(data) ? data[0] : data;

    if (row?.already_voted) {
      return NextResponse.json(
        {
          error: 'You have already voted for this drop across the platform!',
          newUpvotes: row.new_upvotes,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      newUpvotes: row?.new_upvotes ?? 0,
    });
  } catch (err: any) {
    console.error('Vote API Error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}