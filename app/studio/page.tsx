'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Navbar from '../components/Navbar';
import SubmitFilmModal from '../components/SubmitFilmModal';
import AuthModal from '../AuthModal';
import { Copy, Check, Wand2, ArrowLeft, Film } from 'lucide-react';
import { useAuth } from '@/lib/AuthProvider';

type StudioBrief = { topic: string; vibe: string; artist: string; format: string };

function ProTools({ token, brief }: { token: string; brief: StudioBrief }) {
  const [access, setAccess] = useState<'checking' | 'allowed' | 'locked' | 'error'>('checking');
  const [pending, setPending] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/studio/production-plan', {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((response) => {
        setAccess(response.ok ? 'allowed' : response.status === 403 ? 'locked' : 'error');
      })
      .catch(() => {
        if (!controller.signal.aborted) setAccess('error');
      });
    return () => controller.abort();
  }, [token]);

  async function buildPlan(tool: 'storyboard' | 'trailer') {
    setPending(true);
    setMessage('');
    setPrompt('');
    try {
      const response = await fetch('/api/studio/production-plan', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...brief, tool }),
      });
      const result = await response.json();
      if (response.status === 403) setAccess('locked');
      if (!response.ok) {
        setMessage(result.error || 'Could not build the planning prompt.');
        return;
      }
      setPrompt(result.prompt);
    } catch {
      setMessage('Could not build the planning prompt. Try again.');
    } finally {
      setPending(false);
    }
  }

  if (access === 'checking') return <p role="status">Checking Pro Pass…</p>;
  if (access === 'locked') return <p role="status">Locked · Requires Pro Pass</p>;
  if (access === 'error') return <p role="status">Could not check Pro Pass. Refresh to retry.</p>;

  return (
    <>
      <p className="text-sm text-slate-300">
        Use your prompt details above to create a planning prompt for your AI tool.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void buildPlan('storyboard')} disabled={pending}
          className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">
          Build Storyboard Prompt
        </button>
        <button type="button" onClick={() => void buildPlan('trailer')} disabled={pending}
          className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">
          Build Trailer Prompt
        </button>
      </div>
      {pending && <p role="status">Building planning prompt…</p>}
      {prompt && (
        <>
          <label htmlFor="production-plan" className="text-sm font-semibold">Planning prompt</label>
          <textarea id="production-plan" readOnly value={prompt} rows={9}
            className="block w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm" />
          <button type="button"
            className="rounded-xl border border-slate-600 px-4 py-2 text-sm"
            onClick={() => void navigator.clipboard.writeText(prompt)
              .then(() => setMessage('Prompt copied.'))
              .catch(() => setMessage('Select the prompt text to copy it.'))}>
            Copy Planning Prompt
          </button>
        </>
      )}
      {message && <p role="status" className="text-sm">{message}</p>}
    </>
  );
}

export default function StudioPage() {
  const { session, loading } = useAuth();
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  const [artist, setArtist] = useState('Jax Cypher');
  const [productionType, setProductionType] = useState('AI Movie Trailer / Cinematic');
  const [vibe, setVibe] = useState('Cinematic 4K, Anamorphic Lens, Dark Neo-Noir Grading');
  const [topic, setTopic] = useState('Transition corridor security breach in Jackson, MS');
  const [generatedLyrics, setGeneratedLyrics] = useState('');
  const [copied, setCopied] = useState(false);

  function handleGeneratePrompt() {
    const spec = productionType.includes('Movie')
      ? 'Specify framing, camera movement, lighting, and sound for each shot.'
      : 'Specify tempo, arrangement, mood, and the cues that sync the visuals to the beat.';
    setGeneratedLyrics([
      `Create a ${productionType} featuring ${artist}.`,
      `Concept: ${topic}`,
      `Style: ${vibe}`,
      spec,
    ].join('\n'));
    setCopied(false);
  }

  async function handleCopyPrompt() {
    try {
      await navigator.clipboard.writeText(generatedLyrics);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <Navbar onOpenSubmit={() => setIsSubmitOpen(true)} onOpenAuth={() => setIsAuthOpen(true)} />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        
        {/* Header */}
        <div className="space-y-3">
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-amber-400 font-bold hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
          </Link>
          <h1 className="text-4xl font-black text-white sm:text-5xl">AI Studio</h1>
          <p className="max-w-2xl text-sm text-slate-400">
            Build a basic prompt for free, or use Pro Pass to plan a storyboard or trailer.
          </p>
        </div>

        {/* Studio Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          <div className="md:col-span-1 bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-xl h-fit">
            <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-amber-400" /> Prompt Parameters
            </h3>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                  PRODUCTION FORMAT
                </label>
                <select
                  aria-label="Production format"
                  value={productionType}
                  onChange={(e) => setProductionType(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="AI Movie Trailer / Cinematic">🎬 AI Movie Trailer / Short Film</option>
                  <option value="Rap Battle Anthem">🎤 Rap Battle Anthem (Udio/Suno)</option>
                  <option value="Music Video Visualizer">🎥 Music Video Visualizer</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                  LEAD VIRTUAL ARTIST
                </label>
                <select
                  aria-label="Lead virtual artist"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="Jax Cypher">Jax Cypher (Jackson, MS)</option>
                  <option value="ByteRider">ByteRider (Atlanta, GA)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                  CINEMATIC VIBE & LIGHTING
                </label>
                <input
                  type="text"
                  aria-label="Visual style"
                  maxLength={300}
                  value={vibe}
                  onChange={(e) => setVibe(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                  SCENE CONCEPT / STORYLINE
                </label>
                <textarea
                  rows={3}
                  aria-label="Scene concept"
                  maxLength={1200}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <button
                onClick={handleGeneratePrompt}
                disabled={!topic.trim() || !vibe.trim()}
                className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-3.5 rounded-2xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-amber-500/20 cursor-pointer flex items-center justify-center gap-2"
              >
                <Wand2 className="w-4 h-4" /> Build a Prompt
              </button>
            </div>
          </div>

          {/* Generated Output */}
          <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-slate-800 pb-4">
                <div>
                  <span className="text-[10px] font-mono text-amber-400 uppercase font-bold">
                    FREE PROMPT BUILDER
                  </span>
                  <h3 className="text-xl font-black text-white">Generated Production Prompt</h3>
                </div>

                {generatedLyrics && (
                  <button
                    onClick={handleCopyPrompt}
                    className="bg-slate-800 hover:bg-slate-700 text-amber-400 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied!' : 'Copy Prompt'}
                  </button>
                )}
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 font-mono text-xs text-slate-300 whitespace-pre-line leading-relaxed min-h-[280px]">
                {generatedLyrics || 'Your prompt will appear here.'}
              </div>
            </div>

            {generatedLyrics && (
              <div className="pt-4 border-t border-slate-800 flex justify-end">
                <button
                  onClick={() => setIsSubmitOpen(true)}
                  className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black px-6 py-3.5 rounded-2xl text-xs uppercase tracking-wider transition-all shadow-lg shadow-amber-500/20 cursor-pointer flex items-center gap-2"
                >
                  <Film className="w-4 h-4" /> Open Drop Submission
                </button>
              </div>
            )}
          </div>

        </div>

        <section aria-labelledby="pro-tools" className="space-y-4 rounded-3xl border border-slate-800 bg-slate-900 p-5 sm:p-8">
          <h2 id="pro-tools" className="text-xl font-bold text-white">Pro Pass Planning Tools</h2>
          {loading ? <p role="status">Checking sign-in…</p> : session ? (
            <ProTools key={session.user.id} token={session.access_token}
              brief={{ topic, vibe, artist, format: productionType }} />
          ) : (
            <button type="button" onClick={() => setIsAuthOpen(true)}
              className="rounded-xl border border-slate-600 px-4 py-2 text-sm">
              Sign in to check Pro Pass
            </button>
          )}
        </section>
      </main>

      <SubmitFilmModal isOpen={isSubmitOpen} onClose={() => setIsSubmitOpen(false)} />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </div>
  );
}
