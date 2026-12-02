'use client';

import React, { useEffect, useState } from 'react';
import { Radio, Play, Pause, SkipForward, X } from 'lucide-react';
import { useRadio } from '@/lib/RadioProvider';

export default function FloatingRadioPlayer() {
  const { isPlaying, currentTrack, togglePlay, pause, nextTrack } = useRadio();
  const [hasStarted, setHasStarted] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (isPlaying) {
      setHasStarted(true);
      setDismissed(false);
    }
  }, [isPlaying, currentTrack?.id]);

  if (!hasStarted || !currentTrack || dismissed) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-slate-900/95 backdrop-blur-md border border-amber-500/40 rounded-2xl px-4 py-3 shadow-2xl shadow-black/60 flex items-center gap-3.5 max-w-xs sm:max-w-sm">
      <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
        <Radio className={`w-4 h-4 ${isPlaying ? 'animate-pulse' : ''}`} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isPlaying ? 'bg-rose-500 animate-ping' : 'bg-slate-500'
            }`}
          />
          <span className="text-[9px] font-mono font-black text-amber-400 uppercase tracking-widest">
            {isPlaying ? 'APEX DJ CORE • ON AIR' : 'APEX DJ CORE • PAUSED'}
          </span>
        </div>
        <p className="text-xs font-black text-white truncate">{currentTrack.title}</p>
        <p className="text-[10px] text-slate-400 truncate">Hosted by {currentTrack.artist}</p>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={nextTrack}
          title="Next Track"
          className="w-8 h-8 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-amber-400 flex items-center justify-center cursor-pointer transition-colors"
        >
          <SkipForward className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={togglePlay}
          title={isPlaying ? 'Pause Broadcast' : 'Resume Broadcast'}
          className="w-8 h-8 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center cursor-pointer transition-colors"
        >
          {isPlaying ? (
            <Pause className="w-3.5 h-3.5 fill-slate-950" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-slate-950 ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            pause();
            setDismissed(true);
            setHasStarted(false);
          }}
          title="Dismiss"
          className="w-7 h-7 rounded-lg text-slate-500 hover:text-slate-300 flex items-center justify-center cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}