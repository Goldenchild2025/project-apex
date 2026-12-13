import { createClient } from '@supabase/supabase-js';

function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

async function checkAccess(request: Request): Promise<Response | null> {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) {
    return reply({ error: 'Sign in to use Pro Pass tools.' }, 401);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) {
    return reply({ error: 'Studio access is temporarily unavailable.' }, 503);
  }

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError && authError.status !== 401 && authError.status !== 403) {
    return reply({ error: 'Studio access is temporarily unavailable.' }, 503);
  }
  if (!user) {
    return reply({ error: 'Sign in again to use Pro Pass tools.' }, 401);
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('subscription_tier')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) {
    return reply({ error: 'Studio access is temporarily unavailable.' }, 503);
  }
  if (profile?.subscription_tier !== 'pro') {
    return reply({ error: 'This tool requires Pro Pass.' }, 403);
  }

  return null;
}

export async function GET(request: Request) {
  return (await checkAccess(request)) ?? reply({ allowed: true });
}

export async function POST(request: Request) {
  const blocked = await checkAccess(request);
  if (blocked) return blocked;

  const input = await request.json().catch(() => null);
  const topic = typeof input?.topic === 'string' ? input.topic.trim() : '';
  const vibe = typeof input?.vibe === 'string' ? input.vibe.trim() : '';
  const artist = typeof input?.artist === 'string' ? input.artist.trim() : '';
  const format = typeof input?.format === 'string' ? input.format.trim() : '';
  const tool = input?.tool;

  if (!topic || topic.length > 1200 || !vibe || vibe.length > 300 ||
      !artist || artist.length > 100 || !format || format.length > 100 ||
      (tool !== 'storyboard' && tool !== 'trailer')) {
    return reply({ error: 'Choose a tool and provide a valid format, artist, visual style, and scene concept.' }, 400);
  }

  const brief = [
    `Production format: ${format}`,
    `Lead artist: ${artist}`,
    `Visual style: ${vibe}`,
    `Concept: ${topic}`,
  ].join('\n');

  const instructions = tool === 'storyboard'
    ? [
        'Draft a six-panel storyboard from this brief.',
        'For each panel give a story beat, shot size, camera movement, lighting, sound cue, and duration.',
        'Describe how wardrobe, props, and screen direction carry across cuts.',
        'Finish with a standalone video-generation prompt for each panel.',
      ]
    : [
        'Plan a 30-second trailer from this brief.',
        'Use 0–5 seconds for the hook, 5–15 for setup, 15–25 for escalation, and 25–30 for the title and final beat.',
        'For each section supply visuals, edit rhythm, dialogue or title copy, and a music or sound cue.',
        'Finish with a shot list and a standalone generation prompt for the opening shot.',
      ];

  return reply({ prompt: `${instructions.join('\n')}\n\n${brief}` });
}
