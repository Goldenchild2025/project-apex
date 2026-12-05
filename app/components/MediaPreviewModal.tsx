'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  X,
  Flame,
  Zap,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';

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
  const panStartRef = useRef<{ x: number; y: number; originX: number; originY: number } | null>(
    null
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [mediaError, setMediaError] = useState(false);

  // Poster lightbox + zoom/pan state (inspired by Apex mobile pinch-to-zoom)
  const [posterLightboxOpen, setPosterLightboxOpen] = useState(false);
  const [posterZoom, setPosterZoom] = useState(1);
  const [posterPan, setPosterPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const isImageFile = Boolean(film?.video_url?.match(/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i));
  const hasMedia = Boolean(film?.video_url && !isImageFile);
  const streamSrc = film && hasMedia ? `/api/stream/${encodeURIComponent(film.id)}` : '';
  const isAudioFile = Boolean(film?.video_url?.match(/\.(mp3|wav|m4a|aac|ogg)(\?.*)?$/i));
  const displayArtwork = film?.artwork_url || (isImageFile ? film?.video_url : undefined);

  const resetPosterView = () => {
    setPosterZoom(1);
    setPosterPan({ x: 0, y: 0 });
    setIsPanning(false);
    panStartRef.current = null;
  };

  const openPosterLightbox = (e?: React.SyntheticEvent) => {
    e?.stopPropagation();
    if (!displayArtwork) return;
    setPosterZoom(1);
    setPosterPan({ x: 0, y: 0 });
    setPosterLightboxOpen(true);
  };

  const closePosterLightbox = () => {
    setPosterLightboxOpen(false);
    resetPosterView();
  };

  const stepPosterZoom = (delta: number) => {
    setPosterZoom((prev) => {
      const next = Math.min(3, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next <= 1) {
        setPosterPan({ x: 0, y: 0 });
      }
      return next;
    });
  };

  const cyclePosterZoom = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPosterZoom((prev) => {
      const next = prev >= 3 ? 1 : prev >= 2 ? 3 : 2;
      if (next === 1) {
        setPosterPan({ x: 0, y: 0 });
      }
      return next;
    });
  };

  useEffect(() => {
    setIsPlaying(false);
    setIsMuted(false);
    setCurrentTime(0);
    setDuration(0);
    setMediaError(false);
    setPosterLightboxOpen(false);
    resetPosterView();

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

  useEffect(() => {
    if (!posterLightboxOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePosterLightbox();
      } else if (e.key === '+' || e.key === '=') {
        stepPosterZoom(0.5);
      } else if (e.key === '-') {
        stepPosterZoom(-0.5);
      } else if (e.key.toLowerCase() === 'r') {
        resetPosterView();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [posterLightboxOpen]);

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
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen();
    } else if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === 'function') {
      await doc.webkitExitFullscreen();
    }
  };

  const handleClose = () => {
    mediaRef.current?.pause();
    closePosterLightbox();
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
    const container = playerContainerRef.current as
      | (HTMLDivElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        })
      | null;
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

      setIsFullscreen((prev) => !prev);
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const handleLightboxPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (posterZoom <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsPanning(true);
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: posterPan.x,
      originY: posterPan.y,
    };
  };

  const handleLightboxPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning || !panStartRef.current || posterZoom <= 1) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setPosterPan({
      x: panStartRef.current.originX + dx,
      y: panStartRef.current.originY + dy,
    });
  };

  const handleLightboxPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsPanning(false);
    panStartRef.current = null;
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-4 animate-fadeIn">
        <div className="bg-slate-900 border border-amber-500/30 rounded-3xl max-w-3xl w-full p-5 sm:p-8 relative space-y-5 shadow-2xl overflow-y-auto max-h-[94vh]">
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
                : 'min-h-[21rem] sm:min-h-[25rem] bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/60 rounded-2xl overflow-hidden border border-amber-500/40 relative flex flex-col items-center justify-between p-4 sm:p-5 gap-3 text-center shadow-inner select-none'
            }
            onContextMenu={blockAction}
            onDragStart={blockAction}
          >
            <div className="w-full flex items-center justify-between gap-2 z-20">
              <span className="bg-slate-950/90 backdrop-blur-sm border border-amber-500/30 px-2.5 py-1 rounded text-[9px] font-mono text-amber-400 uppercase">
                {isAudioFile
                  ? 'PROTECTED STREAM • AUDIO'
                  : hasMedia
                    ? 'PROTECTED STREAM • VIDEO'
                    : 'ARTWORK SHOWCASE'}
              </span>

              <div className="flex items-center gap-2">
                {displayArtwork && (
                  <button
                    type="button"
                    onClick={openPosterLightbox}
                    className="bg-slate-900/90 hover:bg-slate-800 border border-amber-500/30 text-amber-300 hover:text-amber-200 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Inspect Poster</span>
                  </button>
                )}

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
            </div>

            {hasMedia && mediaError ? (
              <div className="space-y-2 my-auto z-10">
                {displayArtwork && (
                  <img
                    src={displayArtwork}
                    alt={film.title}
                    draggable={false}
                    onClick={openPosterLightbox}
                    className={
                      isFullscreen
                        ? 'max-h-[70vh] mx-auto rounded-xl object-contain cursor-zoom-in transition-transform hover:scale-[1.01]'
                        : 'max-h-56 sm:max-h-64 mx-auto rounded-xl object-contain cursor-zoom-in transition-transform hover:scale-[1.01]'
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

                <div className="space-y-3 my-auto z-10 flex flex-col items-center w-full">
                  {displayArtwork ? (
                    <button
                      type="button"
                      onClick={openPosterLightbox}
                      title="Click to inspect full poster with zoom"
                      className="group relative rounded-2xl overflow-hidden border-2 border-amber-400/70 shadow-2xl shadow-amber-500/20 cursor-zoom-in transition-transform focus:outline-none focus:ring-2 focus:ring-amber-400"
                    >
                      <img
                        src={displayArtwork}
                        alt={film.title}
                        draggable={false}
                        className={`object-contain bg-slate-950/90 transition-transform duration-300 group-hover:scale-[1.02] ${
                          isFullscreen
                            ? 'w-64 h-64 sm:w-80 sm:h-80'
                            : 'w-44 h-44 sm:w-56 sm:h-56'
                        } ${isPlaying ? 'ring-2 ring-amber-400/60' : ''}`}
                      />
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2 right-2 bg-slate-950/90 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded text-[9px] font-mono uppercase flex items-center gap-1">
                        <ZoomIn className="w-3 h-3" /> Zoom
                      </span>
                    </button>
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/30">
                      <Flame
                        className={`w-9 h-9 text-amber-400 ${isPlaying ? 'animate-bounce' : ''}`}
                      />
                    </div>
                  )}
                  <p className="text-[10px] text-amber-400 font-mono uppercase">
                    {isPlaying ? '● Streaming Audio Track' : 'Paused • Click Play Below'}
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
                className="w-full flex-1 min-h-[14rem] sm:min-h-[18rem] object-contain cursor-pointer my-1"
              />
            ) : (
              <div className="space-y-2 my-auto z-10 flex flex-col items-center w-full">
                {displayArtwork ? (
                  <button
                    type="button"
                    onClick={openPosterLightbox}
                    title="Click to inspect full poster with zoom"
                    className="group relative rounded-2xl overflow-hidden border border-amber-500/40 shadow-xl cursor-zoom-in transition-transform focus:outline-none focus:ring-2 focus:ring-amber-400"
                  >
                    <img
                      src={displayArtwork}
                      alt={film.title}
                      draggable={false}
                      className={
                        isFullscreen
                          ? 'max-h-[75vh] object-contain bg-slate-950/90 transition-transform group-hover:scale-[1.01]'
                          : 'max-h-64 sm:max-h-72 object-contain bg-slate-950/90 transition-transform group-hover:scale-[1.01]'
                      }
                    />
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2 right-2 bg-slate-950/90 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded text-[9px] font-mono uppercase flex items-center gap-1">
                      <ZoomIn className="w-3 h-3" /> Zoom
                    </span>
                  </button>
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

      {/* Fullscreen Poster Lightbox with Zoom & Pan */}
      {posterLightboxOpen && displayArtwork && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 select-none"
          onContextMenu={blockAction}
          onDragStart={blockAction}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 z-10">
            <div className="space-y-0.5">
              <p className="text-sm font-black text-white uppercase tracking-tight">
                {film.title}
              </p>
              <p className="text-[11px] font-mono text-amber-400">
                Poster Viewer • {Math.round(posterZoom * 100)}% •{' '}
                {posterZoom > 1 ? 'Drag to Pan' : 'Click Poster or + to Zoom'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stepPosterZoom(-0.5)}
                disabled={posterZoom <= 1}
                className="bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 p-2 rounded-lg transition-colors cursor-pointer"
                aria-label="Zoom out poster"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => stepPosterZoom(0.5)}
                disabled={posterZoom >= 3}
                className="bg-slate-900 hover:bg-slate-800 disabled:opacity-40 border border-slate-700 text-slate-200 p-2 rounded-lg transition-colors cursor-pointer"
                aria-label="Zoom in poster"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={resetPosterView}
                className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 px-2.5 py-2 rounded-lg text-xs font-mono flex items-center gap-1 transition-colors cursor-pointer"
                aria-label="Reset zoom"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>

              <button
                type="button"
                onClick={closePosterLightbox}
                className="bg-slate-800 hover:bg-slate-700 text-white p-2 rounded-full transition-colors cursor-pointer"
                aria-label="Close poster viewer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 flex items-center justify-center overflow-hidden my-3"
            onWheel={(e) => {
              e.preventDefault();
              stepPosterZoom(e.deltaY < 0 ? 0.25 : -0.25);
            }}
            onPointerDown={handleLightboxPointerDown}
            onPointerMove={handleLightboxPointerMove}
            onPointerUp={handleLightboxPointerUp}
            onPointerCancel={handleLightboxPointerUp}
          >
            <img
              src={displayArtwork}
              alt={`${film.title} poster`}
              draggable={false}
              onClick={cyclePosterZoom}
              style={{
                transform: `translate3d(${posterPan.x}px, ${posterPan.y}px, 0) scale(${posterZoom})`,
                transition: isPanning ? 'none' : 'transform 150ms ease-out',
              }}
              className={`max-h-[76vh] max-w-[92vw] object-contain rounded-2xl border border-amber-500/30 shadow-2xl ${
                posterZoom > 1
                  ? isPanning
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-zoom-in'
              }`}
            />
          </div>

          <div className="flex items-center justify-between gap-4 text-[11px] text-slate-400">
            <span>By {creatorLabel}</span>
            <span>Shortcuts: + / - Zoom • R Reset • Esc Close</span>
          </div>
        </div>
      )}
    </>
  );
}

