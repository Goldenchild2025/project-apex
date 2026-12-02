'use client';

import React, { useState, useEffect, useRef } from 'react';
import { supabase, supabaseConfigured } from '@/lib/supabaseClient';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Navbar from '../../components/Navbar';
import SubmitFilmModal from '../../components/SubmitFilmModal';
import AuthModal from '../../AuthModal';
import CommentSection from '../../components/CommentSection';
import { Play, Pause, Volume2, VolumeX, ArrowLeft, Film, Heart } from 'lucide-react';

interface SeriesRecord {
  id: string;
  title: string;
  description?: string | null;
  total_votes?: number | null;
}

interface EpisodeRecord {
  id: string;
  title: string;
  genre?: string | null;
  description?: string | null;
  video_url?: string | null;
  created_at?: string;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function SeriesPage() {
  const { id: seriesId } = useParams<{ id: string }>();
  const [series, setSeries] = useState<SeriesRecord | null>(null);
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>([]);
  const [activeVideo, setActiveVideo] = useState<EpisodeRecord | null>(null);
  const [votes, setVotes] = useState(0);
  const [hasVoted, setHasVoted] = useState(false);
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [loading, setLoading] = useState(supabaseConfigured);

  // Custom stream player state (no native download menu)
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [streamError, setStreamError] = useState(false);

  const streamSrc = activeVideo?.video_url
    ? `/api/stream/${encodeURIComponent(activeVideo.id)}`
    : '';

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setStreamError(false);

    const el = videoRef.current;
    if (!el || !streamSrc) return;

    void el.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
  }, [activeVideo?.id, streamSrc]);

  useEffect(() => {
    if (!supabaseConfigured) return;

    let active = true;
    const fetchSeriesData = async () => {
      try {
        const { data: seriesData } = await supabase
          .from('series')
          .select('*')
          .eq('id', seriesId)
          .single();

        if (seriesData && active) {
          const record = seriesData as SeriesRecord;
          setSeries(record);
          setVotes(record.total_votes || 0);
        }

        const { data: epData } = await supabase
          .from('films')
          .select('*')
          .eq('series_id', seriesId)
          .order('created_at', { ascending: true });

        if (!active) return;
        const records = (epData ?? []) as EpisodeRecord[];
        setEpisodes(records);
        setActiveVideo(records[0] ?? null);
      } catch (err) {
        console.error('Error fetching series details:', err instanceof Error ? err.message : 'Unknown error');
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchSeriesData();
    const voted = localStorage.getItem(`apex_series_voted_${seriesId}`) === 'true';
    const timer = window.setTimeout(() => setHasVoted(voted), 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [seriesId]);

  async function handleVoteSeries() {
    if (hasVoted) {
      alert('You have already voted for this series!');
      return;
    }

    const newVotes = votes + 1;
    setVotes(newVotes);
    setHasVoted(true);
    localStorage.setItem(`apex_series_voted_${seriesId}`, 'true');

    try {
      await supabase
        .from('series')
        .update({ total_votes: newVotes })
        .eq('id', seriesId);
    } catch (err) {
      console.error('Error voting for series:', err);
    }
  }

  const togglePlay = () => {
    const el = videoRef.current;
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
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    const el = videoRef.current;
    if (el) {
      el.currentTime = nextTime;
    }
    setCurrentTime(nextTime);
  };

  const blockAction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center font-mono text-xs uppercase tracking-widest">
        Loading Series Playlist...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <Navbar onOpenSubmit={() => setIsSubmitOpen(true)} onOpenAuth={() => setIsAuthOpen(true)} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-amber-400 font-bold hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </Link>

        {/* Series Header */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xl">
          <div className="space-y-2 max-w-2xl">
            <span className="bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-black uppercase px-3 py-1 rounded-full">
              BINGEABLE AI SAGA
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-white">{series?.title || 'Saga Playlist'}</h1>
            <p className="text-xs sm:text-sm text-slate-400">{series?.description || 'AI Virtual Media Series'}</p>
          </div>

          <button
            onClick={handleVoteSeries}
            disabled={hasVoted}
            className={`px-6 py-3.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
              hasVoted
                ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20 cursor-pointer'
            }`}
          >
            <Heart className={`w-4 h-4 ${hasVoted ? 'fill-slate-500' : 'fill-slate-950'}`} />
            {hasVoted ? 'Franchise Vote Recorded' : `Vote Series (${votes})`}
          </button>
        </div>

        {/* Video Player & Episode Playlist */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Player Display */}
          <div className="lg:col-span-2 space-y-6">
            <div
              onContextMenu={blockAction}
              onDragStart={blockAction}
              className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden aspect-video relative flex flex-col justify-between p-4 shadow-2xl select-none"
            >
              <div className="z-20">
                <span className="bg-slate-950/90 border border-amber-500/30 px-2.5 py-1 rounded text-[9px] font-mono text-amber-400">
                  PROTECTED STREAM • NO DOWNLOAD
                </span>
              </div>

              {streamSrc && streamError ? (
                <div className="text-center p-8 my-auto space-y-2 z-10">
                  <Film className="w-12 h-12 text-rose-400/70 mx-auto" />
                  <p className="text-xs text-rose-400 font-mono">Stream unavailable or format not supported.</p>
                </div>
              ) : streamSrc ? (
                <>
                  <video
                    ref={videoRef}
                    src={streamSrc}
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
                    className="w-full h-full object-contain cursor-pointer"
                  />

                  <div className="w-full bg-slate-950/90 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center gap-3 z-20">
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
                      aria-label="Seek episode"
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
                  </div>
                </>
              ) : (
                <div className="text-center p-8 my-auto space-y-3">
                  <Film className="w-12 h-12 text-slate-700 mx-auto" />
                  <p className="text-xs text-slate-500 font-mono">Select an episode from the playlist to start watching.</p>
                </div>
              )}
            </div>

            {activeVideo && (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-2">
                <span className="text-[10px] font-mono text-amber-400 uppercase font-bold">
                  NOW PLAYING • {activeVideo.genre || 'SOUTHERN RAP'}
                </span>
                <h2 className="text-xl font-black text-white">{activeVideo.title}</h2>
                <p className="text-xs text-slate-400">{activeVideo.description}</p>
              </div>
            )}

            {/* Comment Section */}
            {activeVideo?.id && <CommentSection filmId={activeVideo.id} />}
          </div>

          {/* Episode List */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-4 shadow-xl h-fit">
            <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2 border-b border-slate-800 pb-3">
              <Play className="w-4 h-4 text-amber-400 fill-amber-400" /> Season Episodes ({episodes.length})
            </h3>

            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {episodes.map((ep, idx) => {
                const isActive = activeVideo?.id === ep.id;
                return (
                  <div
                    key={ep.id}
                    onClick={() => setActiveVideo(ep)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                      isActive
                        ? 'bg-amber-500/10 border-amber-500 text-white shadow-md'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-amber-400 font-mono">EP {idx + 1}</span>
                      <span className="text-[10px] text-slate-500">{ep.genre}</span>
                    </div>
                    <h4 className="text-sm font-black text-white mt-1">{ep.title}</h4>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      <SubmitFilmModal isOpen={isSubmitOpen} onClose={() => setIsSubmitOpen(false)} />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </div>
  );
}