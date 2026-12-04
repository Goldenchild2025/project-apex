'use client';

import React, { useState, useEffect } from 'react';
import { Radio, Sparkles, Volume2, Music, SkipForward } from 'lucide-react';
import { useRadio } from '@/lib/RadioProvider';

export default function LiveStation() {
  const { tracks, currentTrack, isPlaying, isLoading, togglePlay, nextTrack } = useRadio();
  const [listenerCount, setListenerCount] = useState(142);

  useEffect(() => {
    const interval = setInterval(() => {
      setListenerCount((prev) => Math.max(1, prev + Math.floor(Math.random() * 5) - 2));
    }, 6000);

    return () => clearInterval(interval);
  }, []);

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
                {currentTrack
                  ? `NOW ROTATING • ${currentTrack.genre}`
                  : 'ROTATION QUEUE • STANDBY'}
              </span>
              <span className="text-[9px] font-mono text-slate-500 shrink-0">
                🔥 {currentTrack?.upvotes ?? 0} Votes
              </span>
            </div>
            <h4 className="text-sm font-black text-white truncate">
              {isLoading ? 'Syncing Station Rotation...' : currentTrack?.title ?? 'Awaiting Next Drop'}
            </h4>
            <p className="text-[11px] text-slate-400 truncate">
              {currentTrack ? (
                <>
                  Hosted by <span className="text-amber-400 font-bold">{currentTrack.artist}</span>
                </>
              ) : (
                'No audio tracks in rotation'
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={tracks.length < 2}
              onClick={nextTrack}
              className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-300 hover:text-amber-400 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
              title="Next Track in Rotation"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={!currentTrack}
              onClick={togglePlay}
              className="w-10 h-10 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/20 disabled:shadow-none transition-all cursor-pointer disabled:cursor-not-allowed"
              title={
                !currentTrack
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
          Audio Engine: {isPlaying ? 'Streaming Live Audio (Persistent Across Tabs)...' : currentTrack ? 'Standby / Paused' : 'Queue Empty'}
        </span>
        <span className="text-amber-400/80">[Automated Chart Rotation Enabled]</span>
      </div>
    </div>
  );
}