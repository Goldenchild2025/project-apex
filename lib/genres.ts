// lib/genres.ts

export const EXTRA_VIDEO_GENRES = [
  'Action & Adventure',
  'Science Fiction',
  'Horror',
  'Thriller & Suspense',
  'Drama',
  'Comedy',
  'Romance',
  'Crime & Mystery',
  'Fantasy',
  'Animation',
  'Documentaries',
  'Music Videos',
  'Movie Trailers',
  'Experimental Films',
] as const;

export const EXTRA_GENRES = [
  'East Coast Hip-Hop',
  'West Coast Hip-Hop',
  'Midwest Hip-Hop',
  'Boom Bap',
  'Conscious Rap',
  'Drill',
  'Neo-Soul',
  'Southern Soul',
  'Funk',
  'Motown-inspired Soul',
  'Mainstream Pop',
  'Indie Pop',
  'K-Pop',
  'Traditional Gospel',
  'Contemporary Gospel',
  'Christian Rap',
  'Classic Rock',
  'Alternative Rock',
  'Hard Rock',
  'Metal',
  'EDM',
  'House',
  'Techno',
  'Dubstep',
  'Trance',
  'Afrobeats',
  'Amapiano',
  'Dancehall',
  'Reggaeton',
  'Latin',
  'Smooth Jazz',
  'Traditional Jazz',
  'Beats',
  'Orchestral',
  'Cinematic Scores',
  'Ambient',
  'Outlaw Country',
  'Country Rap',
  'Americana',
  ...EXTRA_VIDEO_GENRES,
] as const;

export const PROJECT_APEX_GENRES = [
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
] as const;

export type ApexGenre = typeof PROJECT_APEX_GENRES[number];

// Helper to normalize and match genres safely across filters & case variations
export function normalizeGenre(genre?: string): string {
  if (!genre) return 'Cyber Rap';
  const match = PROJECT_APEX_GENRES.find(
    (g) => g.toLowerCase() === genre.trim().toLowerCase()
  );
  return match || genre.trim();
}