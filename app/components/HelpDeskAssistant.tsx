'use client';

import { useState } from 'react';

const topics = [
  {
    label: 'Sign-in & Dashboard',
    category: 'Supabase Profile & Account',
    steps: [
      'Sign in with the same method you used to create your account, then open Dashboard from the navigation menu.',
      'If you use email and password and cannot sign in, select Forgot password? on the sign-in screen.',
    ],
  },
  {
    label: 'Drop upload & playback',
    category: 'AI Movie Submission Rules',
    steps: [
      'While signed in, open Upload Drop and check the file and required fields on the form.',
      'After publishing, open Dashboard and play the drop. If it fails, tell support whether it failed during upload, publishing, or playback.',
    ],
  },
  {
    label: 'AI Studio & Pro Pass',
    category: 'Billing & Stripe Tiers ($15 / $25 / $75)',
    steps: [
      'Open AI Studio and select Build a Prompt to use the basic prompt builder. Advanced tools require Pro Pass.',
      'If you already paid, refresh while signed in to the account you used at checkout. Contact support if the tools are still locked.',
    ],
  },
  {
    label: 'Billing, charges & refunds',
    category: 'Billing & Stripe Tiers ($15 / $25 / $75)',
    steps: [
      'Check your Stripe receipt for the plan and date. For a suspected duplicate charge, refund request, or missing access, open a ticket for staff review.',
      'Include the plan and purchase date. Keep card numbers and verification codes out of the ticket.',
    ],
  },
  {
    label: 'Battle Arena & voting',
    category: 'Leaderboard & Battle Arena',
    steps: [
      'Sign in and open Battle Arena. If a vote is reported as already counted, refresh and check the displayed vote state.',
      'If a challenger or vote is missing, include the drop title and the message shown on screen in your ticket.',
    ],
  },
  {
    label: 'Parent PIN & teen controls',
    category: 'Parental & Teen Controls / PIN',
    steps: [
      'Open Creator Dashboard and look under Parental & Teen Controls.',
      'For a forgotten PIN, submit a ticket using the registered guardian email. Staff must verify the guardian before handling a reset.',
    ],
  },
  {
    label: 'Something else',
    category: '',
    steps: [
      'Open a ticket with the page you were on, what you tried, and any error shown. Leave out passwords, PINs, and payment details.',
    ],
  },
] as const;

export default function HelpDeskAssistant({ onEscalate }: { onEscalate: (category: string) => void }) {
  const [topic, setTopic] = useState<(typeof topics)[number] | null>(null);

  return (
    <section aria-label="Help Desk assistant" className="space-y-3 rounded-2xl border border-amber-500/30 bg-slate-950 p-4">
      <div>
        <h4 className="text-sm font-bold text-white">Help Desk Assistant</h4>
        <p className="mt-1 text-xs text-slate-300">Choose an issue for troubleshooting or help from our team.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {topics.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={option === topic}
            onClick={() => setTopic(option)}
            className="min-h-11 rounded-lg border border-slate-700 px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:border-amber-400 aria-pressed:border-amber-400 aria-pressed:bg-amber-500/15 aria-pressed:text-amber-200"
          >
            {option.label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {topic && (
          <div className="space-y-3 border-t border-slate-800 pt-3">
            <h5 className="text-xs font-bold text-white">{topic.label}</h5>
            <ol className="list-decimal space-y-2 pl-5 text-xs leading-relaxed text-slate-300">
              {topic.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <button
              type="button"
              onClick={() => onEscalate(topic.category)}
              className="min-h-11 rounded-lg bg-amber-500 px-4 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              Open a support ticket
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
