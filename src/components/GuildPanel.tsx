import React, { useState } from 'react';
import { LogOut, Plus, Shield, Swords, Users } from 'lucide-react';
import { getActiveWeeklyExpansion } from '../shared/expansions.ts';
import type { GuildLogEntry, GuildMember, GuildSummary, PlayerProfile } from '../shared/types.ts';

interface GuildPanelProps {
  profile: PlayerProfile | null;
  isSignedIn: boolean;
  onSignIn: () => void;
  guilds: GuildSummary[];
  currentGuild: GuildSummary | null;
  members: GuildMember[];
  logs: GuildLogEntry[];
  onCreateGuild: (name: string, tag: string, motto: string) => Promise<void>;
  onJoinGuild: (guild: GuildSummary) => Promise<void>;
  onLeaveGuild: () => Promise<void>;
  onStartRaid: (guild: GuildSummary) => void;
  onRefresh: () => Promise<void>;
}

export function GuildPanel({
  profile,
  isSignedIn,
  onSignIn,
  guilds,
  currentGuild,
  members,
  logs,
  onCreateGuild,
  onJoinGuild,
  onLeaveGuild,
  onStartRaid,
}: GuildPanelProps) {
  const activeExp = getActiveWeeklyExpansion();
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [motto, setMotto] = useState('');
  const [busy, setBusy] = useState(false);
  const [guildError, setGuildError] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanTag = tag.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleanName.length < 2) {
      setGuildError('Guild name must be at least 2 characters.');
      return;
    }
    if (cleanTag.length < 2 || cleanTag.length > 6) {
      setGuildError('Squad tag must be 2 to 6 letters or numbers.');
      return;
    }
    setGuildError('');
    setBusy(true);
    try {
      await onCreateGuild(cleanName, cleanTag, motto.trim());
      setName('');
      setTag('');
      setMotto('');
    } catch {
      setGuildError('Could not charter guild right now. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (g: GuildSummary) => {
    setGuildError('');
    setBusy(true);
    try {
      await onJoinGuild(g);
    } catch (err) {
      setGuildError(err instanceof Error && err.message.includes('full') ? err.message : 'Could not join guild right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setGuildError('');
    setBusy(true);
    try {
      await onLeaveGuild();
    } catch {
      setGuildError('Could not leave guild right now.');
    } finally {
      setBusy(false);
    }
  };

  if (!isSignedIn || !profile) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-16 text-center space-y-4">
        <Users className="w-10 h-10 text-[#f0bc63] mx-auto" />
        <h2 className="font-display text-4xl font-bold text-[#f6efe0]">Cooperative Guilds</h2>
        <p className="text-sm text-[#9aa3ad] max-w-md mx-auto">
          Sign in with Google to found or join a guild, pool daily quest XP, and chip down the weekly dieselpunk raid boss together.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-6 py-2.5 rounded-lg bg-[#d99b38] hover:bg-[#f0bc63] text-[#0e1217] font-semibold text-sm transition-colors"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 md:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#d99b38]/20 pb-4">
        <div>
          <h2 className="font-display text-4xl font-bold tracking-wide text-[#f6efe0]">
            {currentGuild ? `[${currentGuild.tag}] ${currentGuild.name}` : 'Cooperative Guilds'}
          </h2>
          <p className="text-sm text-[#9aa3ad] mt-1">
            {currentGuild
              ? currentGuild.motto || 'United over the brass skyline.'
              : 'Team up with other players to defeat weekly expansion raid bosses and earn guild XP.'}
          </p>
        </div>
        {currentGuild && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLeave()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161c24] border border-white/10 text-xs font-medium text-[#c8c0af] hover:text-[#ff9c9c] hover:border-[#c93b3b]/50 disabled:opacity-60"
          >
            <LogOut className="w-3.5 h-3.5" />
            Leave Guild
          </button>
        )}
      </div>

      {guildError && (
        <p className="text-xs text-[#ff8a8a] font-medium">{guildError}</p>
      )}

      {currentGuild ? (
        <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6">
          {/* Weekly Co-op Raid Boss Card */}
          <div className="space-y-6">
            <div className="rounded-xl brass-bezel p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#f0bc63] font-medium">
                    Weekly Cooperative Raid · {activeExp.name}
                  </p>
                  <h3 className="font-display text-3xl font-bold text-[#f6efe0] mt-0.5">
                    {currentGuild.raidBossName}
                  </h3>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-xs text-[#9aa3ad]">Guild Level {currentGuild.level}</div>
                  <div className="text-sm font-bold text-[#f0bc63]">{currentGuild.xp} XP</div>
                </div>
              </div>

              {/* Boss HP Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums">
                  <span className="text-[#e08989] font-semibold">Boss Health</span>
                  <span className="text-[#ede6d6]">
                    {currentGuild.raidBossHp} / {currentGuild.raidBossMaxHp}
                  </span>
                </div>
                <div className="h-4 rounded-full bg-[#0e1217] border border-[#d99b38]/30 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#8f2626] via-[#c93b3b] to-[#e08038] transition-all duration-300"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (currentGuild.raidBossHp / Math.max(1, currentGuild.raidBossMaxHp)) * 100),
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs text-[#9aa3ad] max-w-md">
                  Every point of damage dealt to the boss in a Raid Duel subtracts from your guild’s shared health pool and logs to the squad feed.
                </p>
                <button
                  type="button"
                  onClick={() => onStartRaid(currentGuild)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#c93b3b] hover:bg-[#e04f4f] text-white font-semibold text-sm transition-colors whitespace-nowrap"
                >
                  <Swords className="w-4 h-4" />
                  Launch Raid Duel
                </button>
              </div>
            </div>

            {/* Guild Roster */}
            <div className="rounded-xl bg-[#161c24] border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl font-bold text-[#f6efe0]">Squad Roster</h3>
                <span className="text-xs font-mono text-[#9aa3ad] tabular-nums">
                  {currentGuild.memberCount} members
                </span>
              </div>
              <div className="divide-y divide-white/5">
                {members.map((m) => (
                  <div key={m.uid} className="py-2.5 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Shield className={`w-4 h-4 shrink-0 ${m.role === 'leader' ? 'text-[#f0bc63]' : 'text-[#6c7580]'}`} />
                      <span className="text-[#f6efe0] font-medium truncate">{m.displayName}</span>
                      <span className="text-xs text-[#9aa3ad] capitalize">{m.role}</span>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0">
                      <span className="text-[#e08989]">{m.raidDamage} dmg</span>
                      <span className="text-[#f0bc63]">{m.contribution} XP</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Cooperative Activity Feed */}
          <div className="rounded-xl bg-[#161c24] border border-white/10 p-5 space-y-3">
            <h3 className="font-display text-2xl font-bold text-[#f6efe0]">Squad Feed</h3>
            {logs.length === 0 ? (
              <p className="text-xs text-[#9aa3ad]">No recent dispatches yet. Launch a Raid Duel to make history.</p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto brass-scroll pr-1">
                {logs.map((entry) => (
                  <div key={entry.id} className="border-b border-white/5 pb-2.5 last:border-b-0">
                    <p className="text-xs text-[#ede6d6] leading-relaxed">
                      <span className="font-semibold text-[#f0bc63]">{entry.actorName}</span>{' '}
                      {entry.message}
                    </p>
                    <p className="text-[11px] text-[#6c7580] mt-0.5 font-mono tabular-nums">
                      {new Date(entry.createdAtMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-6">
          {/* Directory of Existing Guilds */}
          <div className="rounded-xl bg-[#161c24] border border-white/10 p-5 space-y-4">
            <h3 className="font-display text-2xl font-bold text-[#f6efe0]">Active Guilds</h3>
            {guilds.length === 0 ? (
              <p className="text-sm text-[#9aa3ad]">No guilds chartered yet. Found the first one on the right.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {guilds.map((g) => (
                  <div key={g.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-display text-xl font-bold text-[#f6efe0] truncate">
                        [{g.tag}] {g.name}
                      </div>
                      <p className="text-xs text-[#9aa3ad] truncate">
                        Lv.{g.level} · {g.memberCount} members · Boss HP {g.raidBossHp}/{g.raidBossMaxHp}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleJoin(g)}
                      className="px-4 py-1.5 rounded-lg bg-[#d99b38] hover:bg-[#f0bc63] text-[#0e1217] font-semibold text-xs whitespace-nowrap disabled:opacity-60"
                    >
                      Join
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Create Guild Form */}
          <form onSubmit={(e) => void handleCreate(e)} className="rounded-xl brass-bezel p-5 space-y-4">
            <h3 className="font-display text-2xl font-bold text-[#f6efe0] flex items-center gap-2">
              <Plus className="w-5 h-5 text-[#f0bc63]" /> Found a Guild
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#9aa3ad] mb-1">Guild Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={36}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Skyship Syndicate"
                  className="w-full px-3 py-2 rounded-lg bg-[#0e1217] border border-white/10 text-sm text-[#f6efe0] focus:outline-none focus:border-[#d99b38]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9aa3ad] mb-1">Squad Tag (2–6 caps)</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={6}
                  value={tag}
                  onChange={(e) => setTag(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="APEX"
                  className="w-full px-3 py-2 rounded-lg bg-[#0e1217] border border-white/10 text-sm font-mono text-[#f6efe0] focus:outline-none focus:border-[#d99b38]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9aa3ad] mb-1">Motto</label>
                <input
                  type="text"
                  maxLength={120}
                  value={motto}
                  onChange={(e) => setMotto(e.target.value)}
                  placeholder="Hold the iron skyline."
                  className="w-full px-3 py-2 rounded-lg bg-[#0e1217] border border-white/10 text-sm text-[#f6efe0] focus:outline-none focus:border-[#d99b38]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-lg bg-[#d99b38] hover:bg-[#f0bc63] text-[#0e1217] font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {busy ? 'Creating...' : 'Charter Guild'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
