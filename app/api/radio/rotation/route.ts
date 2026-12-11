import { supabase, supabaseConfigured } from '@/lib/supabaseClient';
import type { RadioTrack } from '@/lib/RadioProvider';

interface RadioRow {
  id: string | number | null;
  title: string | null;
  creator_name: string | null;
  artist_name: string | null;
  genre: string | null;
  video_url: string | null;
  artwork_url: string | null;
  poster_url?: string | null;
  upvotes: number | null;
}

const ROTATION_LIMIT = 25;
const CATALOG_PAGE_SIZE = 100;

function isAudioUrl(value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;

  try {
    const url = new URL(value.trim(), 'https://apex.invalid');
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      /\.(aac|aif|aiff|flac|m4a|mp3|oga|ogg|opus|wav|weba)$/i.test(decodeURIComponent(url.pathname));
  } catch {
    return false;
  }
}

export async function GET() {
  if (!supabaseConfigured) {
    return Response.json({ error: 'Radio catalog unavailable.' }, { status: 503 });
  }

  const rotation: RadioTrack[] = [];
  const columns = 'id,title,creator_name,artist_name,genre,video_url,artwork_url,upvotes';
  const legacyColumns = 'id,title,creator_name,artist_name,genre,video_url,artwork_url,upvotes,poster_url';
  let hasLegacyArtwork = true;

  const loadPage = (offset: number) =>
    supabase
      .from('films')
      .select(hasLegacyArtwork ? legacyColumns : columns)
      .order('upvotes', { ascending: false, nullsFirst: false })
      .order('id', { ascending: false })
      .range(offset, offset + CATALOG_PAGE_SIZE - 1)
      .overrideTypes<RadioRow[], { merge: false }>();

  for (let offset = 0; rotation.length < ROTATION_LIMIT; offset += CATALOG_PAGE_SIZE) {
    let page = await loadPage(offset);
    if (hasLegacyArtwork && page.error?.code === '42703' && page.error.message.includes('poster_url')) {
      hasLegacyArtwork = false;
      page = await loadPage(offset);
    }

    if (page.error || !page.data) {
      return Response.json({ error: 'Radio catalog unavailable.' }, { status: 503 });
    }

    for (const row of page.data) {
      if (row.id == null || !isAudioUrl(row.video_url)) continue;

      const id = String(row.id);
      rotation.push({
        id,
        title: row.title || 'Untitled Drop',
        artist: row.artist_name || row.creator_name || 'King Ducko',
        genre: row.genre || 'Southern Hip-Hop / Southern Rap',
        audioUrl: `/api/stream/${encodeURIComponent(id)}`,
        artworkUrl: row.artwork_url || row.poster_url || undefined,
        upvotes: row.upvotes ?? 0,
      });
      if (rotation.length === ROTATION_LIMIT) break;
    }

    if (page.data.length < CATALOG_PAGE_SIZE) break;
  }

  return Response.json({ tracks: rotation }, { headers: { 'Cache-Control': 'no-store' } });
}
