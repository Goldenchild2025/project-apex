import { supabase } from './supabaseClient';

export type VoteResponse = {
  success: boolean;
  newUpvotes?: number;
  alreadyVoted?: boolean;
  requiresAuth?: boolean;
  message?: string;
};

export async function handleVote(
  filmId: string | number,
  currentUpvotes = 0
): Promise<VoteResponse> {
  try {
    const normalizedFilmId = String(filmId ?? '').trim();
    if (!normalizedFilmId) {
      return { success: false, message: 'Invalid drop ID.' };
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.access_token) {
      return {
        success: false,
        requiresAuth: true,
        message: 'Sign in required to vote.',
      };
    }

    const res = await fetch('/api/vote', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ filmId: normalizedFilmId }),
    });

    const data = await res.json().catch(() => ({}));

    if (res.status === 401) {
      return {
        success: false,
        requiresAuth: true,
        message: data?.error || 'Session expired. Please sign in again.',
      };
    }

    if (res.status === 409) {
      return {
        success: false,
        alreadyVoted: true,
        newUpvotes:
          typeof data?.newUpvotes === 'number' ? data.newUpvotes : Number(currentUpvotes) || 0,
        message: data?.error || 'You have already voted for this drop across the platform!',
      };
    }

    if (!res.ok) {
      return {
        success: false,
        message: data?.error || 'Failed to register vote.',
      };
    }

    const newUpvotes =
      typeof data?.newUpvotes === 'number'
        ? data.newUpvotes
        : (Number(currentUpvotes) || 0) + 1;

    return {
      success: true,
      newUpvotes,
      message: 'Vote recorded!',
    };
  } catch (err: any) {
    console.error('Vote error:', err);
    return {
      success: false,
      message: err?.message || 'Failed to register vote.',
    };
  }
}