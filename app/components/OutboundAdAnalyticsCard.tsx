'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  MousePointerClick,
  RefreshCw,
  Sparkles,
  Users,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabaseClient';

interface OutboundClickRow {
  id: string;
  tool_id: string;
  tool_name: string;
  creator_name: string;
  link_label: string | null;
  destination_url: string | null;
  created_at: string;
}

interface ToolStat {
  toolId: string;
  toolName: string;
  clicks: number;
  lastClicked: string;
}

interface CreatorStat {
  creatorName: string;
  clicks: number;
}

export default function OutboundAdAnalyticsCard() {
  const [clicks, setClicks] = useState<OutboundClickRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setError('Sign in with an admin account to view ad analytics.');
        setLoading(false);
        return;
      }

      const res = await fetch('/api/admin/outbound-clicks', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || 'Failed to load outbound click stats.');
        setLoading(false);
        return;
      }

      setClicks(Array.isArray(payload.clicks) ? payload.clicks : []);
    } catch (err) {
      console.error('Outbound analytics fetch error:', err);
      setError('Unable to reach analytics endpoint.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  // Aggregate by AI Tool
  const toolMap = new Map<string, ToolStat>();
  for (const row of clicks) {
    const existing = toolMap.get(row.tool_id);
    if (!existing) {
      toolMap.set(row.tool_id, {
        toolId: row.tool_id,
        toolName: row.tool_name,
        clicks: 1,
        lastClicked: row.created_at,
      });
    } else {
      existing.clicks += 1;
    }
  }
  const toolStats = Array.from(toolMap.values()).sort((a, b) => b.clicks - a.clicks);

  // Aggregate by Creator
  const creatorMap = new Map<string, number>();
  for (const row of clicks) {
    const key = row.creator_name || 'Unknown Creator';
    creatorMap.set(key, (creatorMap.get(key) || 0) + 1);
  }
  const topCreators: CreatorStat[] = Array.from(creatorMap.entries())
    .map(([creatorName, count]) => ({ creatorName, clicks: count }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 5);

  const totalClicks = clicks.length;
  const clicksLast24h = clicks.filter(
    (c) => Date.now() - new Date(c.created_at).getTime() <= 24 * 60 * 60 * 1000
  ).length;

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-400">
            <Sparkles className="w-3.5 h-3.5" /> Outbound Sponsor Telemetry
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight">
            AI Tool Ad Click Performance
          </h2>
        </div>

        <button
          type="button"
          onClick={() => void loadAnalytics()}
          disabled={loading}
          className="inline-flex items-center gap-2 bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Refreshing...' : 'Refresh Stats'}
        </button>
      </div>

      {error ? (
        <div className="bg-rose-950/30 border border-rose-500/30 rounded-2xl p-4 flex items-center gap-2.5 text-xs text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-slate-400 block">
                Total Partner Clicks
              </span>
              <span className="text-2xl font-black text-amber-400 mt-1 block">
                {totalClicks}
              </span>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-slate-400 block">
                Last 24 Hours
              </span>
              <span className="text-2xl font-black text-cyan-400 mt-1 block">
                {clicksLast24h}
              </span>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4">
              <span className="text-[10px] font-mono uppercase text-slate-400 block">
                Top Performing Tool
              </span>
              <span className="text-base font-black text-white mt-1.5 block truncate">
                {toolStats[0]?.toolName || 'No clicks yet'}
              </span>
            </div>
          </div>

          {/* Breakdown Grid: By AI Tool & By Creator */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* By AI Tool */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3.5">
              <h3 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                <MousePointerClick className="w-4 h-4 text-cyan-400" /> Clicks by AI Partner Tool
              </h3>

              {toolStats.length === 0 ? (
                <p className="text-xs text-slate-500 font-mono">No ad clicks recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {toolStats.map((item) => {
                    const pct = totalClicks > 0 ? Math.round((item.clicks / totalClicks) * 100) : 0;
                    return (
                      <div key={item.toolId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-200">{item.toolName}</span>
                          <span className="font-mono text-cyan-400 font-bold">
                            {item.clicks} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-500 to-amber-400 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* By Creator Referrer */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3.5">
              <h3 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-400" /> Top Referring Creator Hubs
              </h3>

              {topCreators.length === 0 ? (
                <p className="text-xs text-slate-500 font-mono">No creator traffic recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {topCreators.map((creator, index) => (
                    <div
                      key={creator.creatorName}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <span className="text-[10px] font-mono text-slate-500 w-4">
                          #{index + 1}
                        </span>
                        <span className="font-bold text-white truncate">
                          {creator.creatorName}
                        </span>
                      </div>
                      <span className="font-mono text-amber-400 font-bold shrink-0">
                        {creator.clicks} {creator.clicks === 1 ? 'click' : 'clicks'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Activity Log */}
          {clicks.length > 0 && (
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-white">
                Recent Outbound Sponsor Clicks
              </h3>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {clicks.slice(0, 10).map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] bg-slate-900/70 border border-slate-800/80 rounded-xl px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-cyan-400">{row.tool_name}</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-slate-300">
                        via <strong className="text-amber-400">{row.creator_name}</strong>
                      </span>
                      {row.link_label && (
                        <span className="text-slate-500 inline-flex items-center gap-1">
                          ({row.link_label} <ExternalLink className="w-2.5 h-2.5" />)
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-slate-500 shrink-0">
                      {new Date(row.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}