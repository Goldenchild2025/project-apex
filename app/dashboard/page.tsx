'use client';

import { EXTRA_GENRES } from '@/lib/genres';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Sparkles,
  User,
  ArrowLeft,
  Plus,
  Trash2,
  Pencil,
  Wand2,
  Video,
  Music,
  Image as ImageIcon,
  ExternalLink,
  Copy,
  Check,
  TrendingUp,
  Vote,
  LogOut,
  Lock,
  Unlock,
  ShieldCheck,
  LogIn,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Flame,
  ChevronLeft,
  ChevronRight,
  Crown,
  X,
  Save,
  Loader2,
  Upload,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import AuthModal from '../AuthModal';
import SubmitFilmModal from '../components/SubmitFilmModal';
import BadgePopupModal from '../components/BadgePopupModal';
import LiveStation from '../components/LiveStation';
import OutboundAdAnalyticsCard from '../components/OutboundAdAnalyticsCard';
import { supabase, supabaseConfigured } from '@/lib/supabaseClient';
import { useAuth } from '@/lib/AuthProvider';

const ADMIN_EMAILS = new Set(['infernocomputerspecialist@gmail.com']);

type FilmRecord = {
  id: string | number;
  title: string;
  genre: string;
  upvotes: number;
  is_featured: boolean;
  tier?: string;
  artwork_url?: string;
  video_url?: string;
  created_at?: string;
  user_id?: string;
  artist_name?: string;
  creator_name?: string;
  description?: string;
};

type RatingLevel = 'G' | 'PG-13' | '18+';
type AgeGroup = 'under_13' | 'teen_13_17' | 'adult_18_plus';
type PaidTier = 'boost' | 'featured' | 'pro';

async function hashParentalPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(pin);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const EDIT_GENRE_OPTIONS = [
  'Southern Hip-Hop / Southern Rap',
  'Southern AI Trap / 601 Sound',
  'Cyber Rap',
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
];

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function EditDropModal({
  film,
  onClose,
  onSaved,
}: {
  film: FilmRecord | null;
  onClose: () => void;
  onSaved: (updated: FilmRecord) => void;
}) {
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Southern Hip-Hop / Southern Rap');
  const [creatorName, setCreatorName] = useState('');
  const [description, setDescription] = useState('');
  const [artworkUrl, setArtworkUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusLabel, setStatusLabel] = useState('Save Changes');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!film) return;
    setTitle(film.title || '');
    setGenre(film.genre || 'Southern Hip-Hop / Southern Rap');
    setCreatorName(film.artist_name || film.creator_name || 'King Ducko');
    setDescription(film.description || '');
    setArtworkUrl(film.artwork_url || '');
    setVideoUrl(film.video_url || '');
    setArtworkFile(null);
    setMediaFile(null);
    setStatusLabel('Save Changes');
    setErrorMsg(null);
  }, [film]);

  if (!film) return null;

  const ownerId = film.user_id;
  const uploadToApexMedia = async (file: File, kind: 'art' | 'media'): Promise<string> => {
    if (!ownerId) throw new Error('This drop has no owner assigned.');
    const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
    const safeBase = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9-_]/g, '_')
      .slice(0, 40);
    const filePath = `${kind}-${ownerId}-${crypto.randomUUID()}-${safeBase}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('apex-media')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(uploadError.message || `Failed to upload ${kind} file.`);
    }

    const { data: publicData } = supabase.storage.from('apex-media').getPublicUrl(filePath);
    if (!publicData?.publicUrl) {
      throw new Error(`Could not resolve public URL for uploaded ${kind} file.`);
    }

    return publicData.publicUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Drop title is required.');
      return;
    }

    if (!supabaseConfigured) {
      setErrorMsg('Supabase is not configured.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    try {
      let finalArtworkUrl = artworkUrl.trim() || null;
      let finalVideoUrl = videoUrl.trim() || null;

      if (artworkFile) {
        setStatusLabel('Uploading Artwork...');
        finalArtworkUrl = await uploadToApexMedia(artworkFile, 'art');
        setArtworkUrl(finalArtworkUrl);
      }

      if (mediaFile) {
        setStatusLabel('Uploading Media...');
        finalVideoUrl = await uploadToApexMedia(mediaFile, 'media');
        setVideoUrl(finalVideoUrl);
      }

      setStatusLabel('Saving Changes...');

      const payload = {
        title: title.trim(),
        genre: genre.trim(),
        creator_name: creatorName.trim() || 'King Ducko',
        artist_name: creatorName.trim() || 'King Ducko',
        description: description.trim() || null,
        artwork_url: finalArtworkUrl,
        video_url: finalVideoUrl,
      };

      const { data, error } = await supabase
        .from('films')
        .update(payload)
        .eq('id', film.id)
        .select('*')
        .single();

      if (error) {
        throw new Error(error.message || 'Could not save changes to drop.');
      }

      const updatedRecord: FilmRecord = {
        ...film,
        ...(data || payload),
      };

      window.dispatchEvent(new Event('apex-film-added'));
      onSaved(updatedRecord);
      onClose();
    } catch (err: any) {
      console.error('Failed to update drop:', err);
      setErrorMsg(err?.message || 'Could not save changes to drop.');
    } finally {
      setSaving(false);
      setStatusLabel('Save Changes');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
          aria-label="Close edit drop modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <span className="text-[10px] font-mono font-bold text-amber-400 uppercase tracking-widest">
            STUDIO CATALOG EDITOR
          </span>
          <h3 className="text-xl font-black text-white uppercase tracking-tight mt-1">
            Edit Drop
          </h3>
        </div>

        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs rounded-xl px-4 py-3">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase text-slate-400">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-400">Genre</label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                {EDIT_GENRE_OPTIONS.map((g) => (
                  <option key={g} value={g} className="bg-slate-900 text-white">
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-400">Creator / Artist Name</label>
              <input
                type="text"
                value={creatorName}
                onChange={(e) => setCreatorName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase text-slate-400">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10px] font-black uppercase text-slate-400">Artwork File or URL</label>
              <label className="text-[10px] font-black uppercase text-amber-400 hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer">
                <Upload className="w-3 h-3" /> Choose Artwork
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setArtworkFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>
            {artworkFile && (
              <p className="text-[11px] font-mono text-emerald-400 truncate">
                Selected: {artworkFile.name}
              </p>
            )}
            <input
              type="url"
              placeholder="https://..."
              value={artworkUrl}
              onChange={(e) => setArtworkUrl(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10px] font-black uppercase text-slate-400">Audio / Video File or URL</label>
              <label className="text-[10px] font-black uppercase text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1 cursor-pointer">
                <Upload className="w-3 h-3" /> Choose Audio / Video
                <input
                  type="file"
                  accept="audio/*,video/*"
                  onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>
            {mediaFile && (
              <p className="text-[11px] font-mono text-emerald-400 truncate">
                Selected: {mediaFile.name}
              </p>
            )}
            <input
              type="url"
              placeholder="https://..."
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-xs font-black uppercase text-slate-950 inline-flex items-center gap-2 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {saving ? statusLabel : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ParentalControlsCard({
  userId,
  initialAgeGroup,
  initialMaxRating,
  initialGuardianEmail,
  initialPinHash,
  initialBlockPurchases,
  initialBlockUploads,
  onSaved,
}: {
  userId: string;
  initialAgeGroup: AgeGroup;
  initialMaxRating: RatingLevel;
  initialGuardianEmail: string;
  initialPinHash: string | null;
  initialBlockPurchases: boolean;
  initialBlockUploads: boolean;
  onSaved: (message: string) => void;
}) {
  const sessionKey = `apex_parent_pin_unlocked_${userId}`;

  const [ageGroup, setAgeGroup] = useState<AgeGroup>(initialAgeGroup);
  const [maxRating, setMaxRating] = useState<RatingLevel>(initialMaxRating);
  const [guardianEmail, setGuardianEmail] = useState(initialGuardianEmail);
  const [blockPurchases, setBlockPurchases] = useState(initialBlockPurchases);
  const [blockUploads, setBlockUploads] = useState(initialBlockUploads);

  const [storedPinHash, setStoredPinHash] = useState<string | null>(initialPinHash);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    if (!initialPinHash) return true;
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem(sessionKey) === '1';
  });
  const [pinInput, setPinInput] = useState('');
  const [newPin, setNewPin] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setAgeGroup(initialAgeGroup);
    setMaxRating(initialMaxRating);
    setGuardianEmail(initialGuardianEmail);
    setBlockPurchases(initialBlockPurchases);
    setBlockUploads(initialBlockUploads);
    setStoredPinHash(initialPinHash);

    if (!initialPinHash) {
      setIsUnlocked(true);
      if (typeof window !== 'undefined') sessionStorage.removeItem(sessionKey);
    } else if (typeof window !== 'undefined') {
      setIsUnlocked(sessionStorage.getItem(sessionKey) === '1');
    }
  }, [
    sessionKey,
    initialAgeGroup,
    initialMaxRating,
    initialGuardianEmail,
    initialPinHash,
    initialBlockPurchases,
    initialBlockUploads,
  ]);

  const handleAgePresetChange = (nextAge: AgeGroup) => {
    setAgeGroup(nextAge);
    if (nextAge === 'under_13') {
      setMaxRating('G');
      setBlockPurchases(true);
      setBlockUploads(true);
    } else if (nextAge === 'teen_13_17') {
      setMaxRating('PG-13');
      setBlockPurchases(true);
      setBlockUploads(false);
    } else {
      setMaxRating('18+');
      setBlockPurchases(false);
      setBlockUploads(false);
    }
  };

  const handleUnlockWithPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!storedPinHash) {
      setIsUnlocked(true);
      return;
    }
    const candidate = await hashParentalPin(pinInput.trim());
    if (candidate === storedPinHash) {
      setIsUnlocked(true);
      setPinInput('');
      if (typeof window !== 'undefined') {
        sessionStorage.setItem(sessionKey, '1');
      }
    } else {
      setErrorMsg('Incorrect Parent PIN.');
    }
  };

  const handleDisablePin = async () => {
    if (!supabaseConfigured || !userId) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      const { error } = await supabase.from('profiles').upsert(
        {
          id: userId,
          parent_pin_hash: null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (error) throw error;

      setStoredPinHash(null);
      setNewPin('');
      setPinInput('');
      setIsUnlocked(true);
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem(sessionKey);
      }
      window.dispatchEvent(new Event('apex-parental-updated'));
      onSaved('4-digit Parent PIN lock disabled.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to disable Parent PIN.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!supabaseConfigured || !userId) return;
    setErrorMsg(null);

    if (ageGroup === 'under_13' && !guardianEmail.trim()) {
      setErrorMsg('Parent / Guardian email is required for Under-13 accounts.');
      return;
    }

    if (newPin && !/^\d{4}$/.test(newPin)) {
      setErrorMsg('Parent PIN must be 4 digits.');
      return;
    }

    setSaving(true);
    try {
      const nextHash = newPin ? await hashParentalPin(newPin) : storedPinHash;

      const { error } = await supabase.from('profiles').upsert(
        {
          id: userId,
          age_group: ageGroup,
          max_allowed_rating: maxRating,
          guardian_email: guardianEmail.trim() || null,
          parent_pin_hash: nextHash,
          block_purchases: blockPurchases,
          block_uploads: blockUploads,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (error) throw error;

      setStoredPinHash(nextHash);
      setNewPin('');
      setIsUnlocked(true);
      if (typeof window !== 'undefined') {
        if (nextHash) {
          sessionStorage.setItem(sessionKey, '1');
        } else {
          sessionStorage.removeItem(sessionKey);
        }
      }
      window.dispatchEvent(new Event('apex-parental-updated'));
      onSaved('Parental & Teen safety settings saved.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save parental controls.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="parental-controls" className="scroll-mt-32 bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" /> Parental & Teen Controls
        </h2>
        <span className="text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase border bg-emerald-500/10 text-emerald-400 border-emerald-500/30">
          {maxRating} Max
        </span>
      </div>

      {errorMsg && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] rounded-xl px-3 py-2">
          {errorMsg}
        </div>
      )}

      {!isUnlocked ? (
        <form onSubmit={handleUnlockWithPin} className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
            <Lock className="w-4 h-4" /> Protected by 4-Digit Parent PIN
          </div>
          <p className="text-[11px] text-slate-400">
            Enter your Parent PIN to adjust age limits, uploads, purchase locks ($15–$75/mo), or disable the PIN.
          </p>
          <div className="flex items-center gap-2">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              className="w-28 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-center font-mono text-sm text-white tracking-widest focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-4 py-2 rounded-xl text-[10px] uppercase inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" /> Unlock
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400">Account Age Tier</label>
            <select
              value={ageGroup}
              onChange={(e) => handleAgePresetChange(e.target.value as AgeGroup)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white mt-1 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="under_13">Under 13 (COPPA Safe Mode • G Only)</option>
              <option value="teen_13_17">Teen Creator / Viewer (13–17 • PG-13 Max)</option>
              <option value="adult_18_plus">Adult Creator / Viewer (18+ • Unrestricted)</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase text-slate-400">Allowed Content Rating Ceiling</label>
            <select
              value={maxRating}
              onChange={(e) => setMaxRating(e.target.value as RatingLevel)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white mt-1 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="G">G — All Ages / Family Friendly Only</option>
              <option value="PG-13">PG-13 — Teen & Clean Hip-Hop / Sci-Fi</option>
              <option value="18+">18+ — All Drops Including Explicit</option>
            </select>
          </div>

          {ageGroup !== 'adult_18_plus' && (
            <div>
              <label className="text-[10px] font-black uppercase text-slate-400">
                Parent / Guardian Email {ageGroup === 'under_13' ? '(Required)' : '(Optional)'}
              </label>
              <input
                type="email"
                value={guardianEmail}
                onChange={(e) => setGuardianEmail(e.target.value)}
                placeholder="parent@example.com"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white mt-1 focus:outline-none focus:border-emerald-500"
              />
            </div>
          )}

          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>Lock Paid Tiers & Boosts ($15–$75/mo)</span>
              <input
                type="checkbox"
                checked={blockPurchases}
                onChange={(e) => setBlockPurchases(e.target.checked)}
                className="accent-emerald-500 w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>Require Parent Approval Before Publishing Drops</span>
              <input
                type="checkbox"
                checked={blockUploads}
                onChange={(e) => setBlockUploads(e.target.checked)}
                className="accent-emerald-500 w-4 h-4 cursor-pointer"
              />
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10px] font-black uppercase text-slate-400">
                {storedPinHash ? 'Change 4-Digit Parent PIN (Optional)' : 'Set 4-Digit Parent PIN'}
              </label>
              {storedPinHash && (
                <button
                  type="button"
                  onClick={handleDisablePin}
                  disabled={saving}
                  className="text-[10px] font-black uppercase text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Unlock className="w-3 h-3" /> Disable PIN Lock
                </button>
              )}
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
              placeholder="e.g. 2468"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs font-mono text-white mt-1 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-black py-3 rounded-xl text-xs uppercase inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Saving Controls...' : 'Save Parental Controls'}
          </button>
        </div>
      )}
    </div>
  );
}

function DashboardDropCard({
  film,
  fallbackCreatorName,
  onTierBoost,
  onEditFilm,
  onDeleteFilm,
  blockAction,
}: {
  film: FilmRecord;
  fallbackCreatorName: string;
  onTierBoost: (filmId: string | number, tier: PaidTier) => void;
  onEditFilm: (film: FilmRecord) => void;
  onDeleteFilm: (filmId: string | number) => void;
  blockAction: (e: React.SyntheticEvent) => void;
}) {
  const playerBoxRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLAudioElement | HTMLVideoElement | null>(null);
  const [isActivePlayer, setIsActivePlayer] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [streamError, setStreamError] = useState(false);
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');

  const isImageUrl = Boolean(film.video_url?.match(/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i));
  const hasMedia = Boolean(film.video_url && !isImageUrl);
  const isAudioFile = Boolean(film.video_url?.match(/\.(mp3|wav|m4a|aac|ogg)(\?.*)?$/i));
  const streamSrc = hasMedia ? `/api/stream/${encodeURIComponent(String(film.id))}` : '';

  const creatorLabel = film.artist_name || film.creator_name || fallbackCreatorName || 'Apex Creator';
  const creatorHref = film.user_id
    ? `/creator?id=${encodeURIComponent(film.user_id)}`
    : `/creator?name=${encodeURIComponent(creatorLabel)}`;

  useEffect(() => {
    const el = mediaRef.current;
    if (!isActivePlayer || !el || !streamSrc) return;

    setStreamError(false);
    void el
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, [isActivePlayer, streamSrc]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const box = playerBoxRef.current;
      const mediaEl = mediaRef.current;
      const activeFsEl = document.fullscreenElement;
      setIsFullscreen(Boolean(activeFsEl && (activeFsEl === box || activeFsEl === mediaEl)));
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const handleOpenStream = () => {
    if (!hasMedia) return;
    setStreamError(false);
    if (!isActivePlayer) {
      setIsActivePlayer(true);
      return;
    }
    const el = mediaRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => setStreamError(true));
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const togglePlay = () => {
    const el = mediaRef.current;
    if (!el || streamError) return;
    if (el.paused) {
      void el.play().catch(() => setStreamError(true));
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const el = mediaRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    const el = mediaRef.current;
    if (el) {
      el.currentTime = nextTime;
    }
    setCurrentTime(nextTime);
  };

  const toggleFullscreen = async () => {
    const box = playerBoxRef.current;
    const videoEl = mediaRef.current instanceof HTMLVideoElement ? mediaRef.current : null;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
        return;
      }

      if (box && typeof box.requestFullscreen === 'function') {
        await box.requestFullscreen();
        setIsFullscreen(true);
        return;
      }

      if (videoEl && typeof videoEl.requestFullscreen === 'function') {
        await videoEl.requestFullscreen();
        setIsFullscreen(true);
        return;
      }

      setIsFullscreen((prev) => !prev);
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  return (
    <div
      onContextMenu={blockAction}
      onDragStart={blockAction}
      className="w-full sm:w-[440px] shrink-0 snap-start bg-slate-950 border border-slate-800 hover:border-amber-500/40 rounded-2xl overflow-hidden shadow-xl transition-all select-none flex flex-col justify-between"
    >
      <div
        ref={playerBoxRef}
        className={
          isFullscreen
            ? 'w-screen h-screen bg-slate-950 flex flex-col justify-between p-4 sm:p-6 select-none'
            : 'aspect-video w-full bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/60 relative flex flex-col justify-between overflow-hidden border-b border-slate-800/80'
        }
      >
        <div className="w-full flex items-center justify-between gap-2 p-3 z-20">
          <span className="bg-slate-950/90 backdrop-blur-sm border border-amber-500/30 px-2.5 py-1 rounded text-[9px] font-mono text-amber-400 uppercase pointer-events-none">
            {hasMedia ? (isAudioFile ? 'STREAM • AUDIO' : 'STREAM • VIDEO') : 'ARTWORK SHOWCASE'}
          </span>

          <div className="flex items-center gap-1.5">
            {(film.is_featured || (film.tier && film.tier !== 'free')) && (
              <span className="bg-amber-500 text-slate-950 text-[9px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider shadow-md pointer-events-none">
                {film.tier === 'boost' ? 'Boosted ($15)' : film.tier || 'Boosted Active'}
              </span>
            )}
            {film.artwork_url && !isActivePlayer && (
              <button
                type="button"
                onClick={() => setFitMode((prev) => (prev === 'cover' ? 'contain' : 'cover'))}
                className="bg-slate-950/85 hover:bg-slate-900 text-slate-200 border border-slate-700 px-2 py-1 rounded-lg text-[9px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                title={fitMode === 'contain' ? 'Fill Frame' : 'Show Full Poster'}
              >
                {fitMode === 'contain' ? (
                  <Maximize2 className="w-3 h-3" />
                ) : (
                  <Minimize2 className="w-3 h-3" />
                )}
                <span>{fitMode === 'contain' ? 'Fill' : 'Full'}</span>
              </button>
            )}
          </div>
        </div>

        {isActivePlayer && hasMedia && streamError ? (
          <div className="my-auto px-6 text-center space-y-2 z-10">
            <p className="text-xs font-bold text-rose-400">Stream unavailable or format not supported.</p>
            {film.artwork_url && (
              <img
                src={film.artwork_url}
                alt={film.title}
                draggable={false}
                className="max-h-36 mx-auto rounded-xl object-contain pointer-events-none"
              />
            )}
          </div>
        ) : isActivePlayer && hasMedia && isAudioFile ? (
          <>
            <audio
              ref={(node) => {
                mediaRef.current = node;
              }}
              src={streamSrc}
              preload="metadata"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
              onEnded={() => setIsPlaying(false)}
              onError={() => {
                setIsPlaying(false);
                setStreamError(true);
              }}
              className="hidden"
            />
            <div className="my-auto flex flex-col items-center justify-center gap-2.5 px-4 text-center z-10">
              {film.artwork_url && (
                <img
                  src={film.artwork_url}
                  alt={film.title}
                  draggable={false}
                  className="w-24 h-24 rounded-2xl object-cover border border-amber-500/40 shadow-lg pointer-events-none"
                />
              )}
              <div className="flex items-center gap-2 text-amber-400 font-mono text-[10px] uppercase">
                <Flame className={`w-4 h-4 ${isPlaying ? 'animate-bounce' : ''}`} />
                <span>{isPlaying ? 'Streaming Active' : 'Paused'}</span>
              </div>
            </div>
          </>
        ) : isActivePlayer && hasMedia ? (
          <video
            ref={(node) => {
              mediaRef.current = node;
            }}
            src={streamSrc}
            poster={film.artwork_url}
            preload="metadata"
            playsInline
            disablePictureInPicture
            disableRemotePlayback
            onClick={togglePlay}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            onEnded={() => setIsPlaying(false)}
            onError={() => {
              setIsPlaying(false);
              setStreamError(true);
            }}
            className="w-full flex-1 min-h-0 object-contain cursor-pointer z-10"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            {film.artwork_url ? (
              <img
                src={film.artwork_url}
                alt={film.title}
                draggable={false}
                className={`w-full h-full pointer-events-none ${
                  fitMode === 'contain' ? 'object-contain bg-slate-950 p-1' : 'object-cover object-top'
                }`}
              />
            ) : (
              <div className="w-full h-full bg-slate-900 flex items-center justify-center text-slate-600">
                <ImageIcon className="w-10 h-10" />
              </div>
            )}

            {hasMedia && (
              <button
                type="button"
                onClick={handleOpenStream}
                className="absolute z-20 w-13 h-13 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-xl shadow-amber-500/30 transition-transform hover:scale-105 cursor-pointer"
                title="Play Drop Stream"
                aria-label={`Play ${film.title}`}
              >
                <Play className="w-5 h-5 fill-slate-950 ml-0.5" />
              </button>
            )}
          </div>
        )}

        {isActivePlayer && hasMedia && !streamError && (
          <div className="w-full bg-slate-950/95 border-t border-slate-800 px-3 py-2 flex items-center gap-2 z-20">
            <button
              type="button"
              onClick={togglePlay}
              className="w-7 h-7 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-slate-950" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-slate-950 ml-0.5" />
              )}
            </button>

            <span className="text-[10px] font-mono text-slate-300 shrink-0">{formatTime(currentTime)}</span>

            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.1}
              value={Math.min(currentTime, duration || 0)}
              onChange={handleSeek}
              className="flex-1 accent-amber-500 cursor-pointer h-1.5"
              aria-label="Seek drop stream"
            />

            <span className="text-[10px] font-mono text-slate-400 shrink-0">{formatTime(duration)}</span>

            <button
              type="button"
              onClick={toggleMute}
              className="p-1 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer shrink-0"
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="p-1 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer shrink-0"
              title={isFullscreen ? 'Exit Fullscreen' : 'View Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'View Fullscreen'}
            >
              {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}
      </div>

      <div className="p-4 space-y-3.5 flex-1 flex flex-col justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono font-black text-amber-400 uppercase truncate">{film.genre}</span>
            {hasMedia && (
              <button
                type="button"
                onClick={handleOpenStream}
                className="text-[10px] font-bold text-cyan-400 hover:text-cyan-300 uppercase cursor-pointer shrink-0"
              >
                {isActivePlayer ? (isPlaying ? 'Playing Stream' : 'Resume Stream') : 'Play Stream'}
              </button>
            )}
          </div>
          <h3 className="text-base font-black text-white truncate">{film.title}</h3>
          <p className="text-[11px] text-slate-400 truncate">
            Creator:{' '}
            <Link href={creatorHref} className="text-amber-400 hover:text-amber-300 hover:underline font-bold">
              {creatorLabel}
            </Link>
          </p>
          {film.description && (
            <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">{film.description}</p>
          )}
          <p className="text-[11px] text-slate-400 font-mono pt-0.5">
            Upvotes: <span className="text-amber-400 font-bold">{film.upvotes || 0}</span>
          </p>
        </div>

        <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => onTierBoost(film.id, 'boost')}
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black px-2.5 py-1.5 rounded-xl text-[10px] uppercase cursor-pointer transition-colors"
            >
              Boost ($15)
            </button>
            <button
              type="button"
              onClick={() => onTierBoost(film.id, 'featured')}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-2.5 py-1.5 rounded-xl text-[10px] uppercase cursor-pointer transition-colors"
            >
              Featured ($25)
            </button>
            <button
              type="button"
              onClick={() => onTierBoost(film.id, 'pro')}
              className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black px-2.5 py-1.5 rounded-xl text-[10px] uppercase cursor-pointer transition-colors"
            >
              Pro Pass ($75/mo)
            </button>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onEditFilm(film)}
              className="bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-500/50 text-amber-400 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase inline-flex items-center gap-1 transition-all cursor-pointer"
              title="Edit Drop"
            >
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
            <button
              type="button"
              onClick={() => onDeleteFilm(film.id)}
              className="bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500 text-rose-400 hover:text-slate-950 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase inline-flex items-center gap-1 transition-all cursor-pointer"
              title="Delete Drop"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function useCreatorTelemetry(films: FilmRecord[]) {
  const [metrics, setMetrics] = useState({
    totalImpressions: 0,
    upvoteVelocity: 0,
    impressionGrowth: '+18.4%',
    boostRoiStatus: 'Standard' as 'Standard' | 'Optimized',
    activeBoostsCount: 0,
  });

  useEffect(() => {
    if (!films || films.length === 0) {
      setMetrics({
        totalImpressions: 120,
        upvoteVelocity: 0,
        impressionGrowth: '+0.0%',
        boostRoiStatus: 'Standard',
        activeBoostsCount: 0,
      });
      return;
    }

    const totalUpvotes = films.reduce((acc, f) => acc + (Number(f.upvotes) || 0), 0);
    const activeBoosts = films.filter((f) => f.is_featured || (f.tier && f.tier !== 'free')).length;

    const estimatedImpressions = totalUpvotes * 45 + 120;
    const velocity = Number((totalUpvotes / films.length).toFixed(1));

    setMetrics({
      totalImpressions: estimatedImpressions,
      upvoteVelocity: velocity,
      impressionGrowth: activeBoosts > 0 ? '+24.8%' : '+18.4%',
      boostRoiStatus: activeBoosts > 0 ? 'Optimized' : 'Standard',
      activeBoostsCount: activeBoosts,
    });
  }, [films]);

  return metrics;
}

function DashboardContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const dropsScrollRef = useRef<HTMLDivElement | null>(null);

  const [films, setFilms] = useState<FilmRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setBoostingFilmId] = useState<string | null>(null);
  const [editingFilm, setEditingFilm] = useState<FilmRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [membership, setMembership] = useState<'free' | 'pro' | null>(null);
  const [activeTier, setActiveTier] = useState<'featured' | 'pro'>('featured');

  const [isOnWaitlist, setIsOnWaitlist] = useState(false);
  const [loadingWaitlist, setLoadingWaitlist] = useState(false);

  const [promptTool, setPromptTool] = useState('Runway Gen-3');
  const [promptSubject, setPromptSubject] = useState('');
  const [promptStyle] = useState('Cinematic 8k, gritty neon lighting');
  const [generatedPromptResult, setGeneratedPromptResult] = useState('');

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [isBadgeModalOpen, setIsBadgeModalOpen] = useState(false);

  const [artistMoniker, setArtistMoniker] = useState('');
  const [artistRegion, setArtistRegion] = useState('');
  const [artistBio, setArtistBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [creatorLinks, setCreatorLinks] = useState<{label:string;url:string}[]>([]);
  const [identityBusy, setIdentityBusy] = useState(false);
  const [identityReady, setIdentityReady] = useState(false);
  const identityDirty = useRef(false);
  const identityBaseline = useRef<Record<string,unknown>>({});
  const identitySaving = useRef(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState(false);

  const [parentalAgeGroup, setParentalAgeGroup] = useState<AgeGroup>('adult_18_plus');
  const [parentalMaxRating, setParentalMaxRating] = useState<RatingLevel>('18+');
  const [parentalGuardianEmail, setParentalGuardianEmail] = useState('');
  const [parentalPinHash, setParentalPinHash] = useState<string | null>(null);
  const [parentalBlockPurchases, setParentalBlockPurchases] = useState(false);
  const [parentalBlockUploads, setParentalBlockUploads] = useState(false);

  const telemetry = useCreatorTelemetry(films);
  const isAdmin = Boolean(user?.email && ADMIN_EMAILS.has(user.email.toLowerCase()));

  const scrollDrops = (direction: 'left' | 'right') => {
    const el = dropsScrollRef.current;
    if (!el) return;
    const offset = direction === 'left' ? -460 : 460;
    el.scrollBy({ left: offset, behavior: 'smooth' });
  };

  useEffect(() => {
    const boostStatus = searchParams.get('boost') || searchParams.get('checkout');
    if (boostStatus === 'cancelled') setErrorMsg('Stripe checkout was cancelled.');
    if (boostStatus !== 'success') return;
    const filmId=searchParams.get('filmId');
    if(!filmId) return;
    let stopped=false;
    let timer:ReturnType<typeof setTimeout>;
    const verify=async (remaining:number)=>{
      const {data:{user}}=await supabase.auth.getUser();
      if(stopped || !user) return;
      const {data}=await supabase.from('films').select('tier,payment_status').eq('user_id',user.id).eq('id',filmId).maybeSingle();
      if(stopped) return;
      if(data?.payment_status==='paid' && data.tier===searchParams.get('tier') && data.tier!=='free'){
        if(data.tier==='featured' || data.tier==='pro'){
          setActiveTier(data.tier);
          setIsBadgeModalOpen(true);
        }
        window.dispatchEvent(new Event('apex-film-added'));
        setSuccessMsg('Payment verified. Your '+data.tier+' benefit is active.');
      } else if(remaining>0) timer=setTimeout(()=>void verify(remaining-1),2000);
      else setSuccessMsg('Payment confirmation pending. Refresh to check your drop.');
    };
    void verify(5);
    return ()=>{stopped=true;clearTimeout(timer);};
  }, [searchParams]);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    setIdentityReady(false);
    identityDirty.current=false;
    identityBaseline.current={};
    const fetchUserData = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { data: profileData, error: profileReadError } = session?.user
        ? await supabase
            .from('profiles')
            .select(
              'moniker, region, bio, avatar_url, banner_url, links, subscription_tier, age_group, max_allowed_rating, guardian_email, parent_pin_hash, block_purchases, block_uploads'
            )
            .eq('id', session.user.id)
            .maybeSingle()
        : { data: null, error: null };

      if (active) {
        setIdentityReady(Boolean(session?.user && !profileReadError));
        setMembership(profileReadError || !session?.user ? null : profileData?.subscription_tier === 'pro' ? 'pro' : 'free');
      }
      if (profileData && active) {
        if (!identityDirty.current && !identitySaving.current) {
          setArtistMoniker(profileData.moniker || '');
          setArtistRegion(profileData.region || '');
          setArtistBio(profileData.bio || '');
          setAvatarUrl(profileData.avatar_url || '');
          setBannerUrl(profileData.banner_url || '');
          setCreatorLinks(Array.isArray(profileData.links) ? profileData.links : []);
          identityBaseline.current={moniker:profileData.moniker||'',region:profileData.region||'',bio:profileData.bio||'',avatar_url:profileData.avatar_url||null,banner_url:profileData.banner_url||null,links:Array.isArray(profileData.links)?profileData.links:[]};
        }
        setParentalAgeGroup((profileData.age_group as AgeGroup) || 'adult_18_plus');
        setParentalMaxRating((profileData.max_allowed_rating as RatingLevel) || '18+');
        setParentalGuardianEmail(profileData.guardian_email || '');
        setParentalPinHash(profileData.parent_pin_hash || null);
        setParentalBlockPurchases(Boolean(profileData.block_purchases));
        setParentalBlockUploads(Boolean(profileData.block_uploads));
      }

      const { data: filmsData } = session?.user
        ? await supabase
            .from('films')
            .select('*')
            .eq('user_id', session.user.id)
            .order('id', { ascending: false })
        : { data: [] };

      if (!active) return;
      if (filmsData) {
        setFilms(filmsData);
      }

      if (session?.user) {
        const { data: waitlistData, error: waitlistError } = await supabase
          .from('battle_waitlist')
          .select('*')
          .eq('user_id', session.user.id)
          .maybeSingle();

        if (!waitlistError && waitlistData) {
          setIsOnWaitlist(true);
        } else {
          setIsOnWaitlist(false);
        }
      }

      setLoading(false);
    };

    void fetchUserData();

    const handleFilmAdded = () => {
      void fetchUserData();
    };
    window.addEventListener('apex-film-added', handleFilmAdded);

    const handleWaitlistEvent = () => {
      void fetchUserData();
    };
    window.addEventListener('apex-waitlist-updated', handleWaitlistEvent);

    const handleParentalEvent = () => {
      void fetchUserData();
    };
    window.addEventListener('apex-parental-updated', handleParentalEvent);
    window.addEventListener('focus', handleFilmAdded);

    return () => {
      active = false;
      window.removeEventListener('apex-film-added', handleFilmAdded);
      window.removeEventListener('apex-waitlist-updated', handleWaitlistEvent);
      window.removeEventListener('apex-parental-updated', handleParentalEvent);
      window.removeEventListener('focus', handleFilmAdded);
    };
  }, [user]);

  const creatorId = user?.id;
  useEffect(() => {
    if (!supabaseConfigured || !creatorId) return;

    const channel = supabase
      .channel('public:films:dashboard')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'films' },
        (payload) => {
          if (payload.eventType === 'UPDATE' && payload.new.user_id === creatorId) {
            setFilms((prevFilms) =>
              prevFilms.map((film) =>
                String(film.id) === String(payload.new.id) ? { ...film, ...payload.new } : film
              )
            );
          } else if (payload.eventType === 'INSERT' && payload.new.user_id === creatorId) {
            setFilms((prevFilms) => {
              const film = payload.new as FilmRecord;
              return prevFilms.some((item) => item.id === film.id) ? prevFilms : [film, ...prevFilms];
            });
          } else if (payload.eventType === 'DELETE') {
            setFilms((prevFilms) =>
              prevFilms.filter((film) => String(film.id) !== String(payload.old.id))
            );
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [creatorId]);

  const handleExitWaitlist = async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) return;
      setLoadingWaitlist(true);

      const { error } = await supabase.from('battle_waitlist').delete().eq('user_id', session.user.id);

      if (error) throw error;

      setIsOnWaitlist(false);
      window.dispatchEvent(new Event('apex-waitlist-updated'));
      setSuccessMsg('Successfully removed from the battle waitlist.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to exit waitlist.');
    } finally {
      setLoadingWaitlist(false);
    }
  };

  async function handleTierBoost(filmId: string | number, tier: PaidTier) {
    setErrorMsg('');
    if (parentalBlockPurchases || parentalAgeGroup === 'under_13') {
      setErrorMsg('Paid tiers and boosts ($15–$75/mo) are locked by Parental & Teen Controls on this account.');
      return;
    }
    setBoostingFilmId(String(filmId));

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) {
        setIsAuthOpen(true);
        setBoostingFilmId(null);
        return;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (session.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }

      const res = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          userId: session.user.id,
          email: session.user.email,
          filmId: String(filmId),
          tier,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to initiate checkout.');

      if (data.url) window.location.href = data.url;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout error.');
      setBoostingFilmId(null);
    }
  }

  async function handleDeleteFilm(filmId: string | number) {
    if (!confirm('Are you sure you want to delete this drop? It will be removed from the main explore feed.')) return;

    try {
      const { data, error } = await supabase.from('films').delete().eq('id', filmId).select('id').maybeSingle();

      if (error) throw error;
      if (!data) throw new Error('This drop could not be deleted from your dashboard.');

      setFilms((prev) => prev.filter((f) => f.id !== filmId));
      window.dispatchEvent(new Event('apex-film-added'));
      router.refresh();
      setSuccessMsg('Drop deleted successfully.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete drop.');
    }
  }

  async function uploadCreatorImage(file: File, kind: 'avatar' | 'banner') {
    if (!identityReady || identityBusy || identitySaving.current || parentalAgeGroup === 'under_13') return;
    identitySaving.current=true;
    setIdentityBusy(true); setErrorMsg('');
    try {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5242880) throw new Error('Choose a JPG, PNG or WebP file up to 5 MB.');
      const {data:{user: owner},error:authError}=await supabase.auth.getUser();
      if(authError||!owner) throw new Error('Sign in to upload profile images.');
      const path=owner.id+'/'+kind+'-'+crypto.randomUUID()+'.'+(file.type==='image/jpeg'?'jpg':file.type.split('/')[1]);
      const {error}=await supabase.storage.from('creator-images').upload(path,file,{contentType:file.type,upsert:false});
      if(error) throw error;
      const url=supabase.storage.from('creator-images').getPublicUrl(path).data.publicUrl;
      identityDirty.current=true; if(kind==='avatar') setAvatarUrl(url); else setBannerUrl(url);
    } catch(err:any) {setErrorMsg(err.message||'Image upload failed.');}
    finally {setIdentityBusy(false);identitySaving.current=false;}
  }

  async function handleSaveIdentity() {
    if (!identityReady || identityBusy || identitySaving.current) return;
    identitySaving.current=true;
    setProfileSavedMsg(false);
    setIdentityBusy(true);
    setErrorMsg('');

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) {
        setIsAuthOpen(true);
        return;
      }
      if (!artistMoniker.trim()) throw new Error('Enter your creator name.');
      if (creatorLinks.some(link => {
        try {const url=new URL(link.url);return !link.label.trim() || !['http:','https:'].includes(url.protocol) || !url.hostname || !!url.username || !!url.password;} catch {return true;}
      })) throw new Error('Every social link needs a label and a valid HTTP(S) URL.');

      const values={moniker:artistMoniker.trim(),avatar_url:avatarUrl||null,banner_url:bannerUrl||null,links:creatorLinks,region:parentalAgeGroup==='under_13'?'':artistRegion,bio:artistBio};
      const changed=Object.fromEntries(Object.entries(values).filter(([k,v])=>JSON.stringify(v)!==JSON.stringify(identityBaseline.current[k])));
      const { error } = await supabase.from('profiles').upsert({id:session.user.id,...changed,updated_at:new Date().toISOString()},{onConflict:'id'});

      if (error) throw error;

      identityBaseline.current=values; identityDirty.current=false;
      setProfileSavedMsg(true);
      setTimeout(() => setProfileSavedMsg(false), 3000);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save creator profile.');
    } finally {setIdentityBusy(false);identitySaving.current=false;}
  }

  const aiTools = [
    {
      category: 'Video Generation',
      icon: <Video className="w-5 h-5 text-amber-400" />,
      tools: [
        {
          name: 'Runway Gen-3 Alpha',
          desc: 'Cinematic hyper-realistic motion & text-to-video.',
          url: 'https://runwayml.com',
          promptTip: 'Cinematic 8k shot, gritty cyberpunk lighting, smooth dolly zoom',
        },
        {
          name: 'OpenAI Sora',
          desc: 'Complex scene generation with consistent physics.',
          url: 'https://openai.com/sora',
          promptTip: 'Drone shot flying through neon-lit futuristic southern streets',
        },
      ],
    },
    {
      category: 'Audio & Vocals',
      icon: <Music className="w-5 h-5 text-cyan-400" />,
      tools: [
        {
          name: 'ElevenLabs',
          desc: 'Ultra-realistic AI voice cloning & sound fx.',
          url: 'https://elevenlabs.io',
          promptTip: 'Deep resonant cinematic narrator voice, gritty undertones',
        },
        {
          name: 'Suno AI',
          desc: 'Full-track musical generation with custom lyrics.',
          url: 'https://suno.com',
          promptTip: 'Southern trap beat with heavy 808s and futuristic synth leads',
        },
      ],
    },
    {
      category: 'Visuals & Avatars',
      icon: <ImageIcon className="w-5 h-5 text-purple-400" />,
      tools: [
        {
          name: 'Midjourney v6',
          desc: 'Stunning concept art, textures, and keyframes.',
          url: 'https://midjourney.com',
          promptTip: 'Cyberpunk virtual artist portrait, dramatic rim lighting --ar 16:9',
        },
        {
          name: 'HeyGen / D-ID',
          desc: 'Talking avatar generation for virtual artists.',
          url: 'https://heygen.com',
          promptTip: 'Direct-to-camera performance sync with expressive lip movement',
        },
      ],
    },
  ];

  const handleGeneratePrompt = (e: React.FormEvent) => {
    e.preventDefault();
    const crafted = `[Tool: ${promptTool}] Subject: ${promptSubject}. Style: ${promptStyle}. High fidelity rendering, dynamic framing, 4k production quality.`;
    setGeneratedPromptResult(crafted);
  };

  const copyPrompt = (prompt: string, name: string) => {
    navigator.clipboard.writeText(prompt);
    setCopiedKey(name);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const blockAction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const totalUpvotes = films.reduce((acc, f) => acc + (Number(f.upvotes) || 0), 0);
  const activeCreatorName = artistMoniker || user?.email?.split('@')[0] || 'Apex Creator';
  const activeCreatorHref = user?.id
    ? `/creator?id=${encodeURIComponent(user.id)}`
    : `/creator?name=${encodeURIComponent(activeCreatorName)}`;

  if (!loading && !user) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
        <Navbar onOpenSubmit={() => setIsSubmitOpen(true)} onOpenAuth={() => setIsAuthOpen(true)} />
        <main className="max-w-2xl mx-auto px-4 pt-28 pb-24 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black uppercase tracking-tight text-white">Creator Dashboard Locked</h1>
            <p className="text-xs sm:text-sm text-slate-400">
              You must be signed in to manage your drops, view telemetry analytics, and access creator tools.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAuthOpen(true)}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black px-6 py-3 rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 inline-flex items-center gap-2 cursor-pointer transition-all"
          >
            <LogIn className="w-4 h-4" /> Sign In / Register to Access
          </button>
        </main>
        <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <Navbar onOpenSubmit={() => setIsSubmitOpen(true)} onOpenAuth={() => setIsAuthOpen(true)} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-14 space-y-8">
        <div className="space-y-3">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-bold text-amber-400 hover:text-amber-300">
            <ArrowLeft className="w-4 h-4" /> Back to Explore
          </Link>
          <div className="flex justify-between items-center flex-wrap gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-3xl font-black uppercase tracking-tight text-white sm:text-4xl">Creator Dashboard</h1>
              <span
                className={`text-[10px] font-black px-3 py-1 rounded-full uppercase border inline-flex items-center gap-1.5 ${
                  membership === 'pro'
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/40'
                    : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                }`}
              >
                <Crown className="w-3 h-3" />
                {membership === 'pro' ? 'Pro Pass ($75/mo) Active' : membership === 'free' ? 'Free' : 'Membership unavailable'}
              </span>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <Link
                href={activeCreatorHref}
                className="bg-slate-900 hover:bg-slate-800 text-amber-400 border border-amber-500/30 font-black px-4 py-2.5 rounded-xl text-xs uppercase tracking-wider transition-all"
              >
                View Creator Profile
              </Link>
              <button
                type="button"
                onClick={() => {
                  if (parentalBlockUploads) {
                    setErrorMsg('Drop publishing is locked by Parental & Teen Controls on this account.');
                    return;
                  }
                  setIsSubmitOpen(true);
                }}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Upload New Drop
              </button>
            </div>
          </div>
        </div>

        {successMsg && (
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4 text-xs text-emerald-200">
            {successMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-5 py-4 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-2 shadow-xl">
            <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">Total Portfolio Drops</span>
            <div className="text-2xl font-black text-white">{films.length}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-2 shadow-xl">
            <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">Total Community Upvotes</span>
            <div className="text-2xl font-black text-amber-400">{totalUpvotes.toLocaleString()}</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-2 shadow-xl">
            <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">Featured or Upgraded Drops</span>
            <div className="text-2xl font-black text-cyan-400">{telemetry.activeBoostsCount}</div>
          </div>
        </div>

        <LiveStation />

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <h2 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-amber-400" /> Performance Analytics & Reach
            </h2>
            <span className="text-[10px] font-bold px-3 py-1 bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 rounded-full uppercase">
              Live Telemetry
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-1.5">
              <span className="text-[10px] font-mono uppercase text-slate-400">Estimated Impressions</span>
              <div className="text-2xl font-black text-white">{telemetry.totalImpressions.toLocaleString()}</div>
              <p className="text-[11px] text-emerald-400 font-bold">{telemetry.impressionGrowth} from last week</p>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-1.5">
              <span className="text-[10px] font-mono uppercase text-slate-400">Upvote Velocity</span>
              <div className="text-2xl font-black text-amber-400">
                {telemetry.upvoteVelocity} <span className="text-xs text-slate-400 font-semibold">avg/drop</span>
              </div>
              <p className="text-[11px] text-slate-400">Community engagement ratio</p>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-1.5">
              <span className="text-[10px] font-mono uppercase text-slate-400">Boost ROI Status</span>
              <div className="text-2xl font-black text-cyan-400">{telemetry.boostRoiStatus}</div>
              <p className="text-[11px] text-slate-400">{telemetry.activeBoostsCount} active spotlight boosts</p>
            </div>
          </div>
        </div>

        {isAdmin && <OutboundAdAnalyticsCard />}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-base font-black text-white uppercase tracking-wider">Your Uploaded Films & Tiers</h2>
                <p className="text-[11px] text-slate-400 mt-0.5">Use the arrows to scroll through your drops side by side.</p>
              </div>

              {films.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => scrollDrops('left')}
                    className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer"
                    aria-label="Scroll drops left"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollDrops('right')}
                    className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer"
                    aria-label="Scroll drops right"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {films.length === 0 ? (
              <div className="py-16 text-center space-y-3 bg-slate-950/50 border border-slate-800 rounded-2xl p-6">
                <p className="text-xs text-slate-400">No drops uploaded yet.</p>
                <button
                  type="button"
                  onClick={() => setIsSubmitOpen(true)}
                  className="bg-amber-500 text-slate-950 font-black px-4 py-2 rounded-xl text-xs uppercase"
                >
                  Upload First Drop
                </button>
              </div>
            ) : (
              <div
                ref={dropsScrollRef}
                className="flex items-stretch gap-5 overflow-x-auto pb-3 snap-x snap-mandatory scrollbar-thin scrollbar-thumb-slate-700"
              >
                {films.map((film) => (
                  <DashboardDropCard
                    key={film.id}
                    film={film}
                    fallbackCreatorName={activeCreatorName}
                    onTierBoost={handleTierBoost}
                    onEditFilm={(target) => setEditingFilm(target)}
                    onDeleteFilm={handleDeleteFilm}
                    blockAction={blockAction}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div id="creator-profile" className="scroll-mt-32 bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-white uppercase flex items-center gap-2">
                  <User className="w-4 h-4 text-amber-400" /> Creator Profile
                </h2>
                <Link
                  href={activeCreatorHref}
                  className="text-[10px] font-black uppercase text-amber-400 hover:text-amber-300 hover:underline"
                >
                  Open Profile →
                </Link>
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="text-xs font-black text-white flex items-center gap-2 flex-wrap">
                    <Link href={activeCreatorHref} className="text-amber-400 hover:underline">
                      {artistMoniker || 'Anonymous Creator'}
                    </Link>
                    <span className="text-slate-600">-</span>
                    <span className="text-slate-400 font-normal">
                      {parentalAgeGroup === 'under_13' ? 'Hidden (Youth Safe Mode)' : artistRegion || 'Global Realm'}
                    </span>
                  </div>
                  <span className="text-[9px] font-bold px-2.5 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded-full uppercase shrink-0">
                    Active ID
                  </span>
                </div>
                {artistBio && (
                  <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">{artistBio}</p>
                )}
              </div>

              <div className="space-y-3">
                <div className="relative rounded-xl overflow-hidden h-28 bg-slate-950 border border-slate-800">
                  {bannerUrl && <img src={bannerUrl} alt="Creator banner" className="w-full h-full object-cover"/>}
                </div>
                <div className="w-20 h-20 rounded-full bg-slate-800 border-2 border-amber-500 overflow-hidden flex items-center justify-center">
                  {avatarUrl ? <img src={avatarUrl} alt="Creator avatar" className="w-full h-full object-cover"/> : <User className="w-9 h-9 text-amber-400"/>}
                </div>
                {(['avatar','banner'] as const).map(kind=><div key={kind} className="space-y-1">
                  <label className="text-xs text-slate-300 font-bold block">{kind==='avatar'?'Profile picture':'Banner image'}</label>
                  <input type="file" accept="image/jpeg,image/png,image/webp" aria-label={kind==='avatar'?'Upload profile picture':'Upload banner image'} disabled={!identityReady||identityBusy||parentalAgeGroup==='under_13'} onChange={e=>{const file=e.target.files?.[0];if(file)void uploadCreatorImage(file,kind);e.target.value='';}} className="w-full text-xs text-slate-300 file:bg-slate-800 file:text-amber-400 file:rounded file:px-2 file:py-2"/>
                  <button type="button" disabled={!identityReady||identityBusy} className="text-xs text-amber-400" onClick={()=>{identityDirty.current=true;kind==='avatar'?setAvatarUrl(''):setBannerUrl('');}}>Remove {kind==='avatar'?'picture':'banner'}</button>
                </div>)}
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400">Virtual Artist Moniker</label>
                  <input
                    type="text"
                    value={artistMoniker}
                    onChange={(e) => {identityDirty.current=true;setArtistMoniker(e.target.value);}}
                    placeholder="e.g. King Ducko"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white mt-1 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400">Home Region</label>
                  <input
                    type="text"
                    value={artistRegion}
                    disabled={parentalAgeGroup === 'under_13'}
                    onChange={(e) => {identityDirty.current=true;setArtistRegion(e.target.value);}}
                    placeholder="e.g. Jackson, MS"
                    className="w-full bg-slate-950 border border-slate-800 disabled:opacity-50 rounded-xl px-4 py-2.5 text-xs text-white mt-1 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400">Creator Bio</label>
                  <textarea
                    rows={3}
                    value={artistBio}
                    onChange={(e) => {identityDirty.current=true;setArtistBio(e.target.value);}}
                    placeholder="Tell viewers about your sound, AI workflow, or upcoming drops..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white mt-1 focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-300">Social links</label>
                  {creatorLinks.map((link,i)=><div key={i} className="grid gap-2 bg-slate-950 p-2 rounded-xl">
                    <input aria-label="Social link label" className="bg-slate-900 rounded p-2 text-xs" value={link.label} onChange={e=>{identityDirty.current=true;setCreatorLinks(prev=>prev.map((x,j)=>i===j?{...x,label:e.target.value}:x));}}/>
                    <input aria-label="Social link URL" type="url" className="bg-slate-900 rounded p-2 text-xs" value={link.url} onChange={e=>{identityDirty.current=true;setCreatorLinks(prev=>prev.map((x,j)=>i===j?{...x,url:e.target.value}:x));}}/>
                    <button type="button" className="text-xs text-amber-400" onClick={()=>{identityDirty.current=true;setCreatorLinks(prev=>prev.filter((_,j)=>i!==j));}}>Remove link</button>
                  </div>)}
                  <button type="button" disabled={creatorLinks.length>=12||parentalAgeGroup==='under_13'} className="text-xs text-amber-400" onClick={()=>{identityDirty.current=true;setCreatorLinks(prev=>[...prev,{label:'',url:''}]);}}>+ Add social link</button>
                </div>
                {!identityReady && <p className="text-xs text-slate-400">Profile unavailable. Refresh the page before saving.</p>}
                <button
                  type="button"
                  disabled={!identityReady||identityBusy}
                  onClick={handleSaveIdentity}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold py-3 rounded-xl text-xs uppercase cursor-pointer transition-all"
                >
                  Save Identity
                </button>
                {profileSavedMsg && (
                  <p className="text-[11px] text-emerald-400 text-center font-bold">Profile updated in Supabase!</p>
                )}
              </div>
            </div>

            {user?.id && (
              <ParentalControlsCard
                userId={user.id}
                initialAgeGroup={parentalAgeGroup}
                initialMaxRating={parentalMaxRating}
                initialGuardianEmail={parentalGuardianEmail}
                initialPinHash={parentalPinHash}
                initialBlockPurchases={parentalBlockPurchases}
                initialBlockUploads={parentalBlockUploads}
                onSaved={(msg) => setSuccessMsg(msg)}
              />
            )}

            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Vote className="w-4 h-4 text-cyan-400" /> Ballot & Arena Tracker
                </h2>
                {isOnWaitlist && (
                  <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase">
                    Waitlist Active
                  </span>
                )}
              </div>

              <div className="space-y-3 bg-slate-950 border border-slate-800 rounded-2xl p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Current Voting Bracket:</span>
                  <span className="text-amber-400 font-bold">Active (Round 3)</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Leaderboard Standing:</span>
                  <span className="text-white font-bold">{films.length > 0 ? 'Top 15%' : 'Unranked'}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Next Battle Window:</span>
                  <span className="text-cyan-400 font-bold">Jan 1, 2027</span>
                </div>
              </div>

              {isOnWaitlist ? (
                <div className="pt-1 flex items-center justify-between bg-slate-950/80 border border-amber-500/20 rounded-2xl p-3.5">
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold text-white uppercase">Queued for Battle</p>
                    <p className="text-[9px] text-slate-400">You can exit anytime before matchmaking starts.</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExitWaitlist}
                    disabled={loadingWaitlist}
                    className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-black px-3 py-2 rounded-xl text-[10px] uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1"
                  >
                    <LogOut className="w-3 h-3" /> {loadingWaitlist ? 'Exiting...' : 'Exit Waitlist'}
                  </button>
                </div>
              ) : (
                <div className="pt-1 flex items-center justify-between bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5">
                  <span className="text-[11px] text-slate-400">Not currently in match queue.</span>
                  <Link href="/battles" className="text-amber-400 hover:text-amber-300 font-black text-[11px] uppercase">
                    Join Waitlist →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 relative overflow-hidden">
          {membership === 'free' && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-md z-20 flex flex-col items-center justify-center text-center p-6 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-lg shadow-cyan-500/20">
                <Lock className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="text-base font-black uppercase text-white tracking-wide">Pro Pass Exclusive Studio Suite</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Upgrade your creator subscription to the $75/mo Pro Pass to unlock unlimited high-fidelity AI prompt generation, priority battle weighting, and advanced creator tools.
                </p>
              </div>
              {films.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleTierBoost(films[0].id, 'pro')}
                  className="bg-gradient-to-r from-cyan-500 to-indigo-500 hover:from-cyan-400 hover:to-indigo-400 text-slate-950 font-black px-6 py-3 rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20 cursor-pointer transition-all"
                >
                  Unlock Pro Pass ($75/mo)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsSubmitOpen(true)}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-6 py-3 rounded-xl text-xs uppercase tracking-wider cursor-pointer"
                >
                  Upload a Drop to Unlock Pro Pass
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-cyan-400" /> AI Studio Prompt Generator
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Craft, test, and optimize prompts for your virtual artist drops before publishing.</p>
            </div>
            <span className="text-[10px] font-bold px-3 py-1 bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 rounded-full uppercase">
              Pro Suite
            </span>
          </div>

          <form onSubmit={handleGeneratePrompt} className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-950 border border-slate-800 rounded-2xl p-6">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-400">Target Tool</label>
              <select
                value={promptTool}
                onChange={(e) => setPromptTool(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="Runway Gen-3">Runway Gen-3 Alpha</option>
                <option value="OpenAI Sora">OpenAI Sora</option>
                <option value="ElevenLabs">ElevenLabs Voice</option>
                <option value="Suno AI">Suno AI Music</option>
                <option value="Midjourney v6">Midjourney v6</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-400">Subject / Concept</label>
              <input
                type="text"
                value={promptSubject}
                onChange={(e) => setPromptSubject(e.target.value)}
                placeholder="e.g. Futuristic southern rapper in neon alley"
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-cyan-500"
                required
              />
            </div>

            <div className="space-y-1 flex flex-col justify-end">
              <button
                type="submit"
                className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black py-3 rounded-xl text-xs uppercase tracking-wider cursor-pointer transition-all"
              >
                Generate Prompt
              </button>
            </div>
          </form>

          {generatedPromptResult && (
            <div className="bg-slate-950 border border-cyan-500/40 rounded-2xl p-4 flex items-center justify-between gap-4">
              <div className="font-mono text-xs text-cyan-300 break-all">{generatedPromptResult}</div>
              <button
                type="button"
                onClick={() => copyPrompt(generatedPromptResult, 'custom-generator')}
                className="bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 px-4 py-2 rounded-xl text-xs font-bold uppercase flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedKey === 'custom-generator' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />} Copy
              </button>
            </div>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black uppercase tracking-tight flex items-center gap-2">
                <Wand2 className="w-5 h-5 text-amber-400" /> Top AI Tools for Creators
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Industry-standard generation suites to power your next Project-Apex drop.</p>
            </div>
            <span className="text-[10px] font-bold px-3 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded-full uppercase">
              Curated Stack
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {aiTools.map((category, idx) => (
              <div key={idx} className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                    {category.icon}
                    <h3 className="text-xs font-black uppercase tracking-wider text-white">{category.category}</h3>
                  </div>

                  <div className="space-y-3">
                    {category.tools.map((tool, tIdx) => (
                      <div key={tIdx} className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3.5 space-y-2 hover:border-slate-700 transition-all">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">{tool.name}</span>
                          <a
                            href={tool.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-amber-400 transition-colors p-1"
                            title="Open Tool"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-tight">{tool.desc}</p>

                        <div className="pt-2 flex items-center justify-between bg-slate-950 rounded-lg px-2.5 py-1.5 border border-slate-800/50">
                          <span className="text-[10px] font-mono text-amber-400/90 truncate max-w-[180px]" title={tool.promptTip}>
                            &ldquo;{tool.promptTip}&rdquo;
                          </span>
                          <button
                            type="button"
                            onClick={() => copyPrompt(tool.promptTip, tool.name)}
                            className="text-slate-400 hover:text-white transition-colors flex items-center gap-1 text-[10px] uppercase font-bold cursor-pointer"
                          >
                            {copiedKey === tool.name ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      <EditDropModal
        film={editingFilm}
        onClose={() => setEditingFilm(null)}
        onSaved={(updated) => {
          setFilms((prev) =>
            prev.map((item) => (String(item.id) === String(updated.id) ? { ...item, ...updated } : item))
          );
          setSuccessMsg(`Updated "${updated.title}".`);
        }}
      />
      <SubmitFilmModal isOpen={isSubmitOpen} onClose={() => setIsSubmitOpen(false)} />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      <BadgePopupModal isOpen={isBadgeModalOpen} tier={activeTier} onClose={() => setIsBadgeModalOpen(false)} />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center font-mono text-xs">
          Loading Dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}