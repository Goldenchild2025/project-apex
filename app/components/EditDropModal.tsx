'use client';

import { EXTRA_GENRES } from '@/lib/genres';

import React, { useEffect, useState } from 'react';
import { X, Save, Loader2, Upload } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabaseClient';

export interface EditableFilm {
  id: string | number;
  user_id?: string;
  title: string;
  genre?: string;
  description?: string;
  creator_name?: string;
  artist_name?: string;
  artwork_url?: string;
  video_url?: string;
}

const GENRE_OPTIONS = [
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

interface EditDropModalProps {
  film: EditableFilm | null;
  onClose: () => void;
  onSaved: (updated: EditableFilm) => void;
}

export default function EditDropModal({ film, onClose, onSaved }: EditDropModalProps) {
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
    setCreatorName(film.creator_name || film.artist_name || 'King Ducko');
    setDescription(film.description || '');
    setArtworkUrl(film.artwork_url || '');
    setVideoUrl(film.video_url || '');
    setArtworkFile(null);
    setMediaFile(null);
    setStatusLabel('Save Changes');
    setErrorMsg(null);
  }, [film]);

  if (!film) return null;

  const uploadToApexMedia = async (file: File, folder: 'artwork' | 'media'): Promise<string> => {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
    const safeBase = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9-_]/g, '_')
      .slice(0, 40);
    const filePath = `${folder}/${Date.now()}-${safeBase}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('apex-med')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(uploadError.message || `Failed to upload ${folder} file.`);
    }

    const { data: publicData } = supabase.storage.from('apex-med').getPublicUrl(filePath);
    if (!publicData?.publicUrl) {
      throw new Error(`Could not resolve public URL for uploaded ${folder} file.`);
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
        finalArtworkUrl = await uploadToApexMedia(artworkFile, 'artwork');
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

      const updatedRecord: EditableFilm = {
        ...film,
        ...(data || payload),
        id: film.id,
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
                {GENRE_OPTIONS.map((g) => (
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