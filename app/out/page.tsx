'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { ExternalLink, Sparkles, ArrowLeft, ShieldCheck } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabaseClient';

interface AiPartnerTool {
  id: string;
  name: string;
  category: string;
  headline: string;
  description: string;
  cta: string;
  url: string;
}

// Replace these URLs with your affiliate/referral links as you activate each partner
const TOP_AI_TOOLS: AiPartnerTool[] = [
  {
    id: 'google-flow',
    name: 'Google Flow (Veo 3.1)',
    category: 'AI Cinema & Filmmaking',
    headline: 'Direct Cinematic AI Films & Trailers with Google Flow',
    description:
      'Generate high-definition scenes, consistent characters, and studio-grade camera motion built for AI filmmakers.',
    cta: 'Launch Google Flow',
    url: 'https://labs.google/fx/tools/flow',
  },
  {
    id: 'suno',
    name: 'Suno AI',
    category: 'AI Music & Virtual Artists',
    headline: 'Produce Full Studio Tracks & Virtual Artist Releases',
    description:
      'Create radio-ready vocals, custom beats, and multi-stem audio tracks in seconds—used by top Apex virtual artists.',
    cta: 'Create on Suno',
    url: 'https://suno.com',
  },
  {
    id: 'runway',
    name: 'Runway Gen-4.5',
    category: 'AI Video & VFX',
    headline: 'Next-Gen Video Generation & Visual Effects Control',
    description:
      'Transform prompts and reference frames into controlled motion sequences for films, series, and music videos.',
    cta: 'Try Runway',
    url: 'https://runwayml.com',
  },
  {
    id: 'openart',
    name: 'OpenArt AI',
    category: 'Multi-Model Studio',
    headline: 'Every Leading AI Video & Image Model in One Hub',
    description:
      'Access top image, video, and character-consistency workflows without juggling a dozen separate subscriptions.',
    cta: 'Explore OpenArt',
    url: 'https://openart.ai',
  },
  {
    id: 'higgsfield',
    name: 'Higgsfield AI',
    category: 'Camera Motion & Reels',
    headline: 'Studio Camera Choreography & Viral AI Video Drops',
    description:
      'Build dynamic camera moves, stylized portraits, and trailer-ready shots designed for independent creators.',
    cta: 'Try Higgsfield AI',
    url: 'https://higgsfield.ai',
  },
];

function normalizeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.hostname.includes('.')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function OutboundContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTargetUrl =
    searchParams.get('url') ??
    searchParams.get('to') ??
    searchParams.get('target') ??
    '';
  const label = searchParams.get('label')?.trim() || 'External Creator Content';
  const creator = searchParams.get('creator')?.trim() || 'Apex Creator';
  const partnerParam = searchParams.get('partner')?.trim().toLowerCase() || '';

  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  useEffect(() => {
    if (partnerParam) {
      const matchedIdx = TOP_AI_TOOLS.findIndex(
        (t) =>
          t.id.toLowerCase() === partnerParam ||
          t.name.toLowerCase().includes(partnerParam)
      );
      if (matchedIdx !== -1) {
        setSelectedIndex(matchedIdx);
        return;
      }
    }
    setSelectedIndex(Math.floor(Math.random() * TOP_AI_TOOLS.length));
  }, [partnerParam]);

  const activeTool = TOP_AI_TOOLS[selectedIndex] ?? TOP_AI_TOOLS[0];
  const resolvedDestinationUrl = normalizeExternalUrl(rawTargetUrl);
  const creatorHref = creator
    ? `/creator?name=${encodeURIComponent(creator)}`
    : '/';

  function handleGoBack() {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }

    window.close();
    router.push('/');
  }

  function trackSponsorClick(tool: AiPartnerTool) {
    if (!supabaseConfigured) return;

    void (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        await supabase.from('outbound_ad_clicks').insert({
          tool_id: tool.id,
          tool_name: tool.name,
          creator_name: creator,
          destination_url: resolvedDestinationUrl,
          link_label: label,
          user_id: session?.user?.id ?? null,
        });
      } catch (err) {
        console.error('Failed to log outbound ad click:', err);
      }
    })();
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 pt-20">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="space-y-2 text-center">
          <span className="inline-flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full text-[10px] font-black text-amber-400 uppercase tracking-widest">
            <Sparkles className="w-3.5 h-3.5" /> Leaving Project-Apex
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">
            {label}
          </h1>
          <p className="text-xs text-slate-400">
            Shared by{' '}
            <Link href={creatorHref} className="text-amber-400 hover:underline font-bold">
              {creator}
            </Link>
          </p>
        </div>

        {/* Sponsored Top AI Tool Partner Slot */}
        <div className="bg-slate-950 border border-cyan-500/30 rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9px] font-mono uppercase tracking-widest text-cyan-400 font-bold">
              Sponsored AI Tool • {activeTool.category}
            </span>
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-sm font-black text-white uppercase tracking-tight">
              {activeTool.name}
            </h2>
            <p className="text-xs font-bold text-amber-300">{activeTool.headline}</p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {activeTool.description}
            </p>
          </div>

          <a
            href={activeTool.url}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => trackSponsorClick(activeTool)}
            className="w-full bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 font-black py-2.5 px-4 rounded-xl text-[11px] uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
          >
            {activeTool.cta} <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {/* Quick Switcher for Other Top AI Tools */}
          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5">
            <span className="text-[9px] font-mono uppercase text-slate-500 mr-1">
              More Tools:
            </span>
            {TOP_AI_TOOLS.map((tool, idx) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                  idx === selectedIndex
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {tool.name.split(' ')[0]}
              </button>
            ))}
          </div>

          <p className="text-[10px] text-slate-500 leading-relaxed">
            Project-Apex drops stay 100% ad-free. Outbound links feature top AI creation partners or{' '}
            <Link href="/pricing" className="text-amber-400 hover:underline">
              Pro Pass ($75/mo)
            </Link>{' '}
            ad-free creator links.
          </p>
        </div>

        {resolvedDestinationUrl ? (
          <div className="space-y-3">
            <p className="text-[11px] font-mono text-slate-400 truncate bg-slate-950 border border-slate-800 px-3.5 py-2 rounded-xl">
              Destination: {resolvedDestinationUrl}
            </p>
            <a
              href={resolvedDestinationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black py-3.5 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all"
            >
              Continue to External Link <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        ) : rawTargetUrl.trim() ? (
          <p className="text-xs text-rose-400 text-center font-medium">
            Invalid external destination URL.
          </p>
        ) : (
          <p className="text-xs text-slate-400 text-center font-medium">
            No external destination URL was attached to this preview link.
          </p>
        )}

        <div className="flex items-center justify-center gap-4 pt-1 flex-wrap">
          <button
            type="button"
            onClick={handleGoBack}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors font-medium cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Go Back
          </button>
          <span className="text-slate-700">•</span>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-400 transition-colors font-medium"
          >
            Return to Project-Apex
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function OutboundPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center font-mono text-xs">
          Preparing outbound link...
        </div>
      }
    >
      <OutboundContent />
    </Suspense>
  );
}