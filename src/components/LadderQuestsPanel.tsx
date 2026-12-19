import React from 'react';
import { Award, CheckCircle2, Clock, Sparkles, Trophy } from 'lucide-react';
import { CARDS, HEROES } from '../shared/cards.ts';
import {
  EXPANSION_SETS,
  getActiveWeeklyExpansion,
  getNextWeeklyRotationCountdown,
} from '../shared/expansions.ts';
import type { DailyQuest, MatchSummaryRecord, PlayerProfile } from '../shared/types.ts';
import { CardView } from './CardView.tsx';

interface LadderQuestsPanelProps {
  mode: 'ladder' | 'expansions';
  profile: PlayerProfile | null;
  leaderboard: PlayerProfile[];
  quests: DailyQuest[];
  matches: MatchSummaryRecord[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onClaimQuest: (quest: DailyQuest) => Promise<void>;
}

export function LadderQuestsPanel({
  mode,
  profile,
  leaderboard,
  quests,
  matches,
  isSignedIn,
  onSignIn,
  onClaimQuest,
}: LadderQuestsPanelProps) {
  const activeExp = getActiveWeeklyExpansion();
  const countdown = getNextWeeklyRotationCountdown();

  if (mode === 'expansions') {
    const weeklyCards = CARDS.filter((c) => c.expansion === activeExp.id);
    return (
      <div className="max-w-[1260px] mx-auto px-4 md:px-6 py-6 space-y-8">
        <div className="rounded-xl brass-bezel p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs text-[#f0bc63] font-medium">
              <Sparkles className="w-4 h-4" />
              <span>Active Weekly Expansion</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Rotates in {countdown}
              </span>
            </div>
            <h2 className="font-display text-5xl font-bold text-[#f6efe0] leading-none">
              {activeExp.name}
            </h2>
            <p className="text-sm text-[#c8c0af] leading-relaxed">{activeExp.tagline}</p>
            <p className="text-xs text-[#9aa3ad]">
              Highlight mechanic: <span className="text-[#ede6d6]">{activeExp.highlightMechanic}</span>
              <span className="mx-2">·</span>
              Weekly Guild Raid Boss: <span className="text-[#e08989]">{activeExp.bossName}</span>
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xs text-[#9aa3ad]">New Cards in Rotation</div>
            <div className="font-display text-5xl font-bold text-[#f0bc63] tabular-nums">
              {weeklyCards.length}
            </div>
          </div>
        </div>

        {/* Spotlight Cards */}
        <section className="space-y-4">
          <h3 className="font-display text-3xl font-bold text-[#f6efe0]">This Week’s Featured Legends</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 justify-items-center">
            {weeklyCards.map((card) => (
              <CardView key={card.id} card={card} />
            ))}
          </div>
        </section>

        {/* Full Rotation Calendar */}
        <section className="space-y-4">
          <h3 className="font-display text-3xl font-bold text-[#f6efe0]">Rotating Expansion Schedule</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {EXPANSION_SETS.filter((e) => e.id !== 'core').map((set) => {
              const isCurrent = set.id === activeExp.id;
              const count = CARDS.filter((c) => c.expansion === set.id).length;
              return (
                <div
                  key={set.id}
                  className={`rounded-xl p-5 border space-y-2 ${
                    isCurrent
                      ? 'bg-[#1f2833] border-[#f0bc63]'
                      : 'bg-[#161c24] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9aa3ad]">{set.weekLabel}</span>
                    {isCurrent && <span className="text-[#f0bc63] font-semibold">Live Now</span>}
                  </div>
                  <h4 className="font-display text-2xl font-bold text-[#f6efe0]">{set.name}</h4>
                  <p className="text-xs text-[#c8c0af] leading-relaxed">{set.tagline}</p>
                  <div className="pt-2 border-t border-white/5 text-xs text-[#9aa3ad] flex justify-between font-mono tabular-nums">
                    <span>{count} cards</span>
                    <span>{set.highlightMechanic}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-[1260px] mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6">
      {/* Left: Ranked Ladder Leaderboard */}
      <section className="space-y-4">
        <div className="flex items-end justify-between border-b border-[#d99b38]/20 pb-3">
          <div>
            <h2 className="font-display text-4xl font-bold text-[#f6efe0]">Ranked Ladder</h2>
            <p className="text-sm text-[#9aa3ad]">
              Climb from Bronze 5 to Legend in fast-paced 25-HP online duels.
            </p>
          </div>
          {profile && (
            <div className="text-right font-mono tabular-nums">
              <div className="text-xs text-[#f0bc63] font-semibold">
                {profile.rankTier} {profile.rankDivision}
              </div>
              <div className="text-sm text-[#ede6d6] font-bold">{profile.mmr} MMR</div>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-[#161c24] border border-white/10 overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#9aa3ad] bg-[#12171e]">
                <th className="py-2.5 px-4 font-medium">#</th>
                <th className="py-2.5 px-4 font-medium">Captain</th>
                <th className="py-2.5 px-4 font-medium">Hero</th>
                <th className="py-2.5 px-4 font-medium">Rank</th>
                <th className="py-2.5 px-4 font-medium text-right">MMR</th>
                <th className="py-2.5 px-4 font-medium text-right">W–L</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {leaderboard.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-xs text-[#9aa3ad]">
                    {isSignedIn
                      ? 'Play a ranked duel to claim your spot on the ladder.'
                      : 'Sign in with Google to view live ranked standings.'}
                  </td>
                </tr>
              ) : (
                leaderboard.map((p, idx) => (
                  <tr
                    key={p.uid}
                    className={profile?.uid === p.uid ? 'bg-[#d99b38]/12' : 'hover:bg-white/[0.02]'}
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-[#f0bc63] font-semibold">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[#f6efe0] truncate max-w-[160px]">
                      {p.displayName}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#c8c0af]">
                      {HEROES[p.favoriteHeroId]?.name || 'Stardust'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[#ede6d6]">
                      {p.rankTier} {p.rankDivision}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right font-semibold text-[#f0bc63]">
                      {p.mmr}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-xs text-[#9aa3ad]">
                      {p.wins}–{p.losses}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Recent Match History */}
        {matches.length > 0 && (
          <div className="rounded-xl bg-[#161c24] border border-white/10 p-4 space-y-2.5">
            <h3 className="font-display text-2xl font-bold text-[#f6efe0]">Recent Matches</h3>
            <div className="divide-y divide-white/5 text-xs">
              {matches.map((m) => (
                <div key={m.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`font-semibold uppercase ${
                        m.result === 'win'
                          ? 'text-[#38b57f]'
                          : m.result === 'loss'
                            ? 'text-[#e06363]'
                            : 'text-[#9aa3ad]'
                      }`}
                    >
                      {m.result}
                    </span>
                    <span className="text-[#ede6d6] truncate">vs {m.opponentName}</span>
                    <span className="text-[#6c7580] capitalize">· {m.mode}</span>
                  </div>
                  <span className="font-mono tabular-nums text-[#9aa3ad] shrink-0">
                    {m.mmrDelta >= 0 ? `+${m.mmrDelta}` : m.mmrDelta} MMR · {m.turns}t
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Right: Daily Quests */}
      <section className="space-y-4">
        <div className="border-b border-[#d99b38]/20 pb-3 flex items-end justify-between">
          <div>
            <h2 className="font-display text-4xl font-bold text-[#f6efe0]">Daily Quests</h2>
            <p className="text-sm text-[#9aa3ad]">Complete missions for Gold and Guild XP.</p>
          </div>
          {profile && (
            <div className="text-right font-mono tabular-nums text-xs text-[#f0bc63] font-semibold">
              {profile.gold} Gold
            </div>
          )}
        </div>

        {!isSignedIn ? (
          <div className="rounded-xl brass-bezel p-6 text-center space-y-3">
            <Award className="w-8 h-8 text-[#f0bc63] mx-auto" />
            <p className="text-sm text-[#c8c0af]">Sign in to track daily quests, earn Gold, and contribute XP to your guild.</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-2 rounded-lg bg-[#d99b38] hover:bg-[#f0bc63] text-[#0e1217] font-semibold text-xs"
            >
              Sign In with Google
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {quests.map((q) => {
              const ready = q.progress >= q.target && !q.claimed;
              const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
              return (
                <div
                  key={q.id}
                  className={`rounded-xl p-4 border space-y-3 ${
                    ready
                      ? 'bg-[#1f2c27] border-[#38b57f]'
                      : 'bg-[#161c24] border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-2xl font-bold text-[#f6efe0] leading-none">
                        {q.title}
                      </h3>
                      <p className="text-xs text-[#9aa3ad] mt-1">{q.description}</p>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums shrink-0">
                      <div className="text-[#f0bc63] font-semibold">+{q.rewardGold} Gold</div>
                      <div className="text-[#63a9e8]">+{q.rewardGuildXp} Guild XP</div>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#c8c0af]">
                      <span>Progress</span>
                      <span>
                        {q.progress} / {q.target}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#0e1217] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          q.claimed ? 'bg-[#6c7580]' : ready ? 'bg-[#38b57f]' : 'bg-[#d99b38]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  {q.claimed ? (
                    <div className="inline-flex items-center gap-1 text-xs text-[#38b57f] font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Claimed
                    </div>
                  ) : ready ? (
                    <button
                      type="button"
                      onClick={() => void onClaimQuest(q)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#38b57f] hover:bg-[#49cf96] text-[#0e1217] font-semibold text-xs"
                    >
                      <Trophy className="w-3.5 h-3.5" /> Claim Reward
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
