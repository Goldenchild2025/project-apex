'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Radio, Sparkles, Volume2, Music, SkipForward } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabaseClient';
import { useRadio } from '@/lib/RadioProvider';

type LiveTrack = {
  id: string | number;
  title: string;
  creator_name?: string;
  artist_name?: string;
  genre?: string;
  upvotes?: number;
  video_url?: string;
  artwork_url?: string;
};

export default function LiveStation() {
  const { currentTrack: radioTrack, isPlaying, isLoading, togglePlay, nextTrack, selectTrack } =
    useRadio();
  const [featuredTrack, setFeaturedTrack] = useState<LiveTrack | null>(null);
  const [loading, setLoading] = useState(true);
  const [listenerCount, setListenerCount] = useState(142);

  const fetchFeaturedLiveTrack = useCallback(async () => {
    if (!supabaseConfigured) {
      setFeaturedTrack(null);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('films')
      .select('*')
      .order('upvotes', { ascending: false })
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      setFeaturedTrack(data);
    } else {
      setFeaturedTrack(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchFeaturedLiveTrack();

    const handleCatalogChange = () => {
      void fetchFeaturedLiveTrack();
    };
    window.addEventListener('apex-film-added', handleCatalogChange);

    const channel = supabaseConfigured
      ? supabase
          .channel('public:films:live-station')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'films' },
            () => {
              void fetchFeaturedLiveTrack();
            }
          )
          .subscribe()
      : null;

    const interval = setInterval(() => {
      setListenerCount((prev) => Math.max(1, prev + Math.floor(Math.random() * 5) - 2));
    }, 6000);

    return () => {
      window.removeEventListener('apex-film-added', handleCatalogChange);
      if (channel) {
        void supabase.removeChannel(channel);
      }
      clearInterval(interval);
    };
  }, [fetchFeaturedLiveTrack]);

  const activeTitle = radioTrack?.title || featuredTrack?.title || 'Awaiting Next Drop';
  const activeGenre = radioTrack?.genre || featuredTrack?.genre || 'AI MEDIA';
  const hostLabel =
    radioTrack?.artist ||
    featuredTrack?.artist_name ||
    featuredTrack?.creator_name ||
    'Apex DJ Core';

  const hasPlayableSource = Boolean(
    radioTrack?.audioUrl ||
      (featuredTrack?.video_url &&
        !featuredTrack.video_url.match(/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i))
  );

  const handleStationToggle = () => {
    if (radioTrack) {
      togglePlay();
      return;
    }
    if (featuredTrack?.video_url) {
      selectTrack({
        id: String(featuredTrack.id),
        title: featuredTrack.title || 'Untitled Drop',
        artist: featuredTrack.artist_name || featuredTrack.creator_name || 'King Ducko',
        genre: featuredTrack.genre || 'AI MEDIA',
        audioUrl: featuredTrack.video_url,
        artworkUrl: featuredTrack.artwork_url,
      });
    }
  };

  return (
    <div className="bg-gradient-to-r from-slate-900 via-amber-950/40 to-slate-900 border border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
      <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
        {/* DJ Host & Live Status */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider animate-pulse">
              <Radio className="w-3.5 h-3.5" /> LIVE ON AIR
            </span>
            <span className="bg-slate-950/80 border border-slate-800 text-slate-300 text-[10px] font-mono px-3 py-1 rounded-full">
              👥 {listenerCount} Listeners Tuned In
            </span>
          </div>

          <div>
            <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight flex items-center gap-2">
              Apex DJ Core <Sparkles className="w-5 h-5 text-amber-400" />
            </h2>
            <p className="text-xs text-slate-400">
              AI Broadcast Host managing real-time chart rotations and community drops.
            </p>
          </div>
        </div>

        {/* Now Playing Rotation Banner */}
        <div className="bg-slate-950/80 border border-amber-500/30 rounded-2xl p-4 flex items-center gap-4 w-full md:w-auto min-w-[320px] shadow-inner">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400 flex items-center justify-center text-amber-400 shrink-0">
            <Music className={`w-6 h-6 ${isPlaying ? 'animate-bounce text-amber-300' : ''}`} />
          </div>

          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] font-mono text-amber-400 uppercase font-bold tracking-widest truncate">
                {radioTrack || featuredTrack
                  ? `NOW ROTATING • ${activeGenre}`
                  : 'ROTATION QUEUE • STANDBY'}
              </span>
              <span className="text-[9px] font-mono text-slate-500 shrink-0">
                🔥 {featuredTrack?.upvotes || 0} Votes
              </span>
            </div>
            <h4 className="text-sm font-black text-white truncate">
              {loading && isLoading ? 'Syncing Station Rotation...' : activeTitle}
            </h4>
            <p className="text-[11px] text-slate-400 truncate">
              {radioTrack || featuredTrack ? (
                <>
                  Hosted by <span className="text-amber-400 font-bold">{hostLabel}</span>
                </>
              ) : (
                'Upload a drop to start live broadcast rotation'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!hasPlayableSource}
              onClick={nextTrack}
              className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-300 hover:text-amber-400 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
              title="Next Track in Rotation"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={!hasPlayableSource}
              onClick={handleStationToggle}
              className="w-10 h-10 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/20 disabled:shadow-none transition-all cursor-pointer disabled:cursor-not-allowed"
              title={
                !hasPlayableSource
                  ? 'No playable stream in rotation'
                  : isPlaying
                  ? 'Pause Station'
                  : 'Play Station'
              }
            >
              {isPlaying ? <Volume2 className="w-4 h-4" /> : <span className="text-xs font-black ml-0.5">▶</span>}
            </button>
          </div>
        </div>
      </div>

      {/* Equalizer Waveform Footer */}
      <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${isPlaying ? 'bg-emerald-400 animate-ping' : 'bg-slate-600'}`} />
          Audio Engine: {isPlaying ? 'Streaming Live Audio (Persistent Across Tabs)...' : radioTrack || featuredTrack ? 'Standby / Paused' : 'Queue Empty'}
        </span>
        <span className="text-amber-400/80">[Automated Chart Rotation Enabled]</span>
      </div>
    </div>
  );
}