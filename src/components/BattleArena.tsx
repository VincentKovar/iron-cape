import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Flag,
  MessageSquare,
  Music,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { GENERATED_ASSETS } from '../data/assets.ts';
import { audio } from '../lib/audio.ts';
import { getCardById, HEROES } from '../shared/cards.ts';
import { canTargetWithAttack } from '../shared/gameEngine.ts';
import type {
  CardDefinition,
  ClientGameAction,
  GameState,
  MinionInstance,
} from '../shared/types.ts';
import { CardView } from './CardView.tsx';
import { PixelSprite } from './PixelSprite.tsx';

interface BattleArenaProps {
  state: GameState;
  yourSide: 'p1' | 'p2';
  soundEnabled: boolean;
  musicEnabled: boolean;
  musicVolume: number;
  roomCode?: string;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onChangeMusicVolume: (vol: number) => void;
  onAction: (action: ClientGameAction) => void;
  onExit: () => void;
  onPlayAgain: () => void;
  resultSummary?: { mmrDelta: number; goldEarned: number; raidDamage?: number } | null;
}

interface FloatingText {
  id: string;
  targetId: string;
  text: string;
  color: string;
}

export function BattleArena({
  state,
  yourSide,
  soundEnabled,
  musicEnabled,
  musicVolume,
  roomCode,
  onToggleSound,
  onToggleMusic,
  onChangeMusicVolume,
  onAction,
  onExit,
  onPlayAgain,
  resultSummary,
}: BattleArenaProps) {
  const oppSide: 'p1' | 'p2' = yourSide === 'p1' ? 'p2' : 'p1';
  const me = state[yourSide];
  const opp = state[oppSide];
  const myHeroDef = HEROES[me.heroClass];
  const oppHeroDef = HEROES[opp.heroClass];
  const isMyTurn = state.activeSide === yourSide && state.status === 'active';
  const myHeroTargetId = yourSide === 'p1' ? 'hero_p1' : 'hero_p2';
  const oppHeroTargetId = oppSide === 'p1' ? 'hero_p1' : 'hero_p2';

  const [selectedCardUid, setSelectedCardUid] = useState<string | null>(null);
  const [selectedAttackerId, setSelectedAttackerId] = useState<string | null>(null);
  const [heroPowerTargeting, setHeroPowerTargeting] = useState(false);
  const [hoveredCard, setHoveredCard] = useState<CardDefinition | null>(null);
  const [emoteOpen, setEmoteOpen] = useState(false);
  const [emoteBubble, setEmoteBubble] = useState<{ side: 'p1' | 'p2'; text: string } | null>(null);

  const [turnBanner, setTurnBanner] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const [lungingId, setLungingId] = useState<string | null>(null);
  const [flashingIds, setFlashingIds] = useState<Record<string, boolean>>({});
  const [floaters, setFloaters] = useState<FloatingText[]>([]);
  const [timeLeftMs, setTimeLeftMs] = useState(state.turnDurationMs);

  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const lastFuseSecRef = useRef<number>(99);
  const timersRef = useRef<number[]>([]);

  const scheduleTimeout = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  // Countdown turn timer fuse
  useEffect(() => {
    if (state.status !== 'active') {
      setTimeLeftMs(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, state.turnEndsAt - Date.now());
      setTimeLeftMs(rem);
      const sec = Math.ceil(rem / 1000);
      if (isMyTurn && sec <= 10 && sec > 0 && sec !== lastFuseSecRef.current) {
        lastFuseSecRef.current = sec;
        audio.fuseTick();
      }
    };
    tick();
    const id = window.setInterval(tick, 150);
    return () => window.clearInterval(id);
  }, [state.turnEndsAt, state.status, isMyTurn]);

  // Clear selection when turn ends
  useEffect(() => {
    if (!isMyTurn) {
      setSelectedCardUid(null);
      setSelectedAttackerId(null);
      setHeroPowerTargeting(false);
    }
  }, [isMyTurn]);

  // Keyboard shortcuts: Escape cancels targeting, E ends turn
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
        return;
      }
      if (e.key === 'Escape') {
        setSelectedCardUid(null);
        setSelectedAttackerId(null);
        setHeroPowerTargeting(false);
      } else if (
        (e.key === 'e' || e.key === 'E') &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        isMyTurn
      ) {
        audio.buttonClick();
        onAction({ type: 'end_turn' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isMyTurn, onAction]);

  // Process newly emitted GameEvents for audio + animations
  useEffect(() => {
    const newEvents = state.lastEvents.filter((ev) => !seenEventIdsRef.current.has(ev.id));
    if (newEvents.length === 0) return;
    newEvents.forEach((ev) => seenEventIdsRef.current.add(ev.id));

    for (const ev of newEvents) {
      if (ev.type === 'turn_start') {
        lastFuseSecRef.current = 99;
        const label = ev.actorSide === yourSide ? 'Your Turn' : `${opp.name}'s Turn`;
        setTurnBanner(label);
        audio.turnStart();
        scheduleTimeout(() => setTurnBanner(null), 1150);
      } else if (ev.type === 'draw' && ev.actorSide === yourSide) {
        audio.cardDraw();
      } else if (ev.type === 'card_played') {
        const def = ev.cardId ? getCardById(ev.cardId) : null;
        if (def?.type === 'spell') {
          audio.spellCast();
        } else {
          audio.cardSlam();
          setShaking(true);
          scheduleTimeout(() => setShaking(false), 300);
        }
      } else if (ev.type === 'attack') {
        if (ev.sourceId) {
          setLungingId(ev.sourceId);
          scheduleTimeout(() => setLungingId(null), 380);
        }
      } else if (ev.type === 'damage') {
        const amt = ev.amount ?? 1;
        audio.attackHit(amt);
        if (amt >= 4) {
          setShaking(true);
          scheduleTimeout(() => setShaking(false), 320);
        }
        if (ev.targetId) {
          const tid = ev.targetId;
          setFlashingIds((prev) => ({ ...prev, [tid]: true }));
          scheduleTimeout(() => {
            setFlashingIds((prev) => {
              const next = { ...prev };
              delete next[tid];
              return next;
            });
          }, 290);
          const fid = `fl_${ev.id}`;
          const label = ev.text || `-${amt}`;
          setFloaters((prev) => [...prev, { id: fid, targetId: tid, text: label, color: '#ff6b6b' }]);
          scheduleTimeout(() => setFloaters((prev) => prev.filter((f) => f.id !== fid)), 950);
        }
      } else if (ev.type === 'heal' && ev.targetId) {
        audio.healChime();
        const fid = `fl_${ev.id}`;
        setFloaters((prev) => [...prev, { id: fid, targetId: ev.targetId!, text: `+${ev.amount ?? 1}`, color: '#52e0a1' }]);
        scheduleTimeout(() => setFloaters((prev) => prev.filter((f) => f.id !== fid)), 950);
      } else if (ev.type === 'armor' && ev.targetId) {
        audio.armorGain();
        const fid = `fl_${ev.id}`;
        setFloaters((prev) => [...prev, { id: fid, targetId: ev.targetId!, text: `+${ev.amount ?? 1} Armor`, color: '#f0bc63' }]);
        scheduleTimeout(() => setFloaters((prev) => prev.filter((f) => f.id !== fid)), 950);
      } else if (ev.type === 'shield_pop' && ev.targetId) {
        audio.shieldPop();
        const fid = `fl_${ev.id}`;
        setFloaters((prev) => [...prev, { id: fid, targetId: ev.targetId!, text: 'Shield!', color: '#70c4ff' }]);
        scheduleTimeout(() => setFloaters((prev) => prev.filter((f) => f.id !== fid)), 950);
      } else if (ev.type === 'overclock') {
        audio.overclock();
        setTurnBanner('Overclock!');
        scheduleTimeout(() => setTurnBanner(null), 900);
      } else if (ev.type === 'emote' && ev.actorSide && ev.text) {
        setEmoteBubble({ side: ev.actorSide, text: ev.text });
        scheduleTimeout(() => setEmoteBubble(null), 2200);
      } else if (ev.type === 'game_over') {
        if (state.winnerSide === yourSide) audio.victory();
        else if (state.winnerSide !== 'draw') audio.defeat();
      }
    }
  }, [state.lastEvents, state.winnerSide, yourSide, opp.name]);

  const selectedCardDef = useMemo(() => {
    if (!selectedCardUid) return null;
    const hc = me.hand.find((h) => h.uid === selectedCardUid);
    return hc ? getCardById(hc.cardId) : null;
  }, [selectedCardUid, me.hand]);

  const isTargetingActive = Boolean(selectedCardUid || selectedAttackerId || heroPowerTargeting);

  const validTargetSet = useMemo(() => {
    const set = new Set<string>();
    if (!isMyTurn) return set;

    if (selectedAttackerId) {
      if (canTargetWithAttack(state, yourSide, selectedAttackerId, oppHeroTargetId)) {
        set.add(oppHeroTargetId);
      }
      for (const m of opp.board) {
        if (canTargetWithAttack(state, yourSide, selectedAttackerId, m.uid)) {
          set.add(m.uid);
        }
      }
      return set;
    }

    if (heroPowerTargeting) {
      if (myHeroDef.powerNeedsTarget === 'any') {
        set.add(oppHeroTargetId);
        set.add(myHeroTargetId);
        opp.board.forEach((m) => set.add(m.uid));
        me.board.forEach((m) => set.add(m.uid));
      } else if (myHeroDef.powerNeedsTarget === 'enemy') {
        set.add(oppHeroTargetId);
        opp.board.forEach((m) => set.add(m.uid));
      }
      return set;
    }

    if (selectedCardDef) {
      if (selectedCardDef.needsTarget === 'enemy_minion') {
        opp.board.forEach((m) => set.add(m.uid));
      } else if (selectedCardDef.needsTarget === 'friendly_minion') {
        me.board.forEach((m) => set.add(m.uid));
      } else if (selectedCardDef.needsTarget === 'any') {
        set.add(oppHeroTargetId);
        set.add(myHeroTargetId);
        opp.board.forEach((m) => set.add(m.uid));
        me.board.forEach((m) => set.add(m.uid));
      }
    }
    return set;
  }, [
    isMyTurn,
    selectedAttackerId,
    heroPowerTargeting,
    selectedCardDef,
    state,
    yourSide,
    opp.board,
    me.board,
    oppHeroTargetId,
    myHeroTargetId,
    myHeroDef.powerNeedsTarget,
  ]);

  const handleCancelSelection = () => {
    setSelectedCardUid(null);
    setSelectedAttackerId(null);
    setHeroPowerTargeting(false);
  };

  const handleHandCardClick = (uid: string, def: CardDefinition) => {
    if (!isMyTurn) return;
    if (me.mana < def.cost) return;
    if (def.type === 'minion' && me.board.length >= 6) return;

    // Auto-play untargeted cards cleanly on single click (fast-paced!)
    if (!def.needsTarget) {
      audio.buttonClick();
      onAction({ type: 'play_card', cardUid: uid });
      handleCancelSelection();
      return;
    }

    // If minion has optional target and no targetable enemy minions, auto-hit enemy hero
    if (def.needsTarget === 'enemy_minion' && opp.board.length === 0) return;
    if (def.needsTarget === 'friendly_minion' && me.board.length === 0) return;

    if (selectedCardUid === uid) {
      handleCancelSelection();
    } else {
      audio.buttonClick();
      setSelectedAttackerId(null);
      setHeroPowerTargeting(false);
      setSelectedCardUid(uid);
    }
  };

  const handleHeroPowerClick = () => {
    if (!isMyTurn || me.heroPowerUsed || me.mana < myHeroDef.powerCost) return;
    if (myHeroDef.powerNeedsTarget === 'none') {
      audio.buttonClick();
      onAction({ type: 'hero_power' });
      handleCancelSelection();
      return;
    }
    if (heroPowerTargeting) {
      handleCancelSelection();
    } else {
      audio.buttonClick();
      setSelectedCardUid(null);
      setSelectedAttackerId(null);
      setHeroPowerTargeting(true);
    }
  };

  const handleTargetClick = (targetId: string) => {
    if (!validTargetSet.has(targetId)) return;
    if (selectedAttackerId) {
      onAction({ type: 'attack', attackerId: selectedAttackerId, targetId });
      handleCancelSelection();
    } else if (heroPowerTargeting) {
      onAction({ type: 'hero_power', targetId });
      handleCancelSelection();
    } else if (selectedCardUid) {
      onAction({ type: 'play_card', cardUid: selectedCardUid, targetId });
      handleCancelSelection();
    }
  };

  const handleMyMinionClick = (m: MinionInstance) => {
    if (validTargetSet.has(m.uid) && (selectedCardUid || heroPowerTargeting)) {
      handleTargetClick(m.uid);
      return;
    }
    if (!isMyTurn || !m.canAttack || m.attacksRemaining <= 0) return;
    if (selectedAttackerId === m.uid) {
      handleCancelSelection();
    } else {
      audio.buttonClick();
      setSelectedCardUid(null);
      setHeroPowerTargeting(false);
      setSelectedAttackerId(m.uid);
    }
  };

  const handleMyHeroClick = () => {
    if (validTargetSet.has(myHeroTargetId) && (selectedCardUid || heroPowerTargeting)) {
      handleTargetClick(myHeroTargetId);
      return;
    }
    if (!isMyTurn || !me.heroCanAttack || me.heroAttack <= 0) return;
    if (selectedAttackerId === myHeroTargetId) {
      handleCancelSelection();
    } else {
      audio.buttonClick();
      setSelectedCardUid(null);
      setHeroPowerTargeting(false);
      setSelectedAttackerId(myHeroTargetId);
    }
  };

  const renderFloatersFor = (targetId: string) =>
    floaters
      .filter((f) => f.targetId === targetId)
      .map((f) => (
        <div
          key={f.id}
          className="anim-damage-float pointer-events-none absolute left-1/2 top-1/3 z-50 font-display text-4xl font-extrabold drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] whitespace-nowrap"
          style={{ color: f.color }}
        >
          {f.text}
        </div>
      ));

  const renderBoardMinion = (m: MinionInstance, side: 'mine' | 'enemy') => {
    const isTargetable = validTargetSet.has(m.uid);
    const isSelected = selectedAttackerId === m.uid;
    const isReady = side === 'mine' && isMyTurn && m.canAttack && m.attacksRemaining > 0;
    const isLunging = lungingId === m.uid;
    const isFlashing = Boolean(flashingIds[m.uid]);

    return (
      <button
        key={m.uid}
        type="button"
        onClick={() => (side === 'mine' ? handleMyMinionClick(m) : handleTargetClick(m.uid))}
        onMouseEnter={() => setHoveredCard(getCardById(m.cardId))}
        onMouseLeave={() => setHoveredCard(null)}
        className={`relative anim-card-slam w-[94px] sm:w-[106px] h-[118px] sm:h-[132px] rounded-xl border-2 bg-gradient-to-b from-[#232d38] to-[#13181f] p-1.5 flex flex-col items-center justify-between transition-transform duration-150 ${
          m.hasGuard ? 'border-[#f0bc63] shadow-[0_0_16px_rgba(240,188,99,0.45)]' : 'border-[#6e7d8c]'
        } ${isTargetable ? 'ring-3 ring-[#ff5c5c] cursor-crosshair scale-105' : ''} ${
          isSelected ? 'ring-3 ring-[#f0bc63] -translate-y-2 scale-105' : ''
        } ${isReady && !isSelected && !isTargetable ? 'ring-2 ring-[#38b57f] anim-ready-bob' : ''} ${
          isLunging ? (side === 'mine' ? 'anim-lunge-up z-40' : 'anim-lunge-down z-40') : ''
        } ${isFlashing ? 'anim-hit-flash' : ''}`}
      >
        {m.hasShield && (
          <div className="pointer-events-none absolute -inset-1 rounded-xl border-2 border-[#70c4ff]/80 bg-[#70c4ff]/10 shadow-[0_0_14px_rgba(112,196,255,0.45)]" />
        )}

        <div className="w-full h-[74px] sm:h-[84px] rounded-lg overflow-hidden bg-[#0e1217] border border-white/10">
          <PixelSprite spriteKey={m.spriteKey} accentColor={m.accentColor} animate />
        </div>

        <div className="w-full text-[10px] sm:text-[11px] font-display font-bold text-[#f6efe0] leading-none truncate text-center">
          {m.name}
        </div>

        {/* Keyword mini icons */}
        <div className="flex items-center gap-1 text-[9px] text-[#f0bc63]">
          {m.hasGuard && <Shield className="w-3 h-3 fill-[#d99b38]/40" />}
          {m.hasOverload && <Zap className="w-3 h-3" />}
          {m.hasSiphon && <Sparkles className="w-3 h-3 text-[#38b57f]" />}
        </div>

        {/* Attack badge */}
        <div className="absolute -bottom-2 -left-2 w-7 h-7 rounded-full border-2 border-[#f0bc63] bg-[#8f5e16] text-white font-display text-lg font-bold flex items-center justify-center tabular-nums shadow">
          {m.attack}
        </div>

        {/* Health badge */}
        <div
          className={`absolute -bottom-2 -right-2 w-7 h-7 rounded-full border-2 font-display text-lg font-bold flex items-center justify-center tabular-nums shadow ${
            m.health < m.maxHealth
              ? 'border-[#ff9c9c] bg-[#b82929] text-[#ffdcdc]'
              : 'border-[#e08989] bg-[#7f2424] text-white'
          }`}
        >
          {m.health}
        </div>

        {renderFloatersFor(m.uid)}
      </button>
    );
  };

  const fusePct = Math.max(0, Math.min(100, (timeLeftMs / state.turnDurationMs) * 100));
  const fuseUrgent = timeLeftMs <= 12000 && state.status === 'active';

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        handleCancelSelection();
      }}
      className={`relative min-h-[calc(100vh-57px)] w-full overflow-hidden flex flex-col justify-between bg-[#0b1015] ${
        shaking ? 'anim-board-shake' : ''
      }`}
    >
      {/* Zeppelin Deck Background Image + Readability Scrim */}
      <img
        src={GENERATED_ASSETS.arenaDeck}
        alt="Zeppelin command battle table"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-55"
      />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(20,34,30,0.38)_0%,rgba(10,14,19,0.88)_100%)]" />

      {/* Top HUD Bar (Controls & Opponent Info) */}
      <div className="relative z-30 flex items-center justify-between gap-4 px-4 py-2 bg-[#0e1217]/80 border-b border-[#d99b38]/20">
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#c8c0af]">
          <span className="text-[#f0bc63] font-semibold uppercase tracking-wide">{state.mode}</span>
          <span>·</span>
          <span>Turn {state.turnNumber}</span>
          {roomCode && (
            <>
              <span>·</span>
              <span className="text-[#f6efe0]">Room {roomCode}</span>
            </>
          )}
          {state.mode === 'raid' && (
            <>
              <span>·</span>
              <span className="text-[#ff8f8f]">Raid DMG: {state.raidDamageDealt ?? 0}</span>
            </>
          )}
        </div>

        <div data-audio-control="true" className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#161c24] border border-white/10">
            <button
              type="button"
              onClick={onToggleMusic}
              aria-pressed={musicEnabled}
              aria-label={musicEnabled ? 'Mute music' : 'Play music'}
              title={musicEnabled ? 'Mute music' : 'Play 1930s music'}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                musicEnabled && musicVolume > 0
                  ? 'bg-[#d99b38] text-[#0e1217] hover:bg-[#f0bc63]'
                  : 'text-[#9aa3ad] hover:text-[#f6efe0] hover:bg-white/10'
              }`}
            >
              {musicEnabled && musicVolume > 0 ? (
                <Music className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">{musicEnabled && musicVolume > 0 ? 'Music' : 'Muted'}</span>
            </button>
            <input
              type="range"
              aria-label="Music volume"
              min={0}
              max={100}
              value={Math.round(musicVolume * 100)}
              onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
              className="hidden sm:block w-16 accent-[#d99b38] cursor-pointer"
            />
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded border text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              soundEnabled
                ? 'bg-[#161c24] border-[#38b57f]/40 text-[#52e0a1] hover:border-[#38b57f]'
                : 'bg-[#161c24] border-white/10 text-[#9aa3ad] hover:border-[#d99b38]'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{soundEnabled ? 'SFX' : 'Muted'}</span>
          </button>
          <button
            type="button"
            onClick={() => setEmoteOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#161c24] border border-white/10 text-xs text-[#ede6d6] hover:border-[#d99b38]"
          >
            <MessageSquare className="w-3.5 h-3.5" /> Emote
          </button>
          <button
            type="button"
            onClick={() => {
              if (state.status === 'active') onAction({ type: 'concede' });
              else onExit();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#161c24] border border-white/10 text-xs text-[#e08989] hover:border-[#c93b3b]"
          >
            <Flag className="w-3.5 h-3.5" /> {state.status === 'active' ? 'Concede' : 'Leave'}
          </button>
        </div>

        {emoteOpen && (
          <div className="absolute right-4 top-12 z-40 rounded-lg brass-bezel p-2 flex flex-col gap-1 min-w-[140px]">
            {['Greetings!', 'Well played!', 'Brilliant!', 'Watch out!'].map((text) => (
              <button
                key={text}
                type="button"
                onClick={() => {
                  onAction({ type: 'emote', emoteText: text });
                  setEmoteOpen(false);
                }}
                className="text-left px-3 py-1.5 rounded text-xs text-[#f6efe0] hover:bg-[#d99b38]/20"
              >
                {text}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Center Battle Surface */}
      <div className="relative z-10 flex-1 max-w-[1220px] w-full mx-auto px-3 sm:px-6 py-3 flex flex-col justify-between gap-3">
        {/* Opponent Hero & Hand Back */}
        <div className="flex items-center justify-between gap-4">
          <div className="hidden md:flex items-center gap-1">
            {opp.hand.slice(0, 7).map((hc) => (
              <div
                key={hc.uid}
                className="w-9 h-12 rounded border border-[#d99b38]/40 bg-[#1a222d] overflow-hidden -ml-2 first:ml-0 shadow"
              >
                <PixelSprite spriteKey="card_back" />
              </div>
            ))}
            <span className="ml-2 text-xs font-mono text-[#c8c0af] tabular-nums">
              {opp.hand.length} cards · {opp.deck.length} left
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleTargetClick(oppHeroTargetId)}
            className={`relative flex items-center gap-3 px-3 py-2 rounded-2xl brass-bezel transition-transform ${
              validTargetSet.has(oppHeroTargetId) ? 'ring-3 ring-[#ff5c5c] cursor-crosshair scale-105' : ''
            } ${flashingIds[oppHeroTargetId] ? 'anim-hit-flash' : ''}`}
          >
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 border-[#d99b38]">
              <PixelSprite spriteKey={oppHeroDef.id} />
            </div>
            <div className="text-left min-w-[110px]">
              <div className="font-display text-2xl font-bold text-[#f6efe0] leading-none truncate">
                {opp.name}
              </div>
              <div className="text-xs text-[#9aa3ad] mt-0.5">{oppHeroDef.name}</div>
              <div className="flex items-center gap-3 mt-1 font-mono text-sm font-bold tabular-nums">
                <span className="text-[#ff8a8a]">{opp.hp} HP</span>
                {opp.armor > 0 && <span className="text-[#f0bc63]">{opp.armor} Arm</span>}
              </div>
            </div>
            {emoteBubble?.side === oppSide && (
              <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-lg bg-[#f6efe0] text-[#0e1217] text-xs font-semibold shadow whitespace-nowrap">
                {emoteBubble.text}
              </div>
            )}
            {renderFloatersFor(oppHeroTargetId)}
          </button>

          <div className="hidden md:flex items-center gap-2 font-mono text-xs tabular-nums text-[#9aa3ad]">
            <span className="text-[#63a9e8] font-bold">Brass {opp.mana}/{opp.maxMana}</span>
          </div>
        </div>

        {/* Opponent Board */}
        <div className="min-h-[138px] flex items-center justify-center gap-2.5 sm:gap-3 flex-wrap">
          {opp.board.length === 0 ? (
            <span className="text-xs text-[#9aa3ad]/50 font-medium">Enemy line is clear</span>
          ) : (
            opp.board.map((m) => renderBoardMinion(m, 'enemy'))
          )}
        </div>

        {/* Center Brass Divider & Turn Timer Fuse */}
        <div className="relative flex items-center gap-3 my-1">
          <div className="flex-1 h-1.5 rounded-full bg-[#0e1217]/90 border border-[#d99b38]/25 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                fuseUrgent
                  ? 'bg-gradient-to-r from-[#ff4f4f] to-[#ffbd4f]'
                  : isMyTurn
                    ? 'bg-gradient-to-r from-[#2c8a62] to-[#38b57f]'
                    : 'bg-[#5f6b78]'
              }`}
              style={{ width: `${fusePct}%` }}
            />
          </div>

          <span className="text-xs font-mono tabular-nums text-[#c8c0af] w-8 text-center">
            {Math.ceil(timeLeftMs / 1000)}s
          </span>

          <button
            type="button"
            disabled={!isMyTurn}
            onClick={() => {
              audio.buttonClick();
              handleCancelSelection();
              onAction({ type: 'end_turn' });
            }}
            className={`px-5 py-2 rounded-lg font-display text-xl font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 ${
              isMyTurn
                ? 'bg-[#d99b38] hover:bg-[#f0bc63] text-[#0e1217] shadow-[0_0_20px_rgba(217,155,56,0.45)]'
                : 'bg-[#1f2833] text-[#6c7580] cursor-not-allowed'
            }`}
          >
            {isMyTurn ? 'End Turn' : 'Enemy Turn'}
          </button>
        </div>

        {/* Player Board */}
        <div className="min-h-[138px] flex items-center justify-center gap-2.5 sm:gap-3 flex-wrap">
          {me.board.length === 0 ? (
            <span className="text-xs text-[#9aa3ad]/60 font-medium">
              Click a glowing card in your hand to deploy
            </span>
          ) : (
            me.board.map((m) => renderBoardMinion(m, 'mine'))
          )}
        </div>

        {/* Player Hero, Hero Power & Brass Mana Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Player Hero Frame */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleMyHeroClick}
              className={`relative flex items-center gap-3 px-3 py-2 rounded-2xl brass-bezel transition-transform ${
                me.heroCanAttack && me.heroAttack > 0 && isMyTurn ? 'ring-2 ring-[#38b57f]' : ''
              } ${validTargetSet.has(myHeroTargetId) ? 'ring-3 ring-[#f0bc63] cursor-crosshair' : ''} ${
                flashingIds[myHeroTargetId] ? 'anim-hit-flash' : ''
              }`}
            >
              <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 border-[#f0bc63]">
                <PixelSprite spriteKey={myHeroDef.id} />
              </div>
              <div className="text-left min-w-[100px]">
                <div className="font-display text-2xl font-bold text-[#f6efe0] leading-none truncate">
                  {me.name}
                </div>
                <div className="text-xs text-[#9aa3ad] mt-0.5">{myHeroDef.name}</div>
                <div className="flex items-center gap-2.5 mt-1 font-mono text-sm font-bold tabular-nums">
                  <span className="text-[#ff8a8a]">{me.hp} HP</span>
                  {me.armor > 0 && <span className="text-[#f0bc63]">{me.armor} Arm</span>}
                  {me.heroAttack > 0 && <span className="text-[#38b57f]">+{me.heroAttack} Atk</span>}
                </div>
              </div>
              {emoteBubble?.side === yourSide && (
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-lg bg-[#f6efe0] text-[#0e1217] text-xs font-semibold shadow whitespace-nowrap">
                  {emoteBubble.text}
                </div>
              )}
              {renderFloatersFor(myHeroTargetId)}
            </button>

            {/* Hero Power Button */}
            <button
              type="button"
              onClick={handleHeroPowerClick}
              disabled={!isMyTurn || me.heroPowerUsed || me.mana < myHeroDef.powerCost}
              title={myHeroDef.powerText}
              className={`px-3 py-2 rounded-xl border-2 text-left transition-colors ${
                heroPowerTargeting
                  ? 'bg-[#2a6db0] border-[#f0bc63] text-white'
                  : isMyTurn && !me.heroPowerUsed && me.mana >= myHeroDef.powerCost
                    ? 'bg-[#1a334d] border-[#f0bc63] text-[#f6efe0] hover:bg-[#244669]'
                    : 'bg-[#141920] border-white/10 text-[#6c7580] cursor-not-allowed'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Swords className="w-3.5 h-3.5 text-[#f0bc63]" />
                <span>{myHeroDef.powerName}</span>
                <span className="font-mono text-[#63a9e8]">{myHeroDef.powerCost}</span>
              </div>
              <div className="text-[10px] text-[#c8c0af] max-w-[140px] leading-tight mt-0.5">
                {me.heroPowerUsed ? 'Used this turn' : myHeroDef.powerText}
              </div>
            </button>
          </div>

          {/* Brass Mana Crystals */}
          <div className="flex items-center gap-2">
            <div className="text-right font-mono tabular-nums">
              <div className="text-sm font-bold text-[#63a9e8]">
                {me.mana}/{me.maxMana} Brass
              </div>
              <div className="text-[10px] text-[#9aa3ad]">{me.deck.length} left in deck</div>
            </div>
            <div className="flex items-center gap-1">
              {Array.from({ length: me.maxMana }).map((_, idx) => {
                const filled = idx < me.mana;
                return (
                  <div
                    key={idx}
                    className={`w-3.5 h-5 rounded-sm border transition-transform ${
                      filled
                        ? 'anim-mana-ignite bg-gradient-to-b from-[#7cc3ff] to-[#2863a3] border-[#f0bc63]'
                        : 'bg-[#141b24] border-white/15'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Targeting Prompt */}
        {isTargetingActive && (
          <div className="text-center text-xs text-[#f0bc63] font-medium">
            Select a highlighted target to resolve · Press Esc or right-click to cancel
          </div>
        )}

        {/* Player Hand */}
        <div className="flex items-end justify-center gap-1.5 sm:gap-2 pt-3 pb-2 overflow-x-auto brass-scroll">
          {me.hand.map((hc) => {
            const def = getCardById(hc.cardId);
            const canPlay =
              isMyTurn &&
              me.mana >= def.cost &&
              (def.type !== 'minion' || me.board.length < 6) &&
              (def.needsTarget !== 'enemy_minion' || opp.board.length > 0) &&
              (def.needsTarget !== 'friendly_minion' || me.board.length > 0);
            const overclockReady = Boolean(def.overclockBonus && me.mana === def.cost);

            return (
              <div key={hc.uid} className="anim-draw-in shrink-0">
                <CardView
                  card={def}
                  compact
                  playable={canPlay}
                  selected={selectedCardUid === hc.uid}
                  overclockReady={overclockReady}
                  onMouseEnter={() => {
                    setHoveredCard(def);
                    audio.cardHover();
                  }}
                  onMouseLeave={() => setHoveredCard(null)}
                  onClick={() => handleHandCardClick(hc.uid, def)}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Hover Card Zoom Preview */}
      {hoveredCard && (
        <div className="pointer-events-none hidden xl:block fixed right-5 top-1/2 -translate-y-1/2 z-30">
          <CardView card={hoveredCard} />
        </div>
      )}

      {/* Turn / Overclock Banner */}
      {turnBanner && (
        <div className="anim-turn-banner pointer-events-none fixed left-1/2 top-1/2 z-40 px-10 py-3 rounded-xl brass-bezel font-display text-5xl font-extrabold tracking-wider text-[#f0bc63] shadow-[0_0_40px_rgba(0,0,0,0.75)]">
          {turnBanner}
        </div>
      )}

      {/* Game Over Victory / Defeat Overlay */}
      {state.status === 'finished' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-w-md w-full rounded-2xl brass-bezel p-8 text-center space-y-5">
            <h2
              className={`font-display text-6xl font-extrabold tracking-wide ${
                state.winnerSide === yourSide ? 'text-[#f0bc63]' : 'text-[#e06363]'
              }`}
            >
              {state.winnerSide === 'draw'
                ? 'Draw'
                : state.winnerSide === yourSide
                  ? 'Victory'
                  : 'Defeat'}
            </h2>
            <p className="text-sm text-[#c8c0af]">
              Match concluded in <span className="font-mono text-[#f6efe0] tabular-nums">{state.turnNumber}</span> turns.
            </p>
            {resultSummary && (
              <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums py-2 border-y border-white/10">
                <div>
                  <div className="text-[#9aa3ad]">MMR Change</div>
                  <div className={`text-lg font-bold ${resultSummary.mmrDelta >= 0 ? 'text-[#38b57f]' : 'text-[#e06363]'}`}>
                    {resultSummary.mmrDelta >= 0 ? `+${resultSummary.mmrDelta}` : resultSummary.mmrDelta}
                  </div>
                </div>
                <div>
                  <div className="text-[#9aa3ad]">Gold Earned</div>
                  <div className="text-lg font-bold text-[#f0bc63]">+{resultSummary.goldEarned}</div>
                </div>
                {typeof resultSummary.raidDamage === 'number' && resultSummary.raidDamage > 0 && (
                  <div className="col-span-2 pt-2 border-t border-white/5">
                    <div className="text-[#9aa3ad]">Guild Raid Boss Damage Dealt</div>
                    <div className="text-lg font-bold text-[#ff8a8a]">{resultSummary.raidDamage} DMG</div>
                  </div>
                )}
              </div>
            )}
            <div className="flex gap-3 justify-center">
              <button
                type="button"
                onClick={onExit}
                className="px-5 py-2.5 rounded-lg bg-[#161c24] border border-white/15 text-sm font-semibold text-[#ede6d6] hover:border-[#d99b38]"
              >
                Return to Hub
              </button>
              <button
                type="button"
                onClick={onPlayAgain}
                className="px-5 py-2.5 rounded-lg bg-[#d99b38] hover:bg-[#f0bc63] text-[#0e1217] text-sm font-semibold"
              >
                Play Again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
