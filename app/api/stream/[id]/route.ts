import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const STORAGE_BUCKET = 'apex-media';

function extractStoragePath(rawUrlOrPath: string): { bucket: string; path: string } | null {
  const trimmed = rawUrlOrPath.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      const marker = `/${STORAGE_BUCKET}/`;
      const idx = parsed.pathname.indexOf(marker);
      if (idx !== -1) {
        const objectPath = decodeURIComponent(parsed.pathname.slice(idx + marker.length));
        return objectPath ? { bucket: STORAGE_BUCKET, path: objectPath } : null;
      }
      return null;
    } catch {
      return null;
    }
  }

  const cleaned = trimmed.replace(/^\/+/, '').replace(/^apex-media\//, '');
  return cleaned ? { bucket: STORAGE_BUCKET, path: cleaned } : null;
}

function guessContentType(pathOrExt: string, fallback = 'audio/mpeg'): string {
  const lower = pathOrExt.split('?')[0].toLowerCase();
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.m4a') || lower.endsWith('.aac')) return 'audio/mp4';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  return fallback;
}

function resolvePlayableContentType(rawType: string | undefined, sourcePath: string): string {
  const cleanType = (rawType || '').split(';')[0].trim().toLowerCase();
  if (
    cleanType &&
    cleanType !== 'application/octet-stream' &&
    !cleanType.startsWith('image/') &&
    !cleanType.startsWith('text/')
  ) {
    return cleanType;
  }
  return guessContentType(sourcePath, 'audio/mpeg');
}

function buildRangeResponse(
  buffer: ArrayBuffer,
  contentType: string,
  rangeHeader: string | null
): NextResponse {
  const totalSize = buffer.byteLength;
  const baseHeaders: Record<string, string> = {
    'Content-Type': contentType,
    'Content-Disposition': 'inline',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
  };

  if (rangeHeader && rangeHeader.startsWith('bytes=')) {
    const [startStr, endStr] = rangeHeader.replace('bytes=', '').split('-');
    const start = startStr ? parseInt(startStr, 10) : 0;
    const end = endStr ? Math.min(parseInt(endStr, 10), totalSize - 1) : totalSize - 1;

    if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end && start < totalSize) {
      const chunk = buffer.slice(start, end + 1);
      return new NextResponse(chunk, {
        status: 206,
        headers: {
          ...baseHeaders,
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Content-Length': String(chunk.byteLength),
        },
      });
    }
  }

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(totalSize),
    },
  });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const cleanId = id?.trim();
    if (!cleanId) {
      return new NextResponse('Missing drop ID.', { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '';
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || '';
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

    if (!supabaseUrl || (!serviceRoleKey && !supabaseAnonKey)) {
      return new NextResponse('Supabase stream configuration missing.', { status: 500 });
    }

    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey || supabaseAnonKey,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const { data: film, error: filmError } = await supabaseAdmin
      .from('films')
      .select('id, title, video_url')
      .eq('id', cleanId)
      .maybeSingle();

    if (filmError || !film?.video_url) {
      console.error('Stream 404 - missing film or video_url:', {
        cleanId,
        filmError: filmError?.message,
        video_url: film?.video_url,
      });
      return new NextResponse('Media stream not found.', { status: 404 });
    }

    const rangeHeader = req.headers.get('range');
    const parsedStorage = extractStoragePath(film.video_url);

    if (parsedStorage) {
      const basePath = parsedStorage.path;
      const candidatePaths = Array.from(
        new Set([
          basePath,
          `media/${basePath}`,
          `tracks/${basePath}`,
          `audio/${basePath}`,
          `videos/${basePath}`,
          `drops/${basePath}`,
        ])
      );

      let downloadedBlob: Blob | null = null;
      let resolvedPath = basePath;
      let lastErrorMessage = '';

      for (const candidate of candidatePaths) {
        const { data: blob, error: dlErr } = await supabaseAdmin.storage
          .from(parsedStorage.bucket)
          .download(candidate);

        if (!dlErr && blob) {
          downloadedBlob = blob;
          resolvedPath = candidate;
          break;
        }
        lastErrorMessage = dlErr?.message || 'Object not found';
      }

      if (!downloadedBlob) {
        console.error('Stream 404 - storage file not found in apex-media:', {
          cleanId,
          title: film.title,
          video_url: film.video_url,
          triedPaths: candidatePaths,
          lastErrorMessage,
        });
        return new NextResponse('Unable to load stream from storage.', { status: 404 });
      }

      const arrayBuffer = await downloadedBlob.arrayBuffer();
      const contentType = resolvePlayableContentType(downloadedBlob.type, resolvedPath);
      return buildRangeResponse(arrayBuffer, contentType, rangeHeader);
    }

    if (film.video_url.startsWith('https://') || film.video_url.startsWith('http://')) {
      const upstream = await fetch(film.video_url, {
        cache: 'no-store',
        headers: rangeHeader ? { Range: rangeHeader } : undefined,
      });

      if (!upstream.ok || !upstream.body) {
        console.error('Stream upstream error:', {
          cleanId,
          status: upstream.status,
          video_url: film.video_url,
        });
        return new NextResponse('Upstream media unavailable.', { status: 502 });
      }

      const contentType = resolvePlayableContentType(
        upstream.headers.get('content-type') || undefined,
        film.video_url
      );

      const headers: Record<string, string> = {
        'Content-Type': contentType,
        'Content-Disposition': 'inline',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      };

      const contentRange = upstream.headers.get('content-range');
      const contentLength = upstream.headers.get('content-length');
      if (contentRange) headers['Content-Range'] = contentRange;
      if (contentLength) headers['Content-Length'] = contentLength;

      return new NextResponse(upstream.body, {
        status: upstream.status === 206 ? 206 : 200,
        headers,
      });
    }

    return new NextResponse('Unsupported media source.', { status: 400 });
  } catch (err: unknown) {
    console.error('Stream route error:', err instanceof Error ? err.message : err);
    return new NextResponse('Failed to stream media.', { status: 500 });
  }
}