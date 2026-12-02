'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { X, Flame, Zap, Play, Pause, Volume2, VolumeX, Maximize, Minimize } from 'lucide-react';

interface MediaPreviewModalProps {
  film: {
    id: string;
    user_id?: string;
    title: string;
    genre?: string;
    description?: string;
    artwork_url?: string;
    video_url?: string;
    upvotes?: number;
    creator_name?: string;
    ai_model?: string;
  } | null;
  onClose: () => void;
  onUpvote: (id: string) => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function MediaPreviewModal({ film, onClose, onUpvote }: MediaPreviewModalProps) {
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLAudioElement | HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [mediaError, setMediaError] = useState(false);

  const isImageFile = Boolean(film?.video_url?.match(/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i));
  const hasMedia = Boolean(film?.video_url && !isImageFile);
  const streamSrc = film && hasMedia ? `/api/stream/${encodeURIComponent(film.id)}` : '';
  const isAudioFile = Boolean(film?.video_url?.match(/\.(mp3|wav|m4a|aac|ogg)(\?.*)?$/i));
  const displayArtwork = film?.artwork_url || (isImageFile ? film?.video_url : undefined);

  useEffect(() => {
    setIsPlaying(false);
    setIsMuted(false);
    setCurrentTime(0);
    setDuration(0);
    setMediaError(false);

    const el = mediaRef.current;
    if (!el || !streamSrc) return;

    el.muted = false;
    void el
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));

    return () => {
      el.pause();
    };
  }, [film?.id, streamSrc]);

  useEffect(() => {
    const syncFullscreenState = () => {
      const container = playerContainerRef.current;
      const videoEl = mediaRef.current;
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      const activeFsEl = document.fullscreenElement || doc.webkitFullscreenElement || null;

      setIsFullscreen(
        Boolean(activeFsEl && (activeFsEl === container || activeFsEl === videoEl))
      );
    };

    document.addEventListener('fullscreenchange', syncFullscreenState);
    document.addEventListener('webkitfullscreenchange', syncFullscreenState);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreenState);
      document.removeEventListener('webkitfullscreenchange', syncFullscreenState);
    };
  }, []);

  if (!film) return null;

  const creatorLabel = film.creator_name || 'King Ducko';
  const creatorHref = film.user_id
    ? `/creator?id=${encodeURIComponent(film.user_id)}`
    : `/creator?name=${encodeURIComponent(creatorLabel)}`;

  const blockAction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const exitActiveFullscreen = async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen();
    } else if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen();
    }
  };

  const handleClose = () => {
    mediaRef.current?.pause();
    void exitActiveFullscreen().catch(() => {});
    setIsFullscreen(false);
    onClose();
  };

  const togglePlay = () => {
    const el = mediaRef.current;
    if (!el || mediaError) return;
    if (el.paused) {
      void el.play().catch(() => {
        setMediaError(true);
        setIsPlaying(false);
      });
    } else {
      el.pause();
    }
  };

  const toggleMute = () => {
    const el = mediaRef.current;
    if (!el) return;
    const nextMuted = !el.muted;
    el.muted = nextMuted;
    setIsMuted(nextMuted);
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
    const container = playerContainerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    const videoEl =
      mediaRef.current instanceof HTMLVideoElement
        ? (mediaRef.current as HTMLVideoElement & {
            webkitRequestFullscreen?: () => Promise<void> | void;
            webkitEnterFullscreen?: () => void;
          })
        : null;

    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
    };

    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        await exitActiveFullscreen();
        return;
      }

      if (container && typeof container.requestFullscreen === 'function') {
        await container.requestFullscreen();
        return;
      }

      if (container && typeof container.webkitRequestFullscreen === 'function') {
        await container.webkitRequestFullscreen();
        return;
      }

      if (videoEl && typeof videoEl.requestFullscreen === 'function') {
        await videoEl.requestFullscreen();
        return;
      }

      if (videoEl && typeof videoEl.webkitEnterFullscreen === 'function') {
        videoEl.webkitEnterFullscreen();
        return;
      }

      // Fallback if Fullscreen API is unavailable in an embedded frame
      setIsFullscreen((prev) => !prev);
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fadeIn">
      <div className="bg-slate-900 border border-amber-500/30 rounded-3xl max-w-2xl w-full p-6 sm:p-8 relative space-y-5 shadow-2xl overflow-y-auto max-h-[92vh]">
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-5 right-5 bg-slate-800 hover:bg-slate-700 text-slate-300 p-2 rounded-full transition-colors cursor-pointer z-30"
          aria-label="Close preview"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-wrap items-center gap-2 pr-10">
          <span className="bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
            {film.genre || 'AI Media'}
          </span>
          <span className="bg-slate-800 text-slate-300 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider flex items-center gap-1">
            <Zap className="w-3 h-3 text-amber-400" /> {film.ai_model || 'Project-Apex Studio'}
          </span>
        </div>

        <div className="space-y-1">
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">{film.title}</h2>
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            Created by{' '}
            <Link
              href={creatorHref}
              onClick={handleClose}
              className="text-amber-400 hover:text-amber-300 hover:underline font-bold transition-colors"
            >
              {creatorLabel}
            </Link>
          </p>
        </div>

        <div
          ref={playerContainerRef}
          className={
            isFullscreen
              ? 'w-full h-full bg-slate-950 flex flex-col items-center justify-between p-4 sm:p-8 select-none'
              : 'aspect-video bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/60 rounded-2xl overflow-hidden border border-amber-500/40 relative flex flex-col items-center justify-between p-4 text-center shadow-inner select-none'
          }
          onContextMenu={blockAction}
          onDragStart={blockAction}
        >
          <div className="w-full flex items-center justify-between z-20">
            <span className="bg-slate-950/90 backdrop-blur-sm border border-amber-500/30 px-2.5 py-1 rounded text-[9px] font-mono text-amber-400 uppercase">
              {isAudioFile
                ? 'PROTECTED STREAM â€¢ AUDIO'
                : hasMedia
                  ? 'PROTECTED STREAM â€¢ VIDEO'
                  : 'ARTWORK SHOWCASE'}
            </span>

            {isFullscreen && (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-amber-400 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Minimize className="w-3.5 h-3.5" />
                <span>Exit Fullscreen</span>
              </button>
            )}
          </div>

          {hasMedia && mediaError ? (
            <div className="space-y-2 my-auto z-10">
              {displayArtwork && (
                <img
                  src={displayArtwork}
                  alt={film.title}
                  draggable={false}
                  className={
                    isFullscreen
                      ? 'max-h-[65vh] mx-auto rounded-xl object-contain pointer-events-none'
                      : 'max-h-36 mx-auto rounded-xl object-contain pointer-events-none'
                  }
                />
              )}
              <p className="text-xs font-bold text-rose-400">
                Stream unavailable or format not supported.
              </p>
            </div>
          ) : hasMedia && isAudioFile ? (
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
                  setMediaError(true);
                }}
                className="hidden"
              />

              <div className="space-y-3 my-auto z-10 flex flex-col items-center">
                {displayArtwork ? (
                  <img
                    src={displayArtwork}
                    alt={film.title}
                    draggable={false}
                    className={`rounded-2xl object-cover border-2 border-amber-400/70 shadow-xl shadow-amber-500/20 pointer-events-none transition-transform ${
                      isFullscreen ? 'w-56 h-56 sm:w-72 sm:h-72' : 'w-28 h-28 sm:w-32 sm:h-32'
                    } ${isPlaying ? 'scale-105' : ''}`}
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/30">
                    <Flame
                      className={`w-8 h-8 text-amber-400 ${isPlaying ? 'animate-bounce' : ''}`}
                    />
                  </div>
                )}
                <p className="text-[10px] text-amber-400 font-mono uppercase">
                  {isPlaying ? 'â— Streaming Audio Track' : 'Paused â€¢ Click Play Below'}
                </p>
              </div>
            </>
          ) : hasMedia ? (
            <video
              ref={(node) => {
                mediaRef.current = node;
              }}
              src={streamSrc}
              poster={displayArtwork}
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
                setMediaError(true);
              }}
              className="w-full flex-1 min-h-0 object-contain cursor-pointer my-1"
            />
          ) : (
            <div className="space-y-2 my-auto z-10 flex flex-col items-center">
              {displayArtwork ? (
                <img
                  src={displayArtwork}
                  alt={film.title}
                  draggable={false}
                  className={
                    isFullscreen
                      ? 'max-h-[70vh] rounded-xl object-contain border border-amber-500/30 shadow-lg pointer-events-none'
                      : 'max-h-52 rounded-xl object-contain border border-amber-500/30 shadow-lg pointer-events-none'
                  }
                />
              ) : (
                <>
                  <div className="w-16 h-16 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/30">
                    <Flame className="w-8 h-8 text-amber-400 animate-bounce" />
                  </div>
                  <h3 className="text-sm font-black text-white tracking-widest uppercase">
                    {film.title}
                  </h3>
                </>
              )}
            </div>
          )}

          {hasMedia && !mediaError && (
            <div className="w-full max-w-4xl bg-slate-950/95 border border-slate-800 rounded-xl px-3.5 py-2 flex items-center gap-3 z-20">
              <button
                type="button"
                onClick={togglePlay}
                className="w-8 h-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-slate-950" />
                ) : (
                  <Play className="w-4 h-4 fill-slate-950 ml-0.5" />
                )}
              </button>

              <span className="text-[10px] font-mono text-slate-300 shrink-0">
                {formatTime(currentTime)}
              </span>

              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(currentTime, duration || 0)}
                onChange={handleSeek}
                className="flex-1 accent-amber-500 cursor-pointer h-1.5"
                aria-label="Seek stream"
              />

              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                {formatTime(duration)}
              </span>

              <button
                type="button"
                onClick={toggleMute}
                className="p-1.5 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer shrink-0"
                aria-label={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="p-1.5 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer shrink-0"
                title={isFullscreen ? 'Exit Fullscreen' : 'View Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'View Fullscreen'}
              >
                {isFullscreen ? (
                  <Minimize className="w-4 h-4" />
                ) : (
                  <Maximize className="w-4 h-4" />
                )}
              </button>
            </div>
          )}
        </div>

        <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Prompt & Concept
          </span>
          <p className="text-xs text-slate-300 leading-relaxed">
            {film.description || 'AI-generated media drop created with advanced neural synthesis.'}
          </p>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => onUpvote(film.id)}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black px-6 py-3 rounded-xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-amber-500/20 cursor-pointer flex items-center gap-2"
          >
            <Flame className="w-4 h-4 fill-slate-950" /> Upvote Drop ({film.upvotes || 0})
          </button>

          <button
            type="button"
            onClick={handleClose}
            className="text-xs font-bold text-slate-400 hover:text-white transition-colors cursor-pointer px-4 py-2"
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
}

