import { EXTRA_GENRES } from '@/lib/genres';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const ALLOWED_GENRES = new Set([
  'Cyber Rap',
  'Southern Hip-Hop / Southern Rap',
  'Southern AI Trap / 601 Sound',
  'Cyber Cinematic / AI Film',
  'Phonk & Dark Trap',
  'Esoteric / Spiritual Lofi',
  'Hyperpop & Glitchcore',
  'Synthwave',
  'Reggae',
  'Blues',
  'Country',
  'R&B',
  'AI Movies',
  'Short Films',
  'AI TV Shows',
  'Episodic Series',
  'Animated Episodes',
  ...EXTRA_GENRES,
]);

const ALLOWED_RATINGS = new Set([
  'General',
  'Teen',
  'Teen (T)',
  'Explicit / Mature',
]);

const EXPLICIT_KEYWORDS = ['nsfw', 'explicit', '18+', 'uncensored', 'adult', 'porn', 'xxx'];

function isSafeHttpsUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol === 'https:') return parsed.toString();
    if (
      process.env.NODE_ENV === 'development' &&
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string') {
    const msg = (err as { message: string }).message;
    const details =
      'details' in err && typeof (err as { details?: unknown }).details === 'string'
        ? (err as { details: string }).details
        : '';
    return details ? `${msg} (${details})` : msg;
  }
  return 'Internal server error';
}

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
    const founderAdminEmail = (
      process.env.ADMIN_EMAIL ||
      process.env.NEXT_PUBLIC_ADMIN_EMAIL ||
      ''
    )
      .toLowerCase()
      .trim();

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Server Supabase configuration is missing.' },
        { status: 500 }
      );
    }

    const authHeader = req.headers.get('authorization');
    let userId: string | null = null;
    let userEmail = '';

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
        userId = user.id;
        userEmail = (user.email_confirmed_at ? user.email || '' : '').toLowerCase().trim();
      }
    }

    if (!userId && process.env.NODE_ENV === 'development') {
      userId = '00000000-0000-0000-0000-000000000000';
    }

    if (!userId) {
      return NextResponse.json(
        { error: 'Unauthorized: Please sign in before publishing a drop.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      title,
      genre,
      contentRating,
      description,
      selectedTier,
      videoUrl,
      artworkUrl,
      artistName,
    } = body ?? {};

    const cleanTitle = typeof title === 'string' ? title.trim() : '';
    if (!cleanTitle) {
      return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
    }

    if (typeof genre !== 'string' || !ALLOWED_GENRES.has(genre)) {
      return NextResponse.json({ error: 'Invalid genre category.' }, { status: 400 });
    }

    const cleanRating =
      typeof contentRating === 'string' && ALLOWED_RATINGS.has(contentRating)
        ? contentRating
        : 'General';

    // --- TIER & FOUNDER BYPASS VALIDATION ---
    const isFounderAdmin = Boolean(founderAdminEmail && userEmail === founderAdminEmail);

    const normalizedTier =
      selectedTier === 'pro'
        ? 'pro'
        : selectedTier === 'featured'
        ? 'featured'
        : selectedTier === 'boost'
        ? 'boost'
        : 'free';

    const isPaidTier = normalizedTier !== 'free';
    const isMovieEligibleTier =
      isFounderAdmin || normalizedTier === 'featured' || normalizedTier === 'pro';

    if (genre === 'AI Movies' && !isMovieEligibleTier) {
      return NextResponse.json(
        {
          error:
            'Unauthorized: AI Movies require the Featured ($25) or Pro Pass ($75/mo) tier.',
        },
        { status: 403 }
      );
    }

    // --- TEEN (T) & GENERAL CONTENT SAFETY FILTER ---
    const cleanDescription = typeof description === 'string' ? description.trim() : '';
    if (cleanRating === 'Teen (T)' || cleanRating === 'Teen' || cleanRating === 'General') {
      const combinedText = `${cleanTitle} ${cleanDescription}`.toLowerCase();
      const containsExplicitContent = EXPLICIT_KEYWORDS.some((keyword) =>
        combinedText.includes(keyword)
      );

      if (containsExplicitContent) {
        return NextResponse.json(
          {
            error:
              'Content Safety Policy: Submissions rated as Teen (T) or General cannot contain explicit or mature keywords.',
          },
          { status: 400 }
        );
      }
    }

    const safeVideoUrl = isSafeHttpsUrl(videoUrl);
    const safeArtworkUrl = isSafeHttpsUrl(artworkUrl);

    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey || supabaseAnonKey,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const access=await supabaseAdmin.from('profiles').select('block_uploads,block_purchases').eq('id',userId).maybeSingle();
    if(access.error) throw access.error;
    if(access.data?.block_uploads || (isPaidTier && access.data?.block_purchases))
      return NextResponse.json({error:'Account restrictions prevent this submission.'},{status:403});

    const submittedArtistName =
      typeof artistName === 'string' && artistName.trim() ? artistName.trim() : '';
    let finalCreatorName = submittedArtistName || 'King Ducko';

    if (!submittedArtistName && userId !== '00000000-0000-0000-0000-000000000000') {
      const { data: profileData } = await supabaseAdmin
        .from('profiles')
        .select('moniker')
        .eq('id', userId)
        .maybeSingle();

      if (profileData?.moniker) {
        finalCreatorName = profileData.moniker;
      }
    }

    // Grant paid tier perks immediately for verified Founder Admin; only checkout can mark a regular drop pending
    const activeTier = isFounderAdmin ? normalizedTier : 'free';
    const paymentStatus = isFounderAdmin && isPaidTier ? 'founder_bypass' : 'none';
    const isFeaturedActive = isFounderAdmin && isPaidTier;

    const { data: filmData, error: insertError } = await supabaseAdmin
      .rpc('apex_submit_drop_once', {
        p_storage_root: supabaseUrl.replace(/\/$/, '') + '/storage/v1/object/public/apex-media/',
        p_drop: {
          user_id: userId,
          title: cleanTitle,
          creator_name: finalCreatorName,
          artist_name: finalCreatorName,
          genre,
          content_rating: cleanRating,
          description: cleanDescription,
          tier: activeTier,
          requested_tier: normalizedTier,
          payment_status: paymentStatus,
          is_featured: isFeaturedActive,
          video_url: safeVideoUrl,
          artwork_url: safeArtworkUrl,
        },
      });

    if (insertError) {
      console.error('Drop submission failed', insertError.code);
      return NextResponse.json({ error: 'Unable to save this drop. Please retry.' }, { status: 500 });
    }
    if (filmData?.blocked) {
      const message = filmData.blocked === 'subscription'
        ? 'Pro Pass already exists on this account. No new drop or charge was created.'
        : filmData.blocked === 'paid'
        ? 'This drop is already paid. Check your dashboard.'
        : 'A Pro Pass checkout is open. Resume it from your dashboard.';
      return NextResponse.json({ error: message }, { status: 409 });
    }
    if (!filmData?.id) {
      return NextResponse.json({error:'No saved drop returned.'},{status:500});
    }

    return NextResponse.json({
      success: true,
      filmId: filmData.id,
      founderBypass: isFounderAdmin,
    });
  } catch (err: unknown) {
    const message = getErrorMessage(err);
    console.error('Submit Film API Error:', err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}