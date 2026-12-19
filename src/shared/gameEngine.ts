import { getCardById, HEROES, TOKENS } from './cards.ts';
import { getIsoWeekKey } from './expansions.ts';
import type {
  CardDefinition,
  ClientGameAction,
  GameEvent,
  GameState,
  HeroClassId,
  MatchMode,
  MinionInstance,
  PlayerState,
} from './types.ts';

export const STARTING_HP = 25;
export const STARTING_MANA = 2;
export const MAX_MANA = 10;
export const MAX_BOARD_SIZE = 6;
export const MAX_HAND_SIZE = 9;
export const TURN_DURATION_MS = 45000;

let uidCounter = 1;
function makeUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function makeEvent(partial: Omit<GameEvent, 'id' | 'timestamp'>): GameEvent {
  return {
    id: makeUid('ev'),
    timestamp: Date.now(),
    ...partial,
  };
}

function createMinionFromDef(def: CardDefinition, summonedThisTurn: boolean): MinionInstance {
  const hasBlitz = def.keywords.includes('blitz');
  const hasRush = def.keywords.includes('rush');
  const hasOverload = def.keywords.includes('overload');
  const canAttackNow = hasBlitz || hasRush;
  return {
    uid: makeUid('m'),
    cardId: def.id,
    name: def.name,
    cost: def.cost,
    attack: def.attack ?? 1,
    health: def.health ?? 1,
    maxHealth: def.health ?? 1,
    keywords: [...def.keywords],
    spriteKey: def.spriteKey,
    accentColor: def.accentColor,
    canAttack: canAttackNow,
    attacksRemaining: canAttackNow ? (hasOverload ? 2 : 1) : 0,
    summonedThisTurn,
    hasShield: def.keywords.includes('shield'),
    hasGuard: def.keywords.includes('guard'),
    hasBlitz,
    hasRush,
    hasOverload,
    hasSiphon: def.keywords.includes('siphon'),
    rarity: def.rarity,
  };
}

function otherSide(side: 'p1' | 'p2'): 'p1' | 'p2' {
  return side === 'p1' ? 'p2' : 'p1';
}

function getHeroTargetId(side: 'p1' | 'p2'): string {
  return side === 'p1' ? 'hero_p1' : 'hero_p2';
}

export function drawCard(state: GameState, side: 'p1' | 'p2', events: GameEvent[]): void {
  const player = state[side];
  if (player.deck.length === 0) {
    player.fatigue += 1;
    applyDamageToHero(state, side, player.fatigue, events, 'fatigue', `Fatigue -${player.fatigue}`);
    return;
  }
  const cardId = player.deck.shift()!;
  if (player.hand.length >= MAX_HAND_SIZE) {
    events.push(
      makeEvent({
        type: 'destroy',
        actorSide: side,
        cardId,
        text: 'Hand full',
      }),
    );
    return;
  }
  player.hand.push({ uid: makeUid('h'), cardId });
  events.push(makeEvent({ type: 'draw', actorSide: side, cardId }));
}

function applyDamageToHero(
  state: GameState,
  side: 'p1' | 'p2',
  amount: number,
  events: GameEvent[],
  sourceId?: string,
  text?: string,
): number {
  const player = state[side];
  let remaining = Math.max(0, amount);
  if (remaining === 0) return 0;

  if (player.armor > 0) {
    const absorbed = Math.min(player.armor, remaining);
    player.armor -= absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    player.hp = Math.max(0, player.hp - remaining);
  }

  events.push(
    makeEvent({
      type: 'damage',
      actorSide: otherSide(side),
      sourceId,
      targetId: getHeroTargetId(side),
      amount,
      text,
    }),
  );

  if (state.mode === 'raid' && side === 'p2') {
    state.raidDamageDealt = (state.raidDamageDealt ?? 0) + amount;
  }

  return amount;
}

function applyDamageToMinion(
  state: GameState,
  side: 'p1' | 'p2',
  minionUid: string,
  amount: number,
  events: GameEvent[],
  sourceId?: string,
): number {
  const player = state[side];
  const minion = player.board.find((m) => m.uid === minionUid);
  if (!minion || amount <= 0) return 0;

  if (minion.hasShield) {
    minion.hasShield = false;
    events.push(
      makeEvent({
        type: 'shield_pop',
        actorSide: side,
        targetId: minion.uid,
        sourceId,
        text: 'Shielded!',
      }),
    );
    return 0;
  }

  minion.health -= amount;
  events.push(
    makeEvent({
      type: 'damage',
      actorSide: otherSide(side),
      sourceId,
      targetId: minion.uid,
      amount,
    }),
  );
  return amount;
}

function healHero(state: GameState, side: 'p1' | 'p2', amount: number, events: GameEvent[]): void {
  const player = state[side];
  if (amount <= 0) return;
  const before = player.hp;
  player.hp = Math.min(player.maxHp, player.hp + amount);
  const gained = player.hp - before;
  if (gained > 0) {
    events.push(
      makeEvent({
        type: 'heal',
        actorSide: side,
        targetId: getHeroTargetId(side),
        amount: gained,
      }),
    );
  }
}

function addArmor(state: GameState, side: 'p1' | 'p2', amount: number, events: GameEvent[]): void {
  if (amount <= 0) return;
  state[side].armor += amount;
  events.push(
    makeEvent({
      type: 'armor',
      actorSide: side,
      targetId: getHeroTargetId(side),
      amount,
    }),
  );
}

function cleanupDeadMinions(state: GameState, events: GameEvent[]): void {
  for (const side of ['p1', 'p2'] as const) {
    const survivors: MinionInstance[] = [];
    const fallen: MinionInstance[] = [];
    for (const m of state[side].board) {
      if (m.health <= 0) {
        fallen.push(m);
      } else {
        survivors.push(m);
      }
    }
    state[side].board = survivors;

    for (const dead of fallen) {
      events.push(
        makeEvent({
          type: 'destroy',
          actorSide: side,
          targetId: dead.uid,
          cardId: dead.cardId,
          cardName: dead.name,
        }),
      );
      const def = getCardById(dead.cardId);
      if (def.revengeEffect) {
        const opp = otherSide(side);
        if (def.revengeEffect.kind === 'damage_enemy_hero') {
          applyDamageToHero(state, opp, def.revengeEffect.value, events, dead.uid);
        } else if (def.revengeEffect.kind === 'draw_one') {
          drawCard(state, side, events);
        } else if (def.revengeEffect.kind === 'armor_hero') {
          addArmor(state, side, def.revengeEffect.value, events);
        } else if (def.revengeEffect.kind === 'summon_drone') {
          const token = TOKENS[def.revengeEffect.tokenId || 'noir_drone'];
          if (state[side].board.length < MAX_BOARD_SIZE) {
            state[side].board.push(createMinionFromDef(token, true));
          }
        }
      }
    }
  }
}

function checkGameOver(state: GameState, events: GameEvent[]): void {
  if (state.status === 'finished') return;
  const p1Dead = state.p1.hp <= 0;
  const p2Dead = state.p2.hp <= 0;
  if (p1Dead || p2Dead) {
    state.status = 'finished';
    if (p1Dead && p2Dead) {
      state.winnerSide = 'draw';
    } else {
      state.winnerSide = p2Dead ? 'p1' : 'p2';
    }
    events.push(
      makeEvent({
        type: 'game_over',
        actorSide: state.winnerSide === 'draw' ? undefined : state.winnerSide,
        text: state.winnerSide === 'draw' ? 'Draw' : `${state[state.winnerSide].name} wins`,
      }),
    );
  }
}

export function createGameState(params: {
  roomId: string;
  mode: MatchMode;
  p1: { id: string; name: string; heroClass: HeroClassId; deckIds: string[] };
  p2: { id: string; name: string; heroClass: HeroClassId; deckIds: string[] };
  raidBossHp?: number;
  raidBossMaxHp?: number;
}): GameState {
  const makePlayer = (
    p: { id: string; name: string; heroClass: HeroClassId; deckIds: string[] },
    isSecond: boolean,
  ): PlayerState => ({
    id: p.id,
    name: p.name,
    heroClass: p.heroClass,
    hp: isSecond && params.mode === 'raid' ? Math.min(35, Math.max(25, Math.round((params.raidBossHp ?? 30) / 25))) : STARTING_HP,
    maxHp: isSecond && params.mode === 'raid' ? Math.min(35, Math.max(25, Math.round((params.raidBossHp ?? 30) / 25))) : STARTING_HP,
    armor: isSecond && params.mode === 'raid' ? 4 : 0,
    heroAttack: 0,
    heroCanAttack: false,
    mana: isSecond ? STARTING_MANA - 1 : STARTING_MANA,
    maxMana: isSecond ? STARTING_MANA - 1 : STARTING_MANA,
    heroPowerUsed: false,
    deck: shuffle(p.deckIds),
    hand: [],
    board: [],
    fatigue: 0,
  });

  const state: GameState = {
    roomId: params.roomId,
    mode: params.mode,
    turnNumber: 1,
    activeSide: 'p1',
    turnEndsAt: Date.now() + TURN_DURATION_MS,
    turnDurationMs: TURN_DURATION_MS,
    p1: makePlayer(params.p1, false),
    p2: makePlayer(params.p2, true),
    winnerSide: null,
    status: 'active',
    lastEvents: [],
    expansionWeek: getIsoWeekKey(),
    raidBossHp: params.raidBossHp,
    raidBossMaxHp: params.raidBossMaxHp,
    raidDamageDealt: 0,
  };

  const initEvents: GameEvent[] = [];
  // Draw opening hands (fast-paced: 4 cards P1, 4 cards + Reserve Cell P2)
  for (let i = 0; i < 4; i += 1) {
    drawCard(state, 'p1', initEvents);
    drawCard(state, 'p2', initEvents);
  }
  state.p2.hand.push({ uid: makeUid('coin'), cardId: 'reserve_cell' });
  initEvents.push(
    makeEvent({
      type: 'turn_start',
      actorSide: 'p1',
      text: `${state.p1.name}'s turn`,
    }),
  );
  state.lastEvents = initEvents;
  return state;
}

export function hasGuardOnBoard(player: PlayerState): boolean {
  return player.board.some((m) => m.hasGuard && m.health > 0);
}

export function canTargetWithAttack(
  state: GameState,
  attackerSide: 'p1' | 'p2',
  attackerId: string,
  targetId: string,
): boolean {
  const player = state[attackerSide];
  const oppSide = otherSide(attackerSide);
  const opponent = state[oppSide];
  const guardExists = hasGuardOnBoard(opponent);

  if (attackerId === getHeroTargetId(attackerSide)) {
    if (!player.heroCanAttack || player.heroAttack <= 0) return false;
    if (targetId === getHeroTargetId(oppSide)) return !guardExists;
    const minion = opponent.board.find((m) => m.uid === targetId);
    if (!minion) return false;
    return !guardExists || minion.hasGuard;
  }

  const attacker = player.board.find((m) => m.uid === attackerId);
  if (!attacker || !attacker.canAttack || attacker.attacksRemaining <= 0) return false;

  if (targetId === getHeroTargetId(oppSide)) {
    if (guardExists) return false;
    // Rush minions cannot attack heroes on the turn summoned unless they also have Blitz
    if (attacker.summonedThisTurn && !attacker.hasBlitz) return false;
    return true;
  }

  const targetMinion = opponent.board.find((m) => m.uid === targetId);
  if (!targetMinion) return false;
  return !guardExists || targetMinion.hasGuard;
}

export function startTurn(state: GameState, side: 'p1' | 'p2', events: GameEvent[]): void {
  const player = state[side];
  state.activeSide = side;
  if (side === 'p1') state.turnNumber += 1;
  state.turnEndsAt = Date.now() + state.turnDurationMs;

  player.maxMana = Math.min(MAX_MANA, player.maxMana + 1);
  player.mana = player.maxMana;
  player.heroPowerUsed = false;
  player.heroAttack = 0;
  player.heroCanAttack = false;

  for (const m of player.board) {
    m.summonedThisTurn = false;
    m.attacksRemaining = m.hasOverload ? 2 : 1;
    m.canAttack = true;
  }

  drawCard(state, side, events);
  events.push(
    makeEvent({
      type: 'turn_start',
      actorSide: side,
      text: `${player.name}'s turn`,
    }),
  );
}

function applyOverclock(
  state: GameState,
  side: 'p1' | 'p2',
  def: CardDefinition,
  playedMinion: MinionInstance | null,
  events: GameEvent[],
): void {
  if (!def.overclockBonus || state[side].mana !== 0) return;
  const opp = otherSide(side);
  events.push(
    makeEvent({
      type: 'overclock',
      actorSide: side,
      cardId: def.id,
      text: 'Overclock!',
    }),
  );
  if (def.overclockBonus.kind === 'draw_one') {
    drawCard(state, side, events);
  } else if (def.overclockBonus.kind === 'damage_enemy_hero') {
    applyDamageToHero(state, opp, def.overclockBonus.value, events, def.id);
  } else if (def.overclockBonus.kind === 'armor_hero') {
    addArmor(state, side, def.overclockBonus.value, events);
  } else if (def.overclockBonus.kind === 'buff_self' && playedMinion) {
    playedMinion.attack += def.overclockBonus.value;
    playedMinion.health += def.overclockBonus.value;
    playedMinion.maxHealth += def.overclockBonus.value;
  }
}

function isValidTargetId(
  state: GameState,
  casterSide: 'p1' | 'p2',
  targetId: string | undefined,
  mode: 'any' | 'enemy' | 'enemy_minion' | 'friendly_minion',
): boolean {
  if (!targetId) return false;
  const opp = otherSide(casterSide);
  if (mode === 'enemy_minion') {
    return state[opp].board.some((m) => m.uid === targetId);
  }
  if (mode === 'friendly_minion') {
    return state[casterSide].board.some((m) => m.uid === targetId);
  }
  if (mode === 'enemy') {
    return targetId === getHeroTargetId(opp) || state[opp].board.some((m) => m.uid === targetId);
  }
  return (
    targetId === getHeroTargetId(opp) ||
    targetId === getHeroTargetId(casterSide) ||
    state[opp].board.some((m) => m.uid === targetId) ||
    state[casterSide].board.some((m) => m.uid === targetId)
  );
}

function resolveTargetDamage(
  state: GameState,
  casterSide: 'p1' | 'p2',
  targetId: string,
  amount: number,
  events: GameEvent[],
  sourceId?: string,
): void {
  const opp = otherSide(casterSide);
  if (targetId === getHeroTargetId(opp)) {
    applyDamageToHero(state, opp, amount, events, sourceId);
    return;
  }
  if (targetId === getHeroTargetId(casterSide)) {
    applyDamageToHero(state, casterSide, amount, events, sourceId);
    return;
  }
  if (state[opp].board.some((m) => m.uid === targetId)) {
    applyDamageToMinion(state, opp, targetId, amount, events, sourceId);
    return;
  }
  if (state[casterSide].board.some((m) => m.uid === targetId)) {
    applyDamageToMinion(state, casterSide, targetId, amount, events, sourceId);
  }
}

export function applyGameAction(
  state: GameState,
  side: 'p1' | 'p2',
  action: ClientGameAction,
): { ok: boolean; error?: string; state: GameState } {
  if (state.status !== 'active') {
    return { ok: false, error: 'Match has already finished.', state };
  }

  const events: GameEvent[] = [];

  if (action.type === 'emote') {
    events.push(
      makeEvent({
        type: 'emote',
        actorSide: side,
        text: (action.emoteText || 'Well played!').slice(0, 40),
      }),
    );
    state.lastEvents = events;
    return { ok: true, state };
  }

  if (action.type === 'concede') {
    state.status = 'finished';
    state.winnerSide = otherSide(side);
    events.push(
      makeEvent({
        type: 'game_over',
        actorSide: state.winnerSide,
        text: `${state[side].name} conceded`,
      }),
    );
    state.lastEvents = events;
    return { ok: true, state };
  }

  if (state.activeSide !== side) {
    return { ok: false, error: 'Not your turn.', state };
  }

  const player = state[side];
  const oppSide = otherSide(side);
  const opponent = state[oppSide];

  if (action.type === 'end_turn') {
    startTurn(state, oppSide, events);
    checkGameOver(state, events);
    state.lastEvents = events;
    return { ok: true, state };
  }

  if (action.type === 'hero_power') {
    const hero = HEROES[player.heroClass];
    if (player.heroPowerUsed) return { ok: false, error: 'Hero power already used this turn.', state };
    if (player.mana < hero.powerCost) return { ok: false, error: 'Not enough Brass.', state };

    if (hero.powerNeedsTarget !== 'none' && !isValidTargetId(state, side, action.targetId, hero.powerNeedsTarget)) {
      return { ok: false, error: 'Select a valid target for your hero power.', state };
    }

    player.mana -= hero.powerCost;
    player.heroPowerUsed = true;
    events.push(
      makeEvent({
        type: 'hero_power',
        actorSide: side,
        targetId: action.targetId,
        cardName: hero.powerName,
      }),
    );

    if (player.heroClass === 'stardust') {
      resolveTargetDamage(state, side, action.targetId!, 2, events, 'hero_power');
    } else if (player.heroClass === 'fantomah') {
      resolveTargetDamage(state, side, action.targetId!, 1, events, 'hero_power');
    } else if (player.heroClass === 'black_terror') {
      addArmor(state, side, 2, events);
      player.heroAttack += 1;
      player.heroCanAttack = true;
    } else if (player.heroClass === 'miss_fury') {
      if (player.board.length < MAX_BOARD_SIZE) {
        player.board.push(createMinionFromDef(TOKENS.noir_drone, true));
      }
    }

    cleanupDeadMinions(state, events);
    checkGameOver(state, events);
    state.lastEvents = events;
    return { ok: true, state };
  }

  if (action.type === 'play_card') {
    const idx = player.hand.findIndex((c) => c.uid === action.cardUid);
    if (idx === -1) return { ok: false, error: 'Card not in hand.', state };
    const handCard = player.hand[idx];
    const def = getCardById(handCard.cardId);

    if (player.mana < def.cost) return { ok: false, error: 'Not enough Brass.', state };
    if (def.type === 'minion' && player.board.length >= MAX_BOARD_SIZE) {
      return { ok: false, error: 'Your board is full.', state };
    }

    // Validate required targets strictly before consuming card/Brass
    let resolvedTarget = action.targetId;
    if (def.needsTarget === 'enemy_minion') {
      if (!isValidTargetId(state, side, resolvedTarget, 'enemy_minion')) {
        return { ok: false, error: 'Select an enemy unit.', state };
      }
    } else if (def.needsTarget === 'friendly_minion') {
      if (!isValidTargetId(state, side, resolvedTarget, 'friendly_minion')) {
        return { ok: false, error: 'Select a friendly unit.', state };
      }
    } else if (def.needsTarget === 'enemy') {
      if (!isValidTargetId(state, side, resolvedTarget, 'enemy')) {
        return { ok: false, error: 'Select an enemy target.', state };
      }
    } else if (def.needsTarget === 'any' && def.type === 'spell') {
      if (!isValidTargetId(state, side, resolvedTarget, 'any')) {
        return { ok: false, error: 'Select a valid target.', state };
      }
    } else if (def.needsTarget === 'any' && def.type === 'minion') {
      if (!isValidTargetId(state, side, resolvedTarget, 'any')) {
        resolvedTarget = getHeroTargetId(oppSide);
      }
    }

    player.hand.splice(idx, 1);
    player.mana -= def.cost;

    events.push(
      makeEvent({
        type: 'card_played',
        actorSide: side,
        cardId: def.id,
        cardName: def.name,
        targetId: resolvedTarget,
      }),
    );

    if (def.type === 'minion') {
      const instance = createMinionFromDef(def, true);
      const insertAt =
        typeof action.position === 'number'
          ? Math.max(0, Math.min(player.board.length, action.position))
          : player.board.length;
      player.board.splice(insertAt, 0, instance);

      if (def.surgeEffect) {
        const s = def.surgeEffect;
        if (s.kind === 'damage_enemy_hero') {
          applyDamageToHero(state, oppSide, s.value, events, instance.uid);
        } else if (s.kind === 'damage_random_enemy') {
          applyDamageToHero(state, oppSide, s.value, events, instance.uid);
          for (const m of opponent.board) {
            applyDamageToMinion(state, oppSide, m.uid, s.value, events, instance.uid);
          }
        } else if (s.kind === 'damage_target' && resolvedTarget) {
          resolveTargetDamage(state, side, resolvedTarget, s.value, events, instance.uid);
        } else if (s.kind === 'draw_one') {
          drawCard(state, side, events);
        } else if (s.kind === 'armor_hero') {
          addArmor(state, side, s.value, events);
        } else if (s.kind === 'heal_hero') {
          healHero(state, side, s.value, events);
        } else if (s.kind === 'buff_all_friendly') {
          for (const m of player.board) {
            if (m.uid === instance.uid) continue;
            m.attack += s.value;
            m.health += s.value;
            m.maxHealth += s.value;
          }
        } else if (s.kind === 'summon_drone') {
          const token = TOKENS[s.tokenId || 'noir_drone'];
          for (let i = 0; i < s.value; i += 1) {
            if (player.board.length < MAX_BOARD_SIZE) {
              player.board.push(createMinionFromDef(token, true));
            }
          }
        }
      }

      applyOverclock(state, side, def, instance, events);
    } else if (def.spellEffect) {
      const sp = def.spellEffect;
      if (sp.kind === 'gain_mana') {
        player.mana = Math.min(MAX_MANA, player.mana + sp.value);
      } else if (sp.kind === 'damage_target' && resolvedTarget) {
        resolveTargetDamage(state, side, resolvedTarget, sp.value, events, def.id);
        if (sp.secondaryValue) {
          for (let i = 0; i < sp.secondaryValue; i += 1) drawCard(state, side, events);
        }
      } else if (sp.kind === 'damage_enemy_hero') {
        applyDamageToHero(state, oppSide, sp.value, events, def.id);
      } else if (sp.kind === 'damage_all_enemies') {
        for (const m of opponent.board) {
          applyDamageToMinion(state, oppSide, m.uid, sp.value, events, def.id);
        }
      } else if (sp.kind === 'armor_and_draw') {
        addArmor(state, side, sp.value, events);
        for (let i = 0; i < (sp.secondaryValue ?? 1); i += 1) {
          drawCard(state, side, events);
        }
      } else if (sp.kind === 'buff_target' && resolvedTarget) {
        const m = player.board.find((u) => u.uid === resolvedTarget);
        if (m) {
          m.attack += sp.value;
          m.health += sp.secondaryValue ?? sp.value;
          m.maxHealth += sp.secondaryValue ?? sp.value;
        }
      } else if (sp.kind === 'buff_all_friendly') {
        for (const m of player.board) {
          m.attack += sp.value;
          m.health += sp.secondaryValue ?? sp.value;
          m.maxHealth += sp.secondaryValue ?? sp.value;
        }
        drawCard(state, side, events);
      } else if (sp.kind === 'summon_tokens') {
        const token = TOKENS[sp.tokenId || 'noir_drone'];
        for (let i = 0; i < sp.value; i += 1) {
          if (player.board.length < MAX_BOARD_SIZE) {
            player.board.push(createMinionFromDef(token, true));
          }
        }
      } else if (sp.kind === 'destroy_enemy_minion' && resolvedTarget) {
        const m = opponent.board.find((u) => u.uid === resolvedTarget);
        if (m) {
          m.health = 0;
        }
      } else if (sp.kind === 'heal_hero') {
        healHero(state, side, sp.value, events);
      }

      applyOverclock(state, side, def, null, events);
    }

    cleanupDeadMinions(state, events);
    checkGameOver(state, events);
    state.lastEvents = events;
    return { ok: true, state };
  }

  if (action.type === 'attack') {
    const attackerId = action.attackerId;
    const targetId = action.targetId;
    if (!attackerId || !targetId) return { ok: false, error: 'Missing attacker or target.', state };
    if (!canTargetWithAttack(state, side, attackerId, targetId)) {
      return { ok: false, error: 'Invalid attack target.', state };
    }

    events.push(
      makeEvent({
        type: 'attack',
        actorSide: side,
        sourceId: attackerId,
        targetId,
      }),
    );

    if (attackerId === getHeroTargetId(side)) {
      const dmg = player.heroAttack;
      player.heroCanAttack = false;
      player.heroAttack = 0;
      if (targetId === getHeroTargetId(oppSide)) {
        applyDamageToHero(state, oppSide, dmg, events, attackerId);
      } else {
        const defender = opponent.board.find((m) => m.uid === targetId)!;
        const backDmg = defender.attack;
        applyDamageToMinion(state, oppSide, defender.uid, dmg, events, attackerId);
        applyDamageToHero(state, side, backDmg, events, defender.uid);
      }
    } else {
      const attacker = player.board.find((m) => m.uid === attackerId)!;
      attacker.attacksRemaining -= 1;
      attacker.canAttack = attacker.attacksRemaining > 0;

      if (targetId === getHeroTargetId(oppSide)) {
        const dealt = applyDamageToHero(state, oppSide, attacker.attack, events, attacker.uid);
        if (attacker.hasSiphon && dealt > 0) {
          healHero(state, side, dealt, events);
        }
      } else {
        const defender = opponent.board.find((m) => m.uid === targetId)!;
        const dealt = applyDamageToMinion(state, oppSide, defender.uid, attacker.attack, events, attacker.uid);
        applyDamageToMinion(state, side, attacker.uid, defender.attack, events, defender.uid);
        if (attacker.hasSiphon && dealt > 0) {
          healHero(state, side, dealt, events);
        }
      }
    }

    cleanupDeadMinions(state, events);
    checkGameOver(state, events);
    state.lastEvents = events;
    return { ok: true, state };
  }

  return { ok: false, error: 'Unknown action.', state };
}

/**
 * Computes a single smart, fast-paced move for the Practice / Guild Raid Boss AI.
 * Never used to simulate human opponents in online multiplayer queues.
 */
export function computeNextAiAction(state: GameState, side: 'p1' | 'p2'): ClientGameAction {
  const player = state[side];
  const oppSide = otherSide(side);
  const opponent = state[oppSide];

  // 1. Play highest-value affordable card
  const playable = player.hand
    .map((hc) => ({ hc, def: getCardById(hc.cardId) }))
    .filter(({ def }) => {
      if (def.cost > player.mana) return false;
      if (def.type === 'minion' && player.board.length >= MAX_BOARD_SIZE) return false;
      if (def.needsTarget === 'enemy_minion' && opponent.board.length === 0) return false;
      if (def.needsTarget === 'friendly_minion' && player.board.length === 0) return false;
      return true;
    })
    .sort((a, b) => b.def.cost - a.def.cost);

  if (playable.length > 0) {
    const pick = playable[0];
    let targetId: string | undefined;
    if (pick.def.needsTarget === 'enemy_minion') {
      const sorted = [...opponent.board].sort((a, b) => b.attack - a.attack);
      targetId = sorted[0]?.uid;
    } else if (pick.def.needsTarget === 'friendly_minion') {
      const sorted = [...player.board].sort((a, b) => b.health - a.health);
      targetId = sorted[0]?.uid;
    } else if (pick.def.needsTarget === 'any') {
      const killable = opponent.board.find((m) => m.health <= (pick.def.spellEffect?.value ?? pick.def.surgeEffect?.value ?? 2));
      targetId = killable ? killable.uid : getHeroTargetId(oppSide);
    }
    return { type: 'play_card', cardUid: pick.hc.uid, targetId };
  }

  // 2. Hero power if affordable
  const hero = HEROES[player.heroClass];
  if (!player.heroPowerUsed && player.mana >= hero.powerCost) {
    let targetId: string | undefined;
    if (hero.powerNeedsTarget !== 'none') {
      const low = opponent.board.find((m) => m.health <= 2);
      targetId = low ? low.uid : getHeroTargetId(oppSide);
    }
    return { type: 'hero_power', targetId };
  }

  // 3. Attack with ready minions
  const guards = opponent.board.filter((m) => m.hasGuard);
  for (const m of player.board) {
    if (!m.canAttack || m.attacksRemaining <= 0) continue;
    if (guards.length > 0) {
      return { type: 'attack', attackerId: m.uid, targetId: guards[0].uid };
    }
    // Check lethal on opponent hero
    if (!m.summonedThisTurn || m.hasBlitz) {
      if (m.attack >= opponent.hp) {
        return { type: 'attack', attackerId: m.uid, targetId: getHeroTargetId(oppSide) };
      }
      // Trade favorably if possible
      const goodTrade = opponent.board.find((e) => e.health <= m.attack && e.attack < m.health);
      if (goodTrade) {
        return { type: 'attack', attackerId: m.uid, targetId: goodTrade.uid };
      }
      return { type: 'attack', attackerId: m.uid, targetId: getHeroTargetId(oppSide) };
    }
    // Rush minion targets enemy minion
    if (opponent.board.length > 0) {
      return { type: 'attack', attackerId: m.uid, targetId: opponent.board[0].uid };
    }
  }

  // 4. Hero attack if buffed
  if (player.heroCanAttack && player.heroAttack > 0) {
    const targetId = guards.length > 0 ? guards[0].uid : getHeroTargetId(oppSide);
    return { type: 'attack', attackerId: getHeroTargetId(side), targetId };
  }

  return { type: 'end_turn' };
}

/**
 * Redacts opponent's secret hand card IDs before sending over the network.
 */
export function sanitizeStateForSide(state: GameState, side: 'p1' | 'p2'): GameState {
  const redactPlayer = (p: PlayerState): PlayerState => ({
    ...p,
    hand: p.hand.map((h) => ({ uid: h.uid, cardId: 'card_back' })),
    deck: p.deck.map(() => 'card_back'),
  });
  const sanitizedEvents = state.lastEvents.map((ev) =>
    ev.type === 'draw' && ev.actorSide !== side
      ? { ...ev, cardId: undefined, cardName: undefined }
      : ev,
  );
  return {
    ...state,
    p1: side === 'p1' ? state.p1 : redactPlayer(state.p1),
    p2: side === 'p2' ? state.p2 : redactPlayer(state.p2),
    lastEvents: sanitizedEvents,
  };
}
