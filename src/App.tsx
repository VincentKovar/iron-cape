import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Copy, Play, Swords, Trophy, Users } from 'lucide-react';
import { AudioControlWidget } from './components/AudioControlWidget.tsx';
import { BattleArena } from './components/BattleArena.tsx';
import { DeckBuilder } from './components/DeckBuilder.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { GuildPanel } from './components/GuildPanel.tsx';
import { LadderQuestsPanel } from './components/LadderQuestsPanel.tsx';
import { PixelSprite } from './components/PixelSprite.tsx';
import { GENERATED_ASSETS } from './data/assets.ts';
import { audio } from './lib/audio.ts';
import { auth, googleProvider } from './lib/firebase.ts';
import { musicEngine, type MusicSelection, type MusicThemeId } from './lib/music.ts';
import {
  claimQuestReward,
  createGuild,
  deleteDeckById,
  ensureUserProfile,
  joinGuild,
  leaveGuild,
  listGuilds,
  loadGuildDetails,
  loadLeaderboard,
  loadOrCreateDailyQuests,
  loadRecentMatches,
  loadUserDecks,
  recordMatchResult,
  saveDeck,
} from './lib/firestoreService.ts';
import { multiplayer, type PresenceSnapshot } from './lib/multiplayer.ts';
import { HERO_LIST, HEROES } from './shared/cards.ts';
import { getActiveWeeklyExpansion, getNextWeeklyRotationCountdown } from './shared/expansions.ts';
import { applyGameAction, computeNextAiAction, createGameState } from './shared/gameEngine.ts';
import type {
  ClientGameAction,
  DailyQuest,
  DeckFormat,
  GameState,
  GuildLogEntry,
  GuildMember,
  GuildSummary,
  HeroClassId,
  MatchMode,
  MatchSummaryRecord,
  PlayerProfile,
  SavedDeck,
} from './shared/types.ts';

type Tab = 'play' | 'decks' | 'ladder' | 'expansions' | 'guilds';

const LOCAL_DECKS_KEY = 'iron_and_cape_local_decks';

function loadLocalDecks(): SavedDeck[] {
  try {
    const raw = localStorage.getItem(LOCAL_DECKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const AUDIO_PREFS_KEY = 'iron_cape_audio_prefs';

function loadAudioPrefs(): { musicEnabled: boolean; musicVolume: number; musicSelection: MusicSelection; soundEnabled: boolean } {
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_KEY);
    if (!raw) return { musicEnabled: false, musicVolume: 0.35, musicSelection: 'auto', soundEnabled: true };
    const parsed = JSON.parse(raw);
    return {
      musicEnabled: Boolean(parsed.musicEnabled ?? false),
      musicVolume: typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : 0.35,
      musicSelection:
        parsed.musicSelection === 'hangar' || parsed.musicSelection === 'duel' || parsed.musicSelection === 'dreadnought'
          ? parsed.musicSelection
          : 'auto',
      soundEnabled: parsed.soundEnabled !== false,
    };
  } catch {
    return { musicEnabled: false, musicVolume: 0.35, musicSelection: 'auto', soundEnabled: true };
  }
}

export default function App() {
  const [tab, setTab] = useState<Tab>('play');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadAudioPrefs().soundEnabled);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(() => loadAudioPrefs().musicEnabled);
  const [musicVolume, setMusicVolume] = useState<number>(() => loadAudioPrefs().musicVolume);
  const [musicSelection, setMusicSelection] = useState<MusicSelection>(() => loadAudioPrefs().musicSelection);

  const [selectedHero, setSelectedHero] = useState<HeroClassId>('stardust');
  const [decks, setDecks] = useState<SavedDeck[]>(() => loadLocalDecks());
  const [activeDeckId, setActiveDeckId] = useState<string>('');

  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [quests, setQuests] = useState<DailyQuest[]>([]);
  const [matches, setMatches] = useState<MatchSummaryRecord[]>([]);
  const [guilds, setGuilds] = useState<GuildSummary[]>([]);
  const [currentGuild, setCurrentGuild] = useState<GuildSummary | null>(null);
  const [guildMembers, setGuildMembers] = useState<GuildMember[]>([]);
  const [guildLogs, setGuildLogs] = useState<GuildLogEntry[]>([]);

  // Multiplayer & Match State
  const [presence, setPresence] = useState<PresenceSnapshot>({
    onlineCount: 1,
    rankedQueue: 0,
    multiplayerQueue: 0,
    activeRooms: 0,
  });
  const [queueMode, setQueueMode] = useState<'ranked' | 'multiplayer' | null>(null);
  const [privateRoomCode, setPrivateRoomCode] = useState<string>('');
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [mpError, setMpError] = useState<string>('');

  const [matchState, setMatchState] = useState<GameState | null>(null);
  const [matchSide, setMatchSide] = useState<'p1' | 'p2'>('p1');
  const [isLocalMatch, setIsLocalMatch] = useState(false);
  const [resultSummary, setResultSummary] = useState<{
    mmrDelta: number;
    goldEarned: number;
    raidDamage?: number;
  } | null>(null);
  const recordedMatchIdRef = useRef<string | null>(null);
  const mpErrorTimerRef = useRef<number | null>(null);

  const showError = useCallback((message: string, durationMs = 3400) => {
    setMpError(message);
    if (mpErrorTimerRef.current !== null) {
      window.clearTimeout(mpErrorTimerRef.current);
    }
    mpErrorTimerRef.current = window.setTimeout(() => {
      mpErrorTimerRef.current = null;
      setMpError('');
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (mpErrorTimerRef.current !== null) {
        window.clearTimeout(mpErrorTimerRef.current);
      }
    };
  }, []);

  const activeExpansion = getActiveWeeklyExpansion();
  const rotationCountdown = getNextWeeklyRotationCountdown();

  const activeDeck = decks.find((d) => d.id === activeDeckId);
  const activeDeckIds = activeDeck ? activeDeck.cardIds : HEROES[selectedHero].starterDeckIds;
  const activeDeckHero = activeDeck ? activeDeck.heroClass : selectedHero;

  // Refresh Firebase data for signed-in user
  const refreshAccountData = useCallback(async (user: User) => {
    const p = await ensureUserProfile(user);
    setProfile(p);
    setSelectedHero(p.favoriteHeroId || 'stardust');
    const [dList, qList, lbList, mList, gList] = await Promise.all([
      loadUserDecks(user.uid),
      loadOrCreateDailyQuests(user.uid),
      loadLeaderboard(),
      loadRecentMatches(user.uid),
      listGuilds(),
    ]);
    setDecks(dList);
    if (dList.length > 0) setActiveDeckId((prev) => prev || dList[0].id);
    setQuests(qList);
    setLeaderboard(lbList);
    setMatches(mList);
    setGuilds(gList);

    if (p.guildId) {
      const gd = await loadGuildDetails(p.guildId);
      setCurrentGuild(gd.guild);
      setGuildMembers(gd.members);
      setGuildLogs(gd.logs);
    } else {
      setCurrentGuild(null);
      setGuildMembers([]);
      setGuildLogs([]);
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (user) {
        void refreshAccountData(user).catch(() => {
          showError('Could not load your account data right now.');
        });
        multiplayer.connect(user.uid);
      } else {
        setProfile(null);
        setQuests([]);
        setMatches([]);
        setCurrentGuild(null);
        setGuildMembers([]);
        setGuildLogs([]);
        multiplayer.connect();
      }
    });
    return unsub;
  }, [refreshAccountData, showError]);

  // Multiplayer WebSocket event bridge
  useEffect(() => {
    const unsub = multiplayer.subscribe((event) => {
      if (event.type === 'presence') {
        setPresence(event.data);
      } else if (event.type === 'queue_status') {
        if (event.status === 'idle') setQueueMode(null);
        else if (event.mode === 'ranked' || event.mode === 'multiplayer') setQueueMode(event.mode);
      } else if (event.type === 'room_created') {
        setPrivateRoomCode(event.roomCode);
        setMpError('');
      } else if (event.type === 'match_found') {
        setQueueMode(null);
        setPrivateRoomCode('');
        setIsLocalMatch(false);
        setMatchSide(event.yourSide);
        setResultSummary(null);
        recordedMatchIdRef.current = null;
        audio.turnStart();
      } else if (event.type === 'match_state') {
        setIsLocalMatch(false);
        setMatchSide(event.yourSide);
        setMatchState(event.state);
      } else if (event.type === 'error' || event.type === 'action_rejected') {
        showError(event.type === 'error' ? event.message : event.error);
      }
    });
    return unsub;
  }, [showError]);

  // Local AI turn driver (ONLY for solo Practice & Guild Raid Boss modes)
  useEffect(() => {
    if (!isLocalMatch || !matchState || matchState.status !== 'active') return;
    if (matchState.activeSide !== 'p2') return;

    const timer = window.setTimeout(() => {
      setMatchState((prev) => {
        if (!prev || prev.status !== 'active' || prev.activeSide !== 'p2') return prev;
        const clone: GameState = structuredClone(prev);
        const aiAction = computeNextAiAction(clone, 'p2');
        const res = applyGameAction(clone, 'p2', aiAction);
        if (!res.ok) {
          return applyGameAction(clone, 'p2', { type: 'end_turn' }).state;
        }
        return res.state;
      });
    }, 680);
    return () => window.clearTimeout(timer);
  }, [isLocalMatch, matchState]);

  // Persist finished match result to Firestore once
  useEffect(() => {
    if (!matchState || matchState.status !== 'finished') return;
    // Wait briefly if the player is signed in and their profile is still loading
    if (authUser && !profile) return;
    if (recordedMatchIdRef.current === matchState.roomId) return;
    recordedMatchIdRef.current = matchState.roomId;

    const result: 'win' | 'loss' | 'draw' =
      matchState.winnerSide === 'draw'
        ? 'draw'
        : matchState.winnerSide === matchSide
          ? 'win'
          : 'loss';

    const oppSide = matchSide === 'p1' ? 'p2' : 'p1';
    const damageDealt =
      matchState.mode === 'raid'
        ? Math.max(0, matchState.raidDamageDealt ?? 0)
        : Math.max(0, matchState[oppSide].maxHp - matchState[oppSide].hp);

    if (profile && authUser) {
      void recordMatchResult({
        profile,
        opponentName: matchState[oppSide].name,
        mode: matchState.mode,
        result,
        heroClass: matchState[matchSide].heroClass,
        opponentClass: matchState[oppSide].heroClass,
        turns: matchState.turnNumber,
        damageDealt,
        quests,
      })
        .then((res) => {
          setProfile(res.profile);
          setQuests(res.quests);
          setResultSummary({
            mmrDelta: res.mmrDelta,
            goldEarned: result === 'win' ? 35 : 10,
            raidDamage: matchState.mode === 'raid' ? damageDealt : undefined,
          });
          void refreshAccountData(authUser).catch(() => {});
        })
        .catch(() => {
          showError('Could not save match result to your account.');
          setResultSummary({
            mmrDelta: 0,
            goldEarned: result === 'win' ? 35 : 10,
            raidDamage: matchState.mode === 'raid' ? damageDealt : undefined,
          });
        });
    } else {
      setResultSummary({
        mmrDelta: 0,
        goldEarned: result === 'win' ? 35 : 10,
        raidDamage: matchState.mode === 'raid' ? damageDealt : undefined,
      });
    }
  }, [matchState, matchSide, profile, authUser, quests, refreshAccountData, showError]);

  const handleSignIn = async () => {
    try {
      audio.buttonClick();
      await signInWithPopup(auth, googleProvider);
    } catch {
      showError('Google sign-in was cancelled or blocked.');
    }
  };

  const activeMusicTheme: MusicThemeId =
    musicSelection !== 'auto'
      ? musicSelection
      : !matchState
        ? 'hangar'
        : matchState.mode === 'raid'
          ? 'dreadnought'
          : 'duel';

  // Keep Web Audio music & SFX engines synchronized with user preferences
  useEffect(() => {
    audio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    musicEngine.setTheme(activeMusicTheme);
  }, [activeMusicTheme]);

  useEffect(() => {
    musicEngine.setVolume(musicVolume);
  }, [musicVolume]);

  // If music was left enabled from a previous session, start it on the first non-audio user gesture
  // (browsers block autoplay until a click/keydown). Ignoring [data-audio-control] prevents Mute clicks
  // from racing with unlock().
  useEffect(() => {
    if (!musicEnabled || musicEngine.isEnabled()) return;
    const cleanup = () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    const unlock = (event: Event) => {
      if (event.target instanceof Element && event.target.closest('[data-audio-control]')) {
        return;
      }
      cleanup();
      musicEngine.setTheme(activeMusicTheme);
      musicEngine.setVolume(musicVolume);
      musicEngine.setEnabled(true);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return cleanup;
  }, [musicEnabled, activeMusicTheme, musicVolume]);

  useEffect(() => {
    try {
      localStorage.setItem(
        AUDIO_PREFS_KEY,
        JSON.stringify({ musicEnabled, musicVolume, musicSelection, soundEnabled }),
      );
    } catch {
      // ignore storage errors
    }
  }, [musicEnabled, musicVolume, musicSelection, soundEnabled]);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    audio.setEnabled(next);
    setSoundEnabled(next);
  };

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    const targetVolume = next && musicVolume === 0 ? 0.35 : musicVolume;
    if (next && musicVolume === 0) {
      setMusicVolume(targetVolume);
    }
    musicEngine.setTheme(activeMusicTheme);
    musicEngine.setVolume(targetVolume);
    musicEngine.setEnabled(next);
    setMusicEnabled(next);
  };

  const handleChangeMusicVolume = (vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setMusicVolume(clamped);
    musicEngine.setVolume(clamped);
  };

  const handleSelectMusicTheme = (sel: MusicSelection) => {
    setMusicSelection(sel);
  };

  const startLocalMatch = (mode: MatchMode, bossName?: string, raidHp?: number, raidMaxHp?: number) => {
    audio.buttonClick();
    const otherHeroes = HERO_LIST.filter((h) => h.id !== activeDeckHero);
    const oppHero = otherHeroes[Math.floor(Math.random() * otherHeroes.length)];
    const state = createGameState({
      roomId: `local_${Date.now().toString(36)}`,
      mode,
      p1: {
        id: profile?.uid || 'guest',
        name: profile?.displayName || 'Captain',
        heroClass: activeDeckHero,
        deckIds: activeDeckIds,
      },
      p2: {
        id: 'ai_boss',
        name: bossName || `${oppHero.name} (AI)`,
        heroClass: oppHero.id,
        deckIds: oppHero.starterDeckIds,
      },
      raidBossHp: raidHp,
      raidBossMaxHp: raidMaxHp,
    });
    setIsLocalMatch(true);
    setMatchSide('p1');
    setResultSummary(null);
    recordedMatchIdRef.current = null;
    setMatchState(state);
  };

  const handleGameAction = useCallback(
    (action: ClientGameAction) => {
      if (isLocalMatch) {
        setMatchState((prev) => {
          if (!prev) return prev;
          const clone: GameState = structuredClone(prev);
          const res = applyGameAction(clone, 'p1', action);
          if (!res.ok && res.error) {
            showError(res.error, 2200);
          }
          return res.state;
        });
      } else {
        multiplayer.sendGameAction(action);
      }
    },
    [isLocalMatch, showError],
  );

  const handleSaveDeck = async (deck: {
    id?: string;
    name: string;
    heroClass: HeroClassId;
    cardIds: string[];
    format: DeckFormat;
  }) => {
    if (authUser) {
      const saved = await saveDeck(authUser.uid, deck);
      const next = await loadUserDecks(authUser.uid);
      setDecks(next);
      setActiveDeckId(saved.id);
    } else {
      const id = deck.id || `local_${Date.now().toString(36)}`;
      const saved: SavedDeck = {
        id,
        ownerId: 'guest',
        name: deck.name,
        heroClass: deck.heroClass,
        cardIds: deck.cardIds,
        format: deck.format,
        wins: 0,
        losses: 0,
      };
      const updated = deck.id ? decks.map((d) => (d.id === deck.id ? saved : d)) : [saved, ...decks];
      setDecks(updated);
      setActiveDeckId(saved.id);
      localStorage.setItem(LOCAL_DECKS_KEY, JSON.stringify(updated));
    }
  };

  const handleDeleteDeck = async (deckId: string) => {
    if (authUser && !deckId.startsWith('local_')) {
      await deleteDeckById(deckId);
      const next = await loadUserDecks(authUser.uid);
      setDecks(next);
    } else {
      const updated = decks.filter((d) => d.id !== deckId);
      setDecks(updated);
      localStorage.setItem(LOCAL_DECKS_KEY, JSON.stringify(updated));
    }
    if (activeDeckId === deckId) setActiveDeckId('');
  };

  const handleClaimQuest = async (quest: DailyQuest) => {
    if (!authUser || !profile) return;
    audio.healChime();
    const res = await claimQuestReward(authUser.uid, quest, profile);
    setProfile(res.profile);
    setQuests((prev) => prev.map((q) => (q.id === quest.id ? res.quest : q)));
    if (authUser && res.profile.guildId) {
      const gd = await loadGuildDetails(res.profile.guildId);
      setCurrentGuild(gd.guild);
      setGuildMembers(gd.members);
      setGuildLogs(gd.logs);
    }
  };

  const handleCreateGuild = async (name: string, tag: string, motto: string) => {
    if (!profile || !authUser) return;
    const g = await createGuild({ profile, name, tag, motto });
    setProfile({ ...profile, guildId: g.id });
    const gd = await loadGuildDetails(g.id);
    setCurrentGuild(gd.guild);
    setGuildMembers(gd.members);
    setGuildLogs(gd.logs);
    setGuilds(await listGuilds());
  };

  const handleJoinGuild = async (guild: GuildSummary) => {
    if (!profile || !authUser) return;
    await joinGuild(guild, profile);
    setProfile({ ...profile, guildId: guild.id });
    const gd = await loadGuildDetails(guild.id);
    setCurrentGuild(gd.guild);
    setGuildMembers(gd.members);
    setGuildLogs(gd.logs);
  };

  const handleLeaveGuild = async () => {
    if (!profile || !currentGuild) return;
    await leaveGuild(currentGuild, profile);
    setProfile({ ...profile, guildId: '' });
    setCurrentGuild(null);
    setGuildMembers([]);
    setGuildLogs([]);
    setGuilds(await listGuilds());
  };

  const navItems: Array<{ id: Tab; label: string }> = [
    { id: 'play', label: 'Play' },
    { id: 'decks', label: 'Decks' },
    { id: 'ladder', label: 'Ladder' },
    { id: 'expansions', label: 'Expansions' },
    { id: 'guilds', label: 'Guilds' },
  ];

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#0e1217] text-[#ede6d6]">
        {/* Clean 3-zone Top Bar Contract */}
        <header className="sticky top-0 z-40 h-[57px] flex items-center justify-between gap-8 px-4 md:px-6 bg-[#0e1217]/95 backdrop-blur border-b border-[#d99b38]/25">
          <button
            type="button"
            onClick={() => {
              audio.buttonClick();
              setMatchState(null);
              setTab('play');
            }}
            className="font-display text-2xl font-extrabold tracking-wider text-[#f0bc63] whitespace-nowrap shrink-0"
          >
            Iron Cape
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#c8c0af]">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  audio.buttonClick();
                  setMatchState(null);
                  setTab(item.id);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  tab === item.id && !matchState
                    ? 'border-[#f0bc63] text-[#f6efe0]'
                    : 'border-transparent hover:text-[#f6efe0]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            {authReady && authUser ? (
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="px-4 py-1.5 rounded-lg bg-[#161c24] border border-[#d99b38]/40 text-xs font-semibold text-[#f6efe0] hover:border-[#f0bc63] whitespace-nowrap shrink-0"
              >
                {profile ? `${profile.displayName}` : 'Sign Out'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="px-4 py-1.5 rounded-lg bg-[#d99b38] hover:bg-[#f0bc63] text-[#0e1217] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        {/* Mobile Nav Strip */}
        {!matchState && (
          <nav className="md:hidden flex items-center justify-around px-2 py-2 bg-[#12171e] border-b border-white/10 text-xs font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-2 py-1 rounded ${tab === item.id ? 'text-[#f0bc63]' : 'text-[#9aa3ad]'}`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}

        {/* Active Match View OR Hub Tabs */}
        <main className="flex-1">
          {matchState ? (
            <BattleArena
              state={matchState}
              yourSide={matchSide}
              soundEnabled={soundEnabled}
              musicEnabled={musicEnabled}
              musicVolume={musicVolume}
              roomCode={privateRoomCode || undefined}
              onToggleSound={handleToggleSound}
              onToggleMusic={handleToggleMusic}
              onChangeMusicVolume={handleChangeMusicVolume}
              onAction={handleGameAction}
              onExit={() => setMatchState(null)}
              onPlayAgain={() => {
                if (isLocalMatch) {
                  if (matchState.mode === 'raid' && currentGuild) {
                    startLocalMatch('raid', currentGuild.raidBossName, currentGuild.raidBossHp, currentGuild.raidBossMaxHp);
                  } else {
                    startLocalMatch(matchState.mode, matchState.p2.name);
                  }
                } else {
                  setMatchState(null);
                  setTab('play');
                }
              }}
              resultSummary={resultSummary}
            />
          ) : tab === 'decks' ? (
            <DeckBuilder
              decks={decks}
              activeHero={selectedHero}
              activeDeckId={activeDeckId}
              onSelectHero={setSelectedHero}
              onSelectDeck={(d) => setActiveDeckId(d.id)}
              onSaveDeck={handleSaveDeck}
              onDeleteDeck={handleDeleteDeck}
              isSignedIn={Boolean(authUser)}
            />
          ) : tab === 'guilds' ? (
            <GuildPanel
              profile={profile}
              isSignedIn={Boolean(authUser)}
              onSignIn={() => void handleSignIn()}
              guilds={guilds}
              currentGuild={currentGuild}
              members={guildMembers}
              logs={guildLogs}
              onCreateGuild={handleCreateGuild}
              onJoinGuild={handleJoinGuild}
              onLeaveGuild={handleLeaveGuild}
              onStartRaid={(g) => startLocalMatch('raid', g.raidBossName, g.raidBossHp, g.raidBossMaxHp)}
              onRefresh={async () => {
                if (authUser) await refreshAccountData(authUser);
              }}
            />
          ) : tab === 'ladder' || tab === 'expansions' ? (
            <LadderQuestsPanel
              mode={tab}
              profile={profile}
              leaderboard={leaderboard}
              quests={quests}
              matches={matches}
              isSignedIn={Boolean(authUser)}
              onSignIn={() => void handleSignIn()}
              onClaimQuest={handleClaimQuest}
            />
          ) : (
            /* === PLAY HUB / HERO BANNER === */
            <div className="space-y-8 pb-12">
              {/* Atmospheric 1930s Dieselpunk Skyline Hero */}
              <section className="relative overflow-hidden border-b border-[#d99b38]/25">
                <img
                  src={GENERATED_ASSETS.keyArtBanner}
                  alt="1930s dieselpunk metropolis skyline with zeppelins and caped heroes"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0e1217]/95 via-[#0e1217]/75 to-[#0e1217]/35" />

                <div className="relative max-w-[1260px] mx-auto px-4 md:px-6 py-12 md:py-16 grid grid-cols-1 lg:grid-cols-[1.25fr_0.9fr] gap-8 items-center">
                  <div className="space-y-5 max-w-xl">
                    <div className="text-xs text-[#f0bc63] font-medium flex flex-wrap items-center gap-2">
                      <span>1930s Dieselpunk Card Battler</span>
                      <span aria-hidden="true">·</span>
                      <span>Weekly Set: {activeExpansion.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Next rotation in {rotationCountdown}</span>
                    </div>

                    <h1 className="font-display text-6xl sm:text-7xl font-extrabold text-[#f6efe0] leading-[0.95] tracking-tight text-balance">
                      Command Golden Age Legends Above the Brass Skyline
                    </h1>

                    <p className="text-sm sm:text-base text-[#d1c9b8] leading-relaxed max-w-lg">
                      Fast-paced 25-HP tactical duels inspired by classic Hearthstone. Built around public domain heroes reimagined in crisp 1930s dieselpunk pixel art, with live multiplayer, rotating weekly expansions, ranked ladder play, daily quests, and cooperative guilds.
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          audio.buttonClick();
                          multiplayer.joinQueue({
                            mode: 'ranked',
                            name: profile?.displayName || 'Captain',
                            heroClass: activeDeckHero,
                            deckIds: activeDeckIds,
                            mmr: profile?.mmr || 1000,
                          });
                        }}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#d99b38] hover:bg-[#f0bc63] text-[#0e1217] font-semibold text-sm transition-colors shadow-[0_8px_24px_rgba(217,155,56,0.3)]"
                      >
                        <Trophy className="w-4 h-4" />
                        Play Ranked Match
                      </button>

                      <button
                        type="button"
                        onClick={() => startLocalMatch('casual')}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#161c24]/90 border border-[#d99b38]/40 hover:border-[#f0bc63] text-[#f6efe0] font-semibold text-sm transition-colors"
                      >
                        <Play className="w-4 h-4 text-[#f0bc63]" />
                        Solo Sparring
                      </button>
                    </div>

                    {queueMode && (
                      <div className="flex items-center gap-3 text-xs text-[#f0bc63] pt-1">
                        <span>Searching {queueMode} queue for a live opponent…</span>
                        <button
                          type="button"
                          onClick={() => {
                            multiplayer.leaveQueue();
                            setQueueMode(null);
                          }}
                          className="underline hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                    {mpError && <p className="text-xs text-[#ff8a8a]">{mpError}</p>}
                  </div>

                  {/* Active Loadout & Live Room Box */}
                  <div className="rounded-xl brass-bezel p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-display text-2xl font-bold text-[#f6efe0]">Active Squad</h2>
                        <p className="text-xs text-[#9aa3ad]">
                          {HEROES[activeDeckHero].name} · {activeDeck?.name || 'Starter Deck'} ({activeDeckIds.length} cards)
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-lg overflow-hidden border border-[#f0bc63]">
                        <PixelSprite spriteKey={activeDeckHero} />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          audio.buttonClick();
                          multiplayer.joinQueue({
                            mode: 'multiplayer',
                            name: profile?.displayName || 'Captain',
                            heroClass: activeDeckHero,
                            deckIds: activeDeckIds,
                            mmr: profile?.mmr || 1000,
                          });
                        }}
                        className="px-3 py-2.5 rounded-lg bg-[#161c24] border border-white/10 hover:border-[#d99b38] font-semibold text-[#f6efe0] inline-flex items-center justify-center gap-1.5"
                      >
                        <Swords className="w-3.5 h-3.5 text-[#f0bc63]" /> Quick PvP
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          audio.buttonClick();
                          multiplayer.createRoom({
                            name: profile?.displayName || 'Host',
                            heroClass: activeDeckHero,
                            deckIds: activeDeckIds,
                          });
                        }}
                        className="px-3 py-2.5 rounded-lg bg-[#161c24] border border-white/10 hover:border-[#d99b38] font-semibold text-[#f6efe0] inline-flex items-center justify-center gap-1.5"
                      >
                        <Users className="w-3.5 h-3.5 text-[#63a9e8]" /> Create Room
                      </button>
                    </div>

                    {privateRoomCode && (
                      <div className="p-3 rounded-lg bg-[#0e1217] border border-[#f0bc63]/60 flex items-center justify-between text-xs">
                        <div>
                          <div className="text-[#9aa3ad]">Share code with a friend</div>
                          <div className="font-mono text-xl font-bold text-[#f0bc63] tracking-widest">
                            {privateRoomCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void navigator.clipboard?.writeText(privateRoomCode)}
                          className="p-2 rounded bg-[#161c24] text-[#ede6d6] hover:text-[#f0bc63]"
                          aria-label="Copy room code"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        value={joinCodeInput}
                        onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                        placeholder="Enter 6-letter code"
                        className="flex-1 px-3 py-2 rounded-lg bg-[#0e1217] border border-white/10 font-mono text-xs uppercase text-[#f6efe0] focus:outline-none focus:border-[#d99b38]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!joinCodeInput.trim()) return;
                          multiplayer.joinRoom({
                            roomCode: joinCodeInput.trim(),
                            name: profile?.displayName || 'Challenger',
                            heroClass: activeDeckHero,
                            deckIds: activeDeckIds,
                          });
                        }}
                        className="px-4 py-2 rounded-lg bg-[#3c82c2] hover:bg-[#5299d9] text-white text-xs font-semibold"
                      >
                        Join
                      </button>
                    </div>

                    <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#9aa3ad]">
                      <span>{presence.onlineCount} online now</span>
                      <span>{presence.rankedQueue + presence.multiplayerQueue} in queue</span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Select Your Hero */}
              <section className="max-w-[1260px] mx-auto px-4 md:px-6 space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="font-display text-3xl font-bold text-[#f6efe0]">Choose Your Hero</h2>
                    <p className="text-sm text-[#9aa3ad]">
                      Four public domain legends reimagined in 1930s dieselpunk armor, each with a signature Hero Power.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('decks')}
                    className="text-xs font-semibold text-[#f0bc63] hover:underline"
                  >
                    Customize Deck →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {HERO_LIST.map((hero) => {
                    const isSelected = activeDeckHero === hero.id;
                    return (
                      <button
                        key={hero.id}
                        type="button"
                        onClick={() => {
                          audio.buttonClick();
                          setSelectedHero(hero.id);
                          setActiveDeckId('');
                        }}
                        className={`text-left rounded-xl overflow-hidden border transition-transform hover:-translate-y-1 bg-[#161c24] flex flex-col ${
                          isSelected ? 'border-[#f0bc63] ring-1 ring-[#f0bc63]/50' : 'border-white/10'
                        }`}
                      >
                        <div className="relative aspect-square w-full overflow-hidden bg-[#0e1217]">
                          <PixelSprite spriteKey={hero.id} />
                          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#161c24] to-transparent" />
                          <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between">
                            <span className="font-display text-3xl font-bold text-[#f6efe0] leading-none">
                              {hero.name}
                            </span>
                            <span className="text-xs font-mono text-[#f0bc63]">{hero.originYear}</span>
                          </div>
                        </div>
                        <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="text-xs text-[#9aa3ad]">{hero.title} · {hero.faction}</div>
                            <p className="text-xs text-[#c8c0af] mt-2 leading-relaxed">{hero.lore}</p>
                          </div>
                          <div className="pt-2 border-t border-white/10 text-xs">
                            <span className="text-[#f0bc63] font-semibold">{hero.powerName} ({hero.powerCost}):</span>{' '}
                            <span className="text-[#ede6d6]">{hero.powerText}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Weekly Expansion & Progression Strip */}
              <section className="max-w-[1260px] mx-auto px-4 md:px-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setTab('expansions')}
                  className="text-left rounded-xl bg-[#161c24] border border-white/10 hover:border-[#d99b38]/60 p-5 space-y-1.5 transition-colors"
                >
                  <div className="text-xs text-[#f0bc63] font-medium">Weekly Card Expansion</div>
                  <div className="font-display text-2xl font-bold text-[#f6efe0]">{activeExpansion.name}</div>
                  <p className="text-xs text-[#9aa3ad]">{activeExpansion.tagline}</p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('ladder')}
                  className="text-left rounded-xl bg-[#161c24] border border-white/10 hover:border-[#d99b38]/60 p-5 space-y-1.5 transition-colors"
                >
                  <div className="text-xs text-[#38b57f] font-medium">Ranked Ladder &amp; Quests</div>
                  <div className="font-display text-2xl font-bold text-[#f6efe0]">
                    {profile ? `${profile.rankTier} ${profile.rankDivision} · ${profile.mmr} MMR` : 'Bronze 5 to Legend'}
                  </div>
                  <p className="text-xs text-[#9aa3ad]">
                    {quests.filter((q) => !q.claimed).length > 0
                      ? `${quests.filter((q) => !q.claimed).length} daily quests active for Gold & Guild XP.`
                      : 'Complete daily quests for Gold and Guild XP.'}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('guilds')}
                  className="text-left rounded-xl bg-[#161c24] border border-white/10 hover:border-[#d99b38]/60 p-5 space-y-1.5 transition-colors"
                >
                  <div className="text-xs text-[#63a9e8] font-medium">Cooperative Guild Raids</div>
                  <div className="font-display text-2xl font-bold text-[#f6efe0]">
                    {currentGuild ? `[${currentGuild.tag}] ${currentGuild.name}` : 'Join or Charter a Squad'}
                  </div>
                  <p className="text-xs text-[#9aa3ad]">
                    Pool damage together against {activeExpansion.bossName} every week.
                  </p>
                </button>
              </section>
            </div>
          )}
        </main>

        {!matchState && (
          <AudioControlWidget
            musicEnabled={musicEnabled}
            musicVolume={musicVolume}
            musicSelection={musicSelection}
            activeTheme={activeMusicTheme}
            soundEnabled={soundEnabled}
            onToggleMusic={handleToggleMusic}
            onChangeVolume={handleChangeMusicVolume}
            onSelectTheme={handleSelectMusicTheme}
            onToggleSound={handleToggleSound}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
