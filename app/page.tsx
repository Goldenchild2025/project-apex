'use client';

import { EXTRA_GENRES } from '@/lib/genres';

import HelpDeskAssistant from './components/HelpDeskAssistant';
import { useSupportTicket } from '@/lib/useSupportTicket';
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Film,
  Trophy,
  Crown,
  Sparkles,
  LayoutDashboard,
  Menu,
  Upload,
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  RotateCcw,
  RotateCw,
  Repeat,
  SlidersHorizontal,
  Maximize,
  Minimize,
  Disc,
  Flame,
  HelpCircle,
  Search,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Send,
  ThumbsUp,
  MessageSquare,
  ShieldCheck,
  Lock,
  ExternalLink,
} from 'lucide-react';
import AuthModal from './AuthModal';
import LiveStation from './components/LiveStation';
import { useAuth } from '@/lib/AuthProvider';
import { useRadio } from '@/lib/RadioProvider';
import { supabase, supabaseConfigured } from '@/lib/supabaseClient';
import { handleVote as submitVote } from '@/lib/voting';

const PROJECT_APEX_GENRES = [
  'All',
  'Cyber Rap',
  'Southern Hip-Hop / Southern Rap',
  'Southern AI Trap / 601 Sound',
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
] as const;

const SHARED_PARTNER_TOOLS = [
  { id: 'suno', label: 'Try Suno AI' },
  { id: 'flow', label: 'Google Flow' },
  { id: 'higgsfield', label: 'Higgsfield' },
] as const;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function SupportTicketModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<'faq' | 'ticket'>('faq');
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [ticketName, setTicketName] = useState('');
  const [ticketEmail, setTicketEmail] = useState('');
  const [ticketCategory, setTicketCategory] = useState('Parental & Teen Controls / PIN');
  const [ticketMessage, setTicketMessage] = useState('');
  const { ticketSubmitted, setTicketSubmitted, ticketSubmitting, ticketError, submitTicket } = useSupportTicket();

  if (!isOpen) return null;

  const faqs = [
    {
      q: 'HOW DO PARENTAL & TEEN CONTROLS WORK?',
      a: 'In the Creator Dashboard under Parental & Teen Controls, guardians can set an age tier: Under 13 (COPPA Safe Mode with G-only content and locked uploads/purchases), Teen 13–17 (PG-13 / Teen (T) ceiling with locked paid tiers and boosts), or 18+ Unrestricted. Guardians can also add a Parent/Guardian email, toggle upload or purchase locks ($15–$75/mo), and protect all settings behind a 4-digit Parent PIN.',
    },
    {
      q: 'WHAT IF A GUARDIAN FORGETS THEIR 4-DIGIT PARENT PIN?',
      a: 'To protect youth accounts from unauthorized bypasses, a forgotten 4-digit Parent PIN requires guardian verification. Open the Contact Support tab, choose "Parental & Teen Controls / PIN", and submit a request using your registered Parent/Guardian email address.',
    },
    {
      q: 'WHAT IS PROJECT-APEX?',
      a: 'Project-Apex is an elite web-based AI film festival and virtual artist ecosystem. Creators can publish drops, compete in live battle arenas, climb global leaderboards, and utilize our AI Studio Prompt Generator.',
    },
    {
      q: 'HOW DOES THE $15 QUICK BOOST WORK?',
      a: 'The $15 Quick Boost gives an existing or newly published drop an immediate visibility nudge across the feed and battle/chart surfaces via Stripe checkout.',
    },
    {
      q: 'HOW DOES THE $25 FEATURED SPOTLIGHT BOOST WORK?',
      a: 'The $25 featured film boost via Stripe checkout instantly pins your drop to the homepage spotlight rotation and grants priority visibility across community feeds.',
    },
    {
      q: 'WHAT IS INCLUDED IN THE $75 PRO PASS?',
      a: 'The $75/mo Pro Pass grants unlimited AI movie hosting, priority rendering infrastructure, high-speed streaming bandwidth, and automatic entry into all championship tournament brackets.',
    },
    {
      q: 'WHAT SEPARATES THE $75 PRO PASS FROM THE $15 QUICK BOOST & $25 FEATURED SPOTLIGHT?',
      a: 'The $15 Quick Boost and $25 Featured Spotlight are one-time per-drop boosts that give extra feed visibility or pin a track/film to the homepage rotation. In contrast, the $75/mo Pro Pass is a monthly subscription granting unlimited AI movie hosting, priority rendering infrastructure, high-speed streaming bandwidth, and automatic entry into all championship tournament brackets.',
    },
    {
      q: 'WHY ARE AI MOVIES RESTRICTED TO PAID TIERS ($15 / $25 / $75)?',
      a: 'Long-form AI cinematic movies require dedicated rendering infrastructure, high-speed streaming bandwidth, and priority homepage spotlight pinning. Therefore, the Standard ($0) free tier is reserved for audio tracks, shorts, and community ballots, while AI Movies and boosts utilize our $15 Quick Boost, $25 Featured Spotlight, or $75/mo Pro Pass tiers.',
    },
    {
      q: 'HOW DO I DEPLOY A VIRTUAL DROP?',
      a: "Click 'Upload Drop' in the top header or studio hero button, enter your track details and genre (AI Movies require paid tiers), and publish directly to the live platform stream.",
    },
    {
      q: 'HOW DOES THE LEADERBOARD & BATTLE ARENA WORK?',
      a: 'Creators enter head-to-head AI battles and accumulate upvotes from community voting rounds. The next major tournament bracket and voting window opens on January 1, 2027.',
    },
    {
      q: 'HOW DO I SAVE MY CREATOR PROFILE?',
      a: "In your Creator Dashboard, fill out your Virtual Artist Moniker and Home Region in the Creator Profile box, then click 'Save Identity' to securely persist your changes to the Supabase database.",
    },
  ];

  const filteredFaqs = faqs.filter(
    (f) =>
      f.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.a.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleTicketSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void submitTicket({
      name: ticketName,
      email: ticketEmail,
      category: ticketCategory,
      message: ticketMessage,
    });
  };

  const openParentalTicket = () => {
    setTicketCategory('Parental & Teen Controls / PIN');
    setTicketSubmitted(false);
    setActiveTab('ticket');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] flex flex-col">
        <button
          type="button"
          onClick={() => {
            onClose();
            setTicketSubmitted(false);
          }}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-all cursor-pointer z-10"
          aria-label="Close help desk"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-4 border-b border-slate-800 pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black uppercase text-white tracking-wider">
                Project-Apex Help Desk & Pricing Guide
              </h3>
              <p className="text-[11px] text-slate-400">
                Explore platform rules, parental & teen controls, pricing tiers, or open a support ticket.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('faq')}
              className={`flex-1 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'faq'
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" /> Pricing & FAQs
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ticket')}
              className={`flex-1 py-2 rounded-lg text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'ticket'
                  ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" /> Contact Support
            </button>
          </div>
        </div>

        <div role="status" className={ticketSubmitted ? 'shrink-0 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm font-semibold text-emerald-200' : 'sr-only'}>
          {ticketSubmitted && 'Ticket saved in the support queue.'}
        </div>

        <div className="overflow-y-auto pr-1 space-y-4 flex-1">
          {activeTab === 'faq' ? (
            <div className="space-y-4">
              <HelpDeskAssistant
                onEscalate={(category) => {
                  setTicketCategory(category);
                  setTicketSubmitted(false);
                  setActiveTab('ticket');
                }}
              />
              {/* Parental & Teen Controls Quick-Guide */}
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span className="text-xs font-black uppercase tracking-wider">
                      Parental & Teen Controls Quick-Guide
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={openParentalTicket}
                    className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-300 hover:text-white underline cursor-pointer"
                  >
                    <Lock className="w-3 h-3" /> Need a Parent PIN Reset?
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-1">
                    <div className="text-[10px] font-black uppercase text-emerald-400">
                      Under 13 (COPPA Safe)
                    </div>
                    <p className="text-[10px] text-slate-300 leading-relaxed">
                      General (All Ages) content only, with uploads and paid purchases locked.
                    </p>
                  </div>
                  <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-1">
                    <div className="text-[10px] font-black uppercase text-amber-400">
                      Teen (13–17)
                    </div>
                    <p className="text-[10px] text-slate-300 leading-relaxed">
                      Up to Teen (T) / PG-13 ceiling with paid tier boosts ($15–$75) locked by guardian.
                    </p>
                  </div>
                  <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-1">
                    <div className="text-[10px] font-black uppercase text-rose-400">
                      18+ & 4-Digit PIN
                    </div>
                    <p className="text-[10px] text-slate-300 leading-relaxed">
                      Full catalog access; all dashboard safety & spend locks protected by a 4-digit Parent PIN.
                    </p>
                  </div>
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search questions, parental controls, or pricing rules..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-center space-y-1">
                  <span className="text-[10px] font-black uppercase text-slate-400">Standard Tier</span>
                  <div className="text-lg font-black text-white">
                    $0 <span className="text-[10px] text-slate-500">Free</span>
                  </div>
                  <p className="text-[10px] text-slate-400">Audio tracks, shorts & community ballots.</p>
                </div>
                <div className="bg-slate-950 border border-emerald-500/40 rounded-2xl p-4 text-center space-y-1">
                  <span className="text-[10px] font-black uppercase text-emerald-400">Quick Boost</span>
                  <div className="text-lg font-black text-white">
                    $15 <span className="text-[10px] text-slate-500">/ drop</span>
                  </div>
                  <p className="text-[10px] text-slate-400">Instant feed nudge & chart visibility.</p>
                </div>
                <div className="bg-slate-950 border border-amber-500/40 rounded-2xl p-4 text-center space-y-1 relative overflow-hidden">
                  <div className="absolute top-0 right-0 bg-amber-500 text-slate-950 text-[8px] font-black px-2 py-0.5 rounded-bl-lg uppercase">
                    Popular
                  </div>
                  <span className="text-[10px] font-black uppercase text-amber-400">Featured Spotlight</span>
                  <div className="text-lg font-black text-white">
                    $25 <span className="text-[10px] text-slate-500">/ drop</span>
                  </div>
                  <p className="text-[10px] text-slate-400">Instant homepage pinning & priority feed.</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 text-center space-y-1">
                  <span className="text-[10px] font-black uppercase text-purple-400">Pro Pass</span>
                  <div className="text-lg font-black text-white">
                    $75 <span className="text-[10px] text-slate-500">/ mo</span>
                  </div>
                  <p className="text-[10px] text-slate-400">Unlimited AI movie hosting & tournament entry.</p>
                </div>
              </div>

              <div className="space-y-3 pt-1">
                {filteredFaqs.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">No matching questions found.</p>
                ) : (
                  filteredFaqs.map((faq, index) => {
                    const isOpen = openFaq === index;
                    return (
                      <div
                        key={index}
                        className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-sm"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : index)}
                          className="w-full flex items-center justify-between p-4 text-left font-black text-xs text-white uppercase tracking-wide hover:text-amber-400 transition-colors cursor-pointer"
                        >
                          <span>{faq.q}</span>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-amber-400 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                        </button>
                        {isOpen && (
                          <div className="px-4 pb-4 text-xs text-slate-400 leading-relaxed border-t border-slate-800 pt-3">
                            {faq.a}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            <div>
              {ticketSubmitted ? (
                <div className="bg-slate-950 border border-emerald-500/30 rounded-2xl p-8 text-center space-y-4">
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    We have received your inquiry, <strong className="text-white">{ticketName}</strong>. Our support
                    team can reply to <strong className="text-amber-400">{ticketEmail}</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setTicketSubmitted(false);
                      onClose();
                    }}
                    className="bg-slate-800 hover:bg-slate-700 text-white font-bold px-5 py-2.5 rounded-xl text-xs uppercase cursor-pointer transition-all"
                  >
                    Close Window
                  </button>
                </div>
              ) : (
                <form onSubmit={handleTicketSubmit} className="space-y-4">
                  {ticketError && <p role="alert" className="text-xs text-rose-300">{ticketError}</p>}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase text-slate-400">Your Name / Moniker</label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        placeholder="King Ducko"
                        value={ticketName}
                        onChange={(e) => setTicketName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase text-slate-400">Email Address</label>
                      <input
                        type="email"
                        required
                        maxLength={254}
                        placeholder="creator@projectapex.ai"
                        value={ticketEmail}
                        onChange={(e) => setTicketEmail(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400">Inquiry Category</label>
                    <select
                      required
                      value={ticketCategory}
                      onChange={(e) => setTicketCategory(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value="" disabled>Choose a category</option>
                      <option value="Parental & Teen Controls / PIN" className="bg-slate-900 text-white py-2">
                        Parental & Teen Controls / PIN
                      </option>
                      <option value="Billing & Stripe Tiers ($15 / $25 / $75)" className="bg-slate-900 text-white py-2">
                        Billing & Stripe Tiers ($15 / $25 / $75)
                      </option>
                      <option value="AI Movie Submission Rules" className="bg-slate-900 text-white py-2">
                        AI Movie Submission Rules
                      </option>
                      <option value="Leaderboard & Battle Arena" className="bg-slate-900 text-white py-2">
                        Leaderboard & Battle Arena
                      </option>
                      <option value="Supabase Profile & Account" className="bg-slate-900 text-white py-2">
                        Supabase Profile & Account
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400">Message</label>
                    <textarea
                      rows={4}
                      required
                      maxLength={5000}
                      placeholder="Describe your issue, parental safety request, or billing question in detail..."
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-amber-500 resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={ticketSubmitting}
                    className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-3.5 rounded-xl text-xs uppercase tracking-wider cursor-pointer transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                  >
                    <Send className="w-4 h-4" /> {ticketSubmitting ? 'Saving ticket…' : 'Submit Support Ticket'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MediaPreviewModal({ drop, onClose }: { drop: Drop | null; onClose: () => void }) {
  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const mediaRef = useRef<HTMLAudioElement | HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [mediaError, setMediaError] = useState(false);

  const isImageUrl = Boolean(drop?.video_url?.match(/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i));
  const hasMedia = Boolean(drop?.video_url && !isImageUrl);
  const streamSrc = drop && hasMedia ? `/api/stream/${encodeURIComponent(drop.id)}` : '';
  const isAudioFile = Boolean(drop?.video_url?.match(/\.(mp3|wav|m4a|aac|ogg)(\?.*)?$/i));

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setMediaError(false);

    const el = mediaRef.current;
    if (!el || !streamSrc) return;

    void el
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));

    return () => {
      el.pause();
    };
  }, [drop?.id, streamSrc]);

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

  if (!drop) return null;

  const creatorHref = drop.userId
    ? `/creator?id=${encodeURIComponent(drop.userId)}`
    : `/creator?name=${encodeURIComponent(drop.artist)}`;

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
    void exitActiveFullscreen().catch(() => {});
    setIsFullscreen(false);
    onClose();
  };

  const togglePlay = () => {
    const el = mediaRef.current;
    if (!el || mediaError) return;
    if (el.paused) {
      void el.play().catch(() => setMediaError(true));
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

      setIsFullscreen((prev) => !prev);
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in">
      <div
        onContextMenu={blockAction}
        onDragStart={blockAction}
        className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 select-none"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Play className="w-4 h-4 fill-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white uppercase truncate">{drop.title}</h3>
              <p className="text-[11px] text-slate-400 truncate">
                By{' '}
                <Link href={creatorHref} onClick={handleClose} className="text-amber-400 hover:underline font-bold">
                  {drop.artist}
                </Link>{' '}
                • <span className="text-amber-400">{drop.genre}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="h-8 px-2.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-400 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer"
              title={isFullscreen ? 'Exit Fullscreen' : 'Full Screen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Full Screen'}
            >
              {isFullscreen ? (
                <>
                  <Minimize className="w-3.5 h-3.5" />
                  <span>Exit</span>
                </>
              ) : (
                <>
                  <Maximize className="w-3.5 h-3.5" />
                  <span>Full Screen</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleClose}
              className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-all cursor-pointer"
              aria-label="Close stream player"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={playerContainerRef}
          className={
            isFullscreen
              ? 'w-full h-full bg-slate-950 flex flex-col items-center justify-between p-4 sm:p-8 overflow-hidden relative'
              : 'w-full h-64 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-between p-4 overflow-hidden relative'
          }
        >
          <div className="w-full flex items-center justify-between z-20">
            <span className="bg-slate-900/90 border border-amber-500/30 px-2.5 py-0.5 rounded text-[9px] font-mono text-amber-400">
              PROTECTED STREAM
            </span>

            {isFullscreen && (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-amber-400 px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Minimize className="w-3.5 h-3.5" />
                <span>Exit Fullscreen</span>
              </button>
            )}
          </div>

          {hasMedia && mediaError ? (
            <div className="my-auto text-center space-y-2 z-10">
              <p className="text-xs font-bold text-rose-400">Stream unavailable or format not supported.</p>
              {drop.artworkUrl && (
                <img
                  src={drop.artworkUrl}
                  alt={drop.title}
                  draggable={false}
                  className={
                    isFullscreen
                      ? 'max-h-[65vh] mx-auto rounded-lg object-contain pointer-events-none'
                      : 'max-h-36 mx-auto rounded-lg object-contain pointer-events-none'
                  }
                />
              )}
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
              <div className="space-y-3 text-center my-auto z-10 flex flex-col items-center">
                {drop.artworkUrl ? (
                  <img
                    src={drop.artworkUrl}
                    alt={drop.title}
                    draggable={false}
                    className={`rounded-2xl object-cover border-2 border-amber-400/70 shadow-xl shadow-amber-500/20 pointer-events-none transition-transform ${
                      isFullscreen ? 'w-56 h-56 sm:w-72 sm:h-72' : 'w-24 h-24'
                    } ${isPlaying ? 'scale-105' : ''}`}
                  />
                ) : (
                  <div className="w-14 h-14 mx-auto rounded-full bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/30">
                    <Flame className={`w-7 h-7 text-amber-400 ${isPlaying ? 'animate-bounce' : ''}`} />
                  </div>
                )}
                <h4 className="text-xs font-black text-white uppercase">{drop.title}</h4>
              </div>
            </>
          ) : hasMedia ? (
            <video
              ref={(node) => {
                mediaRef.current = node;
              }}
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
                setMediaError(true);
              }}
              className="w-full flex-1 min-h-0 object-contain cursor-pointer my-1"
            />
          ) : drop.artworkUrl ? (
            <img
              src={drop.artworkUrl}
              alt={drop.title}
              draggable={false}
              className="w-full flex-1 min-h-0 object-contain my-auto pointer-events-none"
            />
          ) : (
            <Disc className="w-16 h-16 text-amber-400/40 animate-spin-slow my-auto" />
          )}

          {hasMedia && !mediaError && (
            <div className="w-full max-w-4xl bg-slate-900/95 border border-slate-800 rounded-xl px-3 py-2 flex items-center gap-3 z-20">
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
                aria-label="Seek stream"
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
                {isFullscreen ? (
                  <Minimize className="w-3.5 h-3.5" />
                ) : (
                  <Maximize className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Partner AI Tool Strip for Shared & Previewed Drops */}
        <div className="bg-slate-950/90 border border-cyan-500/25 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="space-y-0.5">
            <span className="text-[9px] font-mono uppercase tracking-widest text-cyan-400 font-bold block">
              AI Studio Partner Tools
            </span>
            <p className="text-[11px] text-slate-300">
              Make drops like <span className="text-amber-400 font-bold">{drop.artist}</span>:
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {SHARED_PARTNER_TOOLS.map((tool) => (
              <a
                key={tool.id}
                href={`/out?tool=${encodeURIComponent(tool.id)}&label=${encodeURIComponent('Shared Drop Preview')}&creator=${encodeURIComponent(drop.artist)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-cyan-500/40 text-[10px] font-black uppercase tracking-wider text-cyan-300 transition-colors"
              >
                <span>{tool.label}</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

type Drop = {
  id: string;
  userId?: string;
  title: string;
  artist: string;
  genre: string;
  region: string;
  plays: string;
  likes: string;
  badge: string;
  artworkUrl: string;
  video_url?: string;
  description?: string;
  imageBg: string;
  tier?: string;
};

const INITIAL_DROPS: Drop[] = [];

function mapFilmToDrop(film: any, index = 0): Drop {
  return {
    id: String(film.id),
    userId: film.user_id ? String(film.user_id) : undefined,
    title: film.title || 'Untitled Drop',
    artist: film.artist_name || film.creator_name || 'Apex Creator',
    genre: film.genre || 'Cyber Rap',
    region: 'Virtual Realm',
    plays: '—',
    likes: String(film.upvotes || 0),
    badge: film.tier === 'boost' ? 'Boosted ($15)' : film.is_featured ? 'Featured' : 'New Drop',
    artworkUrl: film.artwork_url || '',
    video_url: film.video_url || '',
    description: film.description || '',
    tier: film.tier,
    imageBg: index % 2 === 0 ? 'from-amber-500/20 to-orange-600/30' : 'from-purple-500/20 to-indigo-600/30',
  };
}

// Each card owns its media element; playback is coordinated by the homepage.
function InlineDropPlayer({
  drop,
  expanded,
  onExpand,
  onCollapse,
  onPlaybackStart,
}: {
  drop: Drop;
  expanded: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  onPlaybackStart: (media: HTMLMediaElement) => void;
}) {
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [loop, setLoop] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  const [activated, setActivated] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const source = drop.video_url?.split(/[?#]/)[0].toLowerCase() || '';
  const hasMedia = Boolean(source && !/\.(png|jpe?g|webp|gif|svg|avif|bmp)$/.test(source));
  const isAudio = /\.(aac|aif|aiff|flac|m4a|mp3|oga|ogg|opus|wav|weba)$/.test(source);
  const streamSrc = hasMedia ? `/api/stream/${encodeURIComponent(drop.id)}` : undefined;

  useEffect(() => {
    const media = mediaRef.current;
    return () => { media?.pause(); };
  }, []);

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === panelRef.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  const seek = (seconds: number) => {
    const media = mediaRef.current;
    if (!media || !Number.isFinite(media.duration) || media.duration <= 0) return;
    media.currentTime = Math.min(Math.max(0, seconds), media.duration);
    setPosition(media.currentTime);
  };

  const toggleMute = () => {
    const media = mediaRef.current;
    if (!media) return;
    if (!media.muted && media.volume === 0) media.volume = 1;
    else media.muted = !media.muted;
    setMuted(media.muted);
    setVolume(media.volume);
  };

  const changeVolume = (value: number) => {
    const media = mediaRef.current;
    if (!media) return;
    media.volume = value;
    media.muted = value === 0;
    setVolume(media.volume);
    setMuted(media.muted);
  };

  const toggleFullscreen = async () => {
    setFullscreenError(false);
    try {
      if (document.fullscreenElement === panelRef.current) {
        await document.exitFullscreen();
        return;
      }
      if (panelRef.current?.requestFullscreen) {
        await panelRef.current.requestFullscreen();
        return;
      }
    } catch { /* Native video fullscreen is the fallback on mobile Safari. */ }
    const video = mediaRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    try {
      if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
        return;
      }
    } catch { /* Report unsupported fullscreen without interrupting playback. */ }
    setFullscreenError(true);
  };

  const togglePlay = () => {
    const media = mediaRef.current;
    if (!media || !streamSrc) return;
    onExpand();
    if (!media.paused && !mediaError) {
      media.pause();
      return;
    }
    setActivated(true);
    setMediaError(false);
    setBuffering(true);
    if (media.ended) media.currentTime = 0;
    if (media.error) media.load();
    // Start in the tap handler, rather than an effect, for mobile autoplay policies.
    onPlaybackStart(media);
    void media.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setMediaError(true);
      setIsPlaying(false);
      setBuffering(false);
    });
  };

  const mediaProps = {
    src: streamSrc,
    preload: 'none' as const,
    controlsList: 'nodownload noremoteplayback',
    disableRemotePlayback: true,
    onLoadedMetadata: (event: React.SyntheticEvent<HTMLMediaElement>) => {
      const value = event.currentTarget.duration;
      setDuration(Number.isFinite(value) && value > 0 ? value : 0);
    },
    onDurationChange: (event: React.SyntheticEvent<HTMLMediaElement>) => {
      const value = event.currentTarget.duration;
      setDuration(Number.isFinite(value) && value > 0 ? value : 0);
    },
    onTimeUpdate: (event: React.SyntheticEvent<HTMLMediaElement>) => setPosition(event.currentTarget.currentTime),
    onPlaying: () => setBuffering(false),
    onWaiting: () => setBuffering(true),
    onVolumeChange: (event: React.SyntheticEvent<HTMLMediaElement>) => {
      setVolume(event.currentTarget.volume);
      setMuted(event.currentTarget.muted);
    },
    onPlay: (event: React.SyntheticEvent<HTMLMediaElement>) => {
      if (event.currentTarget.paused) return;
      onPlaybackStart(event.currentTarget);
      setIsPlaying(true);
      setMediaError(false);
    },
    onPause: () => { setIsPlaying(false); setBuffering(false); },
    onEnded: () => { setIsPlaying(false); setBuffering(false); },
    onError: () => {
      setIsPlaying(false);
      setBuffering(false);
      setMediaError(true);
    },
  };
  const showControls = expanded || fullscreen;
  const showArtwork = !hasMedia || isAudio || !activated || mediaError || (!showControls && !isPlaying);

  return (
    <div ref={panelRef} data-inline-player={drop.id} className={`space-y-2 bg-slate-950 rounded-xl overflow-hidden ${fullscreen ? "w-full h-full flex flex-col justify-center p-3" : ""}`}>
      <div className={`w-full ${fullscreen ? 'flex-1 min-h-0' : 'h-52'} rounded-xl bg-slate-950 border border-slate-800 relative flex items-center justify-center overflow-hidden`}>
        {showArtwork && (drop.artworkUrl ? (
          <img
            src={drop.artworkUrl}
            alt={drop.title}
            draggable={false}
            className="w-full h-full object-contain bg-slate-950 pointer-events-none"
          />
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${drop.imageBg} flex items-center justify-center`}>
            <Disc className="w-10 h-10 text-amber-400/40 animate-spin-slow" />
          </div>
        ))}
        {hasMedia && !isAudio && (
          <video
            {...mediaProps}
            ref={(element) => { mediaRef.current = element; }}
            aria-label={`Video player for ${drop.title}`}
            poster={drop.artworkUrl || undefined}
            playsInline
            disablePictureInPicture
            controls={false}
            className={`absolute inset-0 w-full h-full object-contain bg-black ${showArtwork ? 'invisible' : ''}`}
          />
        )}
        {hasMedia && !showControls && (
          isPlaying ? (
            <button
              type="button"
              onClick={onExpand}
              aria-label={`Show controls for ${drop.title}`}
              className="absolute bottom-3 right-3 min-h-11 px-3 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-2 font-bold text-xs shadow-lg shadow-black/70 z-20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              <SlidersHorizontal className="w-4 h-4" /> Controls
            </button>
          ) : (
            <button
              type="button"
              onClick={togglePlay}
              aria-label={`${mediaError ? 'Retry' : 'Play'} ${drop.title}`}
              className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg shadow-black/70 ring-2 ring-white/30 cursor-pointer z-20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
            >
              <Play className="w-6 h-6 fill-slate-950 ml-0.5" />
            </button>
          )
        )}
        {showArtwork && (
          <span className="absolute top-2.5 left-2.5 bg-slate-950/80 border border-slate-800 text-amber-400 text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider z-10">
            {drop.badge}
          </span>
        )}
      </div>
      {hasMedia && isAudio && (
        <audio
          {...mediaProps}
          ref={(element) => { mediaRef.current = element; }}
          aria-label={`Audio player for ${drop.title}`}
          controls={false}
          loop={loop}
          className="hidden"
        />
      )}
      {hasMedia && showControls && (
        <div className="p-2 sm:p-3 border border-slate-800 rounded-xl bg-slate-900 space-y-1.5 shrink-0">
          {!fullscreen && (
            <div className="flex justify-end">
              <button type="button" onClick={onCollapse} aria-label={`Hide controls for ${drop.title}`}
                className="flex items-center gap-1 min-h-10 px-2 rounded-lg text-xs text-slate-300 hover:text-amber-400 hover:bg-slate-800">
                <ChevronUp className="w-4 h-4" /> Hide controls
              </button>
            </div>
          )}
          <input type="range" aria-label={`Seek ${drop.title}`} min={0} max={duration || 1} step={0.1}
            value={Math.min(position, duration || 1)} disabled={!duration || mediaError}
            onChange={(event) => seek(Number(event.target.value))}
            className="w-full min-h-8 accent-amber-400 cursor-pointer disabled:opacity-40" />
          <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
            <span>{formatTime(position)}</span>
            <span>{buffering && isPlaying ? 'Buffering…' : formatTime(duration)}</span>
          </div>
          <div className="flex items-center justify-center gap-2">
            <button type="button" disabled={!duration || mediaError} aria-label={`Back 10 seconds ${drop.title}`}
              onClick={() => seek((mediaRef.current?.currentTime || 0) - 10)}
              className="flex flex-col items-center justify-center w-11 h-11 rounded-lg text-amber-400 hover:bg-slate-800 disabled:opacity-30">
              <RotateCcw className="w-4 h-4" /><span className="text-[10px] font-bold">10s</span>
            </button>
            <button type="button" onClick={togglePlay} aria-label={`${mediaError ? 'Retry' : isPlaying ? 'Pause' : 'Play'} ${drop.title}`}
              className="w-12 h-12 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-full flex justify-center items-center shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400">
              {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
            </button>
            <button type="button" disabled={!duration || mediaError} aria-label={`Forward 10 seconds ${drop.title}`}
              onClick={() => seek((mediaRef.current?.currentTime || 0) + 10)}
              className="flex flex-col items-center justify-center w-11 h-11 rounded-lg text-amber-400 hover:bg-slate-800 disabled:opacity-30">
              <RotateCw className="w-4 h-4" /><span className="text-[10px] font-bold">10s</span>
            </button>
          </div>
          <div className="flex items-center justify-between gap-1">
            <button type="button" onClick={toggleMute} aria-label={`${muted || !volume ? 'Unmute' : 'Mute'} ${drop.title}`}
              className="min-w-11 min-h-11 rounded-lg text-amber-400 flex items-center justify-center hover:bg-slate-800">
              {muted || !volume ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <input type="range" aria-label={`Volume ${drop.title}`} min={0} max={1} step={0.05}
              value={muted ? 0 : volume} onChange={(event) => changeVolume(Number(event.target.value))}
              className="min-w-0 flex-1 accent-amber-400 min-h-8 cursor-pointer" />
            {isAudio ? (
              <button type="button" aria-pressed={loop} aria-label={`Repeat ${drop.title}`}
                onClick={() => setLoop((previous) => !previous)}
                className={`min-w-11 min-h-11 rounded-lg flex items-center justify-center ${loop ? 'bg-amber-500 text-slate-950' : 'text-amber-400 hover:bg-slate-800'}`}>
                <Repeat className="w-5 h-5" />
              </button>
            ) : (
              <>
                <select value={speed} aria-label={`Playback speed ${drop.title}`}
                  onChange={(event) => { const rate = Number(event.target.value); if (mediaRef.current) mediaRef.current.playbackRate = rate; setSpeed(rate); }}
                  className="bg-slate-950 text-amber-400 rounded-lg font-bold text-xs min-h-11 px-1 border border-slate-700">
                  {[0.75, 1, 1.25, 1.5, 2].map((rate) => <option key={rate} value={rate}>{rate}x</option>)}
                </select>
                <button type="button" aria-label={`${fullscreen ? 'Exit fullscreen' : 'Fullscreen'} ${drop.title}`}
                  onClick={() => void toggleFullscreen()}
                  className="min-w-11 min-h-11 rounded-lg flex items-center justify-center text-amber-400 hover:bg-slate-800">
                  {fullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
                </button>
              </>
            )}
          </div>
          {fullscreenError && <p role="status" className="text-xs text-slate-400">Fullscreen is unavailable in this browser.</p>}
        </div>
      )}
      {!hasMedia && <p className="text-xs text-slate-400">No playable media attached.</p>}
      {mediaError && <p role="alert" className="text-xs text-rose-300">Unable to play this stream. Tap retry to try again.</p>}
    </div>
  );
}

export default function HomePage() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const radio = useRadio();
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [playingDrop, setPlayingDrop] = useState<Drop | null>(null);
  const isLoggedIn = Boolean(user);
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [drops, setDrops] = useState<Drop[]>(INITIAL_DROPS);
  const [searchQuery, setSearchQuery] = useState('');
  const [sharedFilmId, setSharedFilmId] = useState<string | null>(null);

  const activeInlineMedia = useRef<HTMLMediaElement | null>(null);
  const [expandedDropId, setExpandedDropId] = useState<string | null>(null);
  const pauseRadio = radio.pause;

  const handleInlinePlayback = (media: HTMLMediaElement) => {
    if (activeInlineMedia.current !== media) activeInlineMedia.current?.pause();
    activeInlineMedia.current = media;
    pauseRadio();
  };

  useEffect(() => {
    if (radio.isPlaying || playingDrop) activeInlineMedia.current?.pause();
  }, [radio.isPlaying, playingDrop]);

  // Collapse on completed clicks (not pointerdown, which could shift the target
  // before the next card receives its click). Keep playback separate from UI.
  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || document.fullscreenElement) return;
      const targetId = event.target.closest('[data-inline-player]')?.getAttribute('data-inline-player');
      setExpandedDropId((current) => current && current !== targetId ? null : current);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement) setExpandedDropId(null);
    };
    document.addEventListener('click', onOutsideClick, true);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('click', onOutsideClick, true);
      document.removeEventListener('keydown', onEscape);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('help') === '1') setIsSupportOpen(true);
    const paramFilmId = params.get('filmId');
    if (paramFilmId) {
      setSharedFilmId(paramFilmId);
    }
  }, []);

  const scrollGenres = (direction: 'left' | 'right') => {
    const container = document.getElementById('genres-scroll-container');
    if (container) {
      const scrollAmount = direction === 'left' ? -250 : 250;
      container.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (!supabaseConfigured) return;

    let active = true;
    const loadFilms = async () => {
      const { data, error } = await supabase
        .from('films')
        .select('*')
        .order('id', { ascending: false })
        .limit(24);

      if (error) {
        console.error('Could not load Project Apex drops:', error.message);
        return;
      }

      if (active && data) {
        const mapped = data.map((film, index) => mapFilmToDrop(film, index));
        setDrops(mapped);

        if (sharedFilmId) {
          const matched = mapped.find((d) => String(d.id) === String(sharedFilmId));
          if (matched) {
            pauseRadio();
            setPlayingDrop(matched);
          } else {
            const { data: singleFilm } = await supabase
              .from('films')
              .select('*')
              .eq('id', sharedFilmId)
              .maybeSingle();

            if (active && singleFilm) {
              const singleDrop = mapFilmToDrop(singleFilm, 0);
              setDrops((prev) =>
                prev.some((item) => item.id === singleDrop.id) ? prev : [singleDrop, ...prev]
              );
              pauseRadio();
              setPlayingDrop(singleDrop);
            }
          }
        }
      }
    };

    const refreshAfterSubmit = () => {
      void loadFilms();
    };
    void loadFilms();
    window.addEventListener('apex-film-added', refreshAfterSubmit);

    const channel = supabase
      .channel('public:films:homepage')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'films' },
        (payload) => {
          if (payload.eventType === 'UPDATE') {
            setDrops((prev) =>
              prev.map((d) =>
                String(d.id) === String(payload.new.id) ? { ...d, likes: String(payload.new.upvotes || 0) } : d
              )
            );
          } else if (payload.eventType === 'INSERT') {
            void loadFilms();
          } else if (payload.eventType === 'DELETE') {
            setDrops((prev) => prev.filter((d) => String(d.id) !== String(payload.old.id)));
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      window.removeEventListener('apex-film-added', refreshAfterSubmit);
      void supabase.removeChannel(channel);
    };
  }, [sharedFilmId, pauseRadio]);

  const handleAuthAction = () => {
    setMobileMenuOpen(false);
    if (isLoggedIn) {
      void signOut();
    } else {
      setIsAuthOpen(true);
    }
  };

  const handleProtectedAction = (path: string) => {
    setMobileMenuOpen(false);
    if (!isLoggedIn) {
      setIsAuthOpen(true);
    } else {
      router.push(path);
    }
  };

  const handleVoteClick = async (e: React.MouseEvent, filmId: string) => {
    e.stopPropagation();

    if (!isLoggedIn) {
      setIsAuthOpen(true);
      return;
    }

    const targetDrop = drops.find((d) => d.id === filmId);
    if (!targetDrop) return;

    const currentVotes = parseInt(targetDrop.likes) || 0;
    const res = await submitVote(filmId, currentVotes);

    if (res.success && res.newUpvotes !== undefined) {
      setDrops((prevDrops) =>
        prevDrops.map((drop) => (drop.id === filmId ? { ...drop, likes: String(res.newUpvotes!) } : drop))
      );
    } else {
      alert(res.message || 'Already voted or error voting.');
    }
  };

  const blockAction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const filteredDrops = drops.filter((drop) => {
    const matchesGenre = selectedGenre === 'All' || drop.genre.toLowerCase() === selectedGenre.toLowerCase();
    const matchesSearch =
      drop.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      drop.artist.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesGenre && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-amber-500 selection:text-slate-950 pt-24 sm:pt-28 overflow-x-hidden">
      <header className="fixed top-0 left-0 right-0 z-50 bg-slate-950/90 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-amber-500/20 group-hover:scale-105 transition-transform">
              <Film className="w-4 h-4" />
            </div>
            <span className="text-base font-black tracking-wider text-white uppercase">
              PROJECT-<span className="text-amber-400">APEX</span>
            </span>
          </Link>

          <nav
            id="home-navigation"
            aria-label="Main navigation"
            className={`${mobileMenuOpen ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col items-start gap-4 border-b border-slate-800 bg-slate-950 px-4 py-5 text-[11px] font-bold uppercase tracking-wider text-slate-300 md:static md:flex md:flex-row md:items-center md:gap-5 md:border-0 md:bg-transparent md:p-0`}
          >
            <Link href="/" onClick={() => setMobileMenuOpen(false)} className="text-amber-400">
              Explore
            </Link>
            <Link href="/battles" className="hover:text-amber-400 transition-colors flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-400" /> Battle Arena
            </Link>
            <Link href="/leaderboard" className="hover:text-amber-400 transition-colors flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-amber-400" /> Leaderboard
            </Link>
            <Link href="/awards" className="hover:text-amber-400 transition-colors flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Awards
            </Link>
            <button
              type="button"
              onClick={() => handleProtectedAction('/dashboard')}
              className="hover:text-amber-400 transition-colors flex items-center gap-1.5 uppercase cursor-pointer bg-transparent border-none text-[11px] font-bold text-slate-300 p-0"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-amber-400" /> Dashboard
            </button>
            <button type="button" onClick={()=>{setMobileMenuOpen(false);setIsSupportOpen(true);}} className="md:hidden text-amber-400 font-bold">Help Desk</button>
            <button type="button" onClick={()=>{setMobileMenuOpen(false);handleProtectedAction('/dashboard#creator-profile');}} className="md:hidden text-amber-400 font-bold">Creator Profile</button>
            <button
              type="button"
              onClick={() => handleProtectedAction('/creator')}
              className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Upload Drop
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              aria-controls="home-navigation"
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-slate-200 hover:text-amber-400 md:hidden"
            >
              {mobileMenuOpen ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={handleAuthAction}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black px-3.5 py-1.5 rounded-lg text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
            >
              {isLoggedIn ? 'Sign Out' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <div className="bg-slate-900/95 border-b border-amber-500/40 overflow-hidden py-3 px-4 sm:px-8 relative w-screen left-1/2 -translate-x-1/2 shadow-lg shadow-amber-500/5 flex items-center">
        <style jsx>{`
          @keyframes ticker {
            0% {
              transform: translate3d(100vw, 0, 0);
            }
            100% {
              transform: translate3d(-100%, 0, 0);
            }
          }
          .animate-ticker {
            display: inline-flex;
            white-space: nowrap;
            animation: ticker 32s linear infinite;
            will-change: transform;
          }
          .animate-ticker:hover {
            animation-play-state: paused;
          }
        `}</style>

        <div className="w-full overflow-hidden whitespace-nowrap flex">
          <div className="animate-ticker flex items-center gap-12">
            <div className="flex items-center gap-2 text-amber-400 shrink-0">
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
              <Sparkles className="w-4 h-4 fill-amber-400" />
              <span className="font-black text-white text-xs uppercase tracking-widest">LIVE DROPS STREAM:</span>
            </div>

            {drops.length === 0 ? (
              <span className="text-slate-400 text-xs italic">No active live drops.</span>
            ) : (
              drops.map((d, i) => (
                <div key={`ticker-${d.id}`} className="flex items-center gap-3 border-l border-slate-800 pl-6 shrink-0">
                  <span className="text-amber-400 font-mono font-black text-xs">#{i + 1}</span>
                  <span className="text-white font-extrabold text-xs sm:text-sm">{d.title}</span>
                  <span className="text-slate-400 text-xs">by {d.artist}</span>
                  <span className="bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] font-black px-2.5 py-0.5 rounded-full">
                    {d.likes} LIKES
                  </span>
                </div>
              ))
            )}

            <button
              type="button"
              onClick={() => handleProtectedAction('/creator')}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black px-3 py-1.5 rounded-md uppercase tracking-wider shrink-0 transition-all cursor-pointer shadow-md shadow-amber-500/20 ml-2"
            >
              + Deploy Drop
            </button>
          </div>
        </div>
      </div>

      <section className="relative overflow-hidden border-b border-slate-800/80 bg-slate-950 py-12 sm:py-16 text-center">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 relative z-10">
          <div className="inline-flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/30 px-4 py-1.5 rounded-full text-[10px] font-black text-amber-400 uppercase tracking-widest shadow-lg shadow-amber-500/5">
            <Sparkles className="w-3.5 h-3.5" /> THE NEXT-GEN VIRTUAL ARTIST PLATFORM
          </div>

          <h1 className="text-4xl sm:text-6xl font-black text-white uppercase tracking-tight max-w-4xl mx-auto leading-tight">
            Deploy & Rank Your{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 to-orange-500">
              Virtual Drops
            </span>
          </h1>

          <p className="text-slate-400 max-w-2xl mx-auto text-xs sm:text-sm font-medium leading-relaxed">
            Participate in live battle arenas, compete on global leaderboards, and publish your AI-generated tracks to
            worldwide audiences.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => router.push('/leaderboard')}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black px-6 py-3 rounded-xl text-xs uppercase tracking-wider shadow-xl shadow-amber-500/20 transition-all cursor-pointer"
            >
              View Leaderboard
            </button>

            <button
              type="button"
              onClick={() => handleProtectedAction('/creator')}
              className="bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 font-bold px-6 py-3 rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
            >
              Upload Virtual Drop
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <LiveStation />
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
              <Disc className="w-4 h-4 text-amber-400" /> Explore Categories & Genres
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">Filter latest drops by standardized AI genre and style</p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search artist or title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div className="relative flex items-center group/scroll">
          <button
            type="button"
            onClick={() => scrollGenres('left')}
            className="absolute -left-2 z-10 p-1.5 rounded-full bg-slate-900/90 border border-slate-700 text-slate-300 hover:text-amber-400 hover:border-amber-500 shadow-xl transition-all cursor-pointer backdrop-blur-md"
            aria-label="Scroll left"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <div
            id="genres-scroll-container"
            className="flex items-center gap-2 overflow-x-auto py-1 px-2 scrollbar-none scroll-smooth w-full"
          >
            {PROJECT_APEX_GENRES.map((g) => {
              const active = selectedGenre === g;
              return (
                <button
                  type="button"
                  key={g}
                  onClick={() => setSelectedGenre(g)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    active
                      ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25'
                      : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white hover:border-slate-700'
                  }`}
                >
                  <Disc className="w-3.5 h-3.5" />
                  {g}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollGenres('right')}
            className="absolute -right-2 z-10 p-1.5 rounded-full bg-slate-900/90 border border-slate-700 text-slate-300 hover:text-amber-400 hover:border-amber-500 shadow-xl transition-all cursor-pointer backdrop-blur-md"
            aria-label="Scroll right"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" /> Recent Virtual Drops
          </h2>
          <span className="text-[10px] text-slate-500 font-mono uppercase">Showing {filteredDrops.length} drops</span>
        </div>

        {filteredDrops.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-4">
            <p className="text-xs text-slate-400">No active drops found in this category.</p>
            <button
              type="button"
              onClick={() => handleProtectedAction('/creator')}
              className="bg-amber-500 text-slate-950 font-black px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider cursor-pointer"
            >
              Deploy First Drop
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredDrops.map((drop) => {
              const creatorHref = drop.userId
                ? `/creator?id=${encodeURIComponent(drop.userId)}`
                : `/creator?name=${encodeURIComponent(drop.artist)}`;

              return (
                <div
                  key={drop.id}
                  onContextMenu={blockAction}
                  onDragStart={blockAction}
                  className="group bg-slate-900 border border-slate-800 hover:border-amber-500/50 rounded-2xl p-4 transition-all hover:-translate-y-1 shadow-xl relative overflow-hidden flex flex-col justify-between space-y-3 select-none"
                >
                  <InlineDropPlayer
                    key={`${drop.id}:${drop.video_url || ''}`}
                    drop={drop}
                    expanded={expandedDropId === drop.id}
                    onExpand={() => setExpandedDropId(drop.id)}
                    onCollapse={() => setExpandedDropId((current) => current === drop.id ? null : current)}
                    onPlaybackStart={handleInlinePlayback}
                  />

                  <div className="space-y-1">
                    <span className="text-[9px] font-bold text-amber-400 uppercase tracking-widest">{drop.genre}</span>
                    <h3 className="text-sm font-black text-white group-hover:text-amber-400 transition-colors line-clamp-1">
                      {drop.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <Link
                        href={creatorHref}
                        className="font-semibold text-amber-400 hover:text-amber-300 hover:underline transition-colors"
                      >
                        {drop.artist}
                      </Link>
                      <span className="text-slate-600">•</span>
                      <span className="text-slate-500">{drop.region}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => handleVoteClick(e, drop.id)}
                        className="flex items-center gap-1.5 font-mono text-xs font-black text-amber-400 hover:text-amber-300 hover:scale-105 transition-all cursor-pointer bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1 rounded-xl border border-amber-500/30 shadow-sm"
                        title="Click to Upvote Drop"
                      >
                        <ThumbsUp className="w-3.5 h-3.5 fill-amber-400" /> {drop.likes} Upvotes
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleProtectedAction(`/battles?filmId=${drop.id}`)}
                      className="text-amber-400 hover:text-amber-300 font-bold uppercase text-[9px] flex items-center gap-0.5 cursor-pointer"
                    >
                      Battle <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-gradient-to-r from-amber-500/10 via-slate-900 to-orange-500/10 border border-slate-800 rounded-3xl p-6 sm:p-8 relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 max-w-xl text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full text-[10px] font-black text-amber-400 uppercase tracking-widest">
              <Trophy className="w-3 h-3" /> LIVE BATTLE ARENA
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight">
              Test Your Virtual Track in Head-to-Head Battles
            </h2>
            <p className="text-xs text-slate-400 font-medium leading-relaxed">
              Put your AI sound up against top creator drops in live community voting rounds. Gain points, climb
              leaderboard spots, and unlock trophies.
            </p>
            <div className="pt-1">
              <Link
                href="/battles"
                className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-5 py-2.5 rounded-xl text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20"
              >
                Enter Battle Arena <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full md:w-auto">
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-center">
              <span className="block text-xl font-black text-amber-400">1,240+</span>
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Battles Fought</span>
            </div>
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-center">
              <span className="block text-xl font-black text-amber-400">350+</span>
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Virtual Artists</span>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800/80 bg-slate-950 py-8 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-3">
          <div className="flex justify-center items-center gap-2">
            <div className="w-5 h-5 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-black">
              <Film className="w-3 h-3" />
            </div>
            <span className="font-black text-slate-300 uppercase tracking-widest text-xs">PROJECT-APEX</span>
          </div>
          <div className="flex items-center justify-center gap-4 font-bold pt-1">
            <button
              type="button"
              onClick={() => setIsSupportOpen(true)}
              className="text-amber-400 hover:text-amber-300 flex items-center gap-1.5 cursor-pointer transition-colors bg-transparent border-none text-xs"
            >
              <HelpCircle className="w-3.5 h-3.5" /> Help Desk & Pricing Guide
            </button>
            <span>•</span>
            <Link href="/battles" className="hover:text-white transition-colors">
              Battle Arena
            </Link>
            <span>•</span>
            <Link href="/leaderboard" className="hover:text-white transition-colors">
              Leaderboard
            </Link>
          </div>
          <p>© {new Date().getFullYear()} Project-Apex AI Virtual Artist Ecosystem. All rights reserved.</p>
        </div>
      </footer>

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      <SupportTicketModal isOpen={isSupportOpen} onClose={() => setIsSupportOpen(false)} />
      <MediaPreviewModal drop={playingDrop} onClose={() => setPlayingDrop(null)} />
    </div>
  );
}