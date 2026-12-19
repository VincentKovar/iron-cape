export type HeroClassId = 'stardust' | 'fantomah' | 'black_terror' | 'miss_fury';

export type CardClass = HeroClassId | 'neutral';

export type CardType = 'minion' | 'spell';

export type CardRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type Keyword =
  | 'guard'
  | 'blitz'
  | 'rush'
  | 'shield'
  | 'overload'
  | 'surge'
  | 'revenge'
  | 'siphon'
  | 'overclock';

export type ExpansionId =
  | 'core'
  | 'skyship_siege'
  | 'foundry_noir'
  | 'atomic_frontiers'
  | 'midnight_syndicate';

export type RankTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond' | 'Legend';

export type DeckFormat = 'Standard' | 'Weekly' | 'Wild';

export type MatchMode = 'ranked' | 'multiplayer' | 'casual' | 'raid';

export type SpellEffectKind =
  | 'damage_target'
  | 'damage_enemy_hero'
  | 'damage_all_enemies'
  | 'damage_all_minions'
  | 'buff_target'
  | 'buff_all_friendly'
  | 'heal_hero'
  | 'armor_and_draw'
  | 'draw_cards'
  | 'summon_tokens'
  | 'gain_mana'
  | 'destroy_enemy_minion'
  | 'freeze_or_ping_all';

export type SurgeEffectKind =
  | 'damage_enemy_hero'
  | 'damage_random_enemy'
  | 'damage_target'
  | 'draw_one'
  | 'armor_hero'
  | 'heal_hero'
  | 'buff_friendly_random'
  | 'buff_all_friendly'
  | 'summon_drone'
  | 'gain_mana_temp';

export type RevengeEffectKind =
  | 'damage_enemy_hero'
  | 'draw_one'
  | 'summon_drone'
  | 'armor_hero';

export interface CardDefinition {
  id: string;
  name: string;
  subtitle: string;
  cost: number;
  type: CardType;
  cardClass: CardClass;
  rarity: CardRarity;
  expansion: ExpansionId;
  attack?: number;
  health?: number;
  keywords: Keyword[];
  text: string;
  lore: string;
  originYear: number;
  spriteKey: string;
  accentColor: string;
  needsTarget?: 'any' | 'enemy' | 'enemy_minion' | 'friendly_minion';
  spellEffect?: {
    kind: SpellEffectKind;
    value: number;
    secondaryValue?: number;
    tokenId?: string;
  };
  surgeEffect?: {
    kind: SurgeEffectKind;
    value: number;
    tokenId?: string;
  };
  revengeEffect?: {
    kind: RevengeEffectKind;
    value: number;
    tokenId?: string;
  };
  overclockBonus?: {
    kind: 'draw_one' | 'damage_enemy_hero' | 'armor_hero' | 'buff_self';
    value: number;
  };
}

export interface ExpansionSet {
  id: ExpansionId;
  name: string;
  weekLabel: string;
  tagline: string;
  bossName: string;
  accent: string;
  highlightMechanic: string;
}

export interface HeroDefinition {
  id: HeroClassId;
  name: string;
  title: string;
  originYear: number;
  faction: string;
  powerName: string;
  powerCost: number;
  powerText: string;
  powerNeedsTarget: 'none' | 'any' | 'enemy';
  accent: string;
  starterDeckIds: string[];
  lore: string;
}

export interface MinionInstance {
  uid: string;
  cardId: string;
  name: string;
  cost: number;
  attack: number;
  health: number;
  maxHealth: number;
  keywords: Keyword[];
  spriteKey: string;
  accentColor: string;
  canAttack: boolean;
  attacksRemaining: number;
  summonedThisTurn: boolean;
  hasShield: boolean;
  hasGuard: boolean;
  hasBlitz: boolean;
  hasRush: boolean;
  hasOverload: boolean;
  hasSiphon: boolean;
  rarity: CardRarity;
}

export interface HandCard {
  uid: string;
  cardId: string;
}

export interface PlayerState {
  id: string;
  name: string;
  heroClass: HeroClassId;
  hp: number;
  maxHp: number;
  armor: number;
  heroAttack: number;
  heroCanAttack: boolean;
  mana: number;
  maxMana: number;
  heroPowerUsed: boolean;
  deck: string[];
  hand: HandCard[];
  board: MinionInstance[];
  fatigue: number;
}

export type GameEventType =
  | 'card_played'
  | 'attack'
  | 'damage'
  | 'heal'
  | 'armor'
  | 'draw'
  | 'destroy'
  | 'shield_pop'
  | 'hero_power'
  | 'overclock'
  | 'turn_start'
  | 'emote'
  | 'game_over';

export interface GameEvent {
  id: string;
  type: GameEventType;
  actorSide?: 'p1' | 'p2';
  targetId?: string;
  sourceId?: string;
  amount?: number;
  cardId?: string;
  cardName?: string;
  text?: string;
  timestamp: number;
}

export interface GameState {
  roomId: string;
  mode: MatchMode;
  turnNumber: number;
  activeSide: 'p1' | 'p2';
  turnEndsAt: number;
  turnDurationMs: number;
  p1: PlayerState;
  p2: PlayerState;
  winnerSide: 'p1' | 'p2' | 'draw' | null;
  status: 'waiting' | 'active' | 'finished';
  lastEvents: GameEvent[];
  expansionWeek: string;
  raidBossHp?: number;
  raidBossMaxHp?: number;
  raidDamageDealt?: number;
}

export interface ClientGameAction {
  type:
    | 'play_card'
    | 'attack'
    | 'hero_power'
    | 'end_turn'
    | 'concede'
    | 'emote';
  cardUid?: string;
  targetId?: string;
  attackerId?: string;
  position?: number;
  emoteText?: string;
}

export interface PlayerProfile {
  uid: string;
  displayName: string;
  favoriteHeroId: HeroClassId;
  mmr: number;
  rankTier: RankTier;
  rankDivision: number;
  stars: number;
  wins: number;
  losses: number;
  winStreak: number;
  gold: number;
  dust: number;
  guildId: string;
}

export interface SavedDeck {
  id: string;
  ownerId: string;
  name: string;
  heroClass: HeroClassId;
  cardIds: string[];
  format: DeckFormat;
  wins: number;
  losses: number;
}

export interface DailyQuest {
  id: string;
  ownerId: string;
  questKey: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardGold: number;
  rewardGuildXp: number;
  claimed: boolean;
  dateKey: string;
}

export interface GuildSummary {
  id: string;
  name: string;
  tag: string;
  motto: string;
  leaderId: string;
  memberCount: number;
  level: number;
  xp: number;
  raidBossName: string;
  raidBossHp: number;
  raidBossMaxHp: number;
  weeklyKey: string;
}

export interface GuildMember {
  uid: string;
  displayName: string;
  role: 'leader' | 'officer' | 'member';
  contribution: number;
  raidDamage: number;
}

export interface GuildLogEntry {
  id: string;
  guildId: string;
  actorId: string;
  actorName: string;
  actionType: 'join' | 'raid_hit' | 'quest_xp' | 'create';
  message: string;
  damage: number;
  createdAtMs: number;
}

export interface MatchSummaryRecord {
  id: string;
  playerId: string;
  opponentName: string;
  mode: MatchMode;
  result: 'win' | 'loss' | 'draw';
  heroClass: HeroClassId;
  opponentClass: HeroClassId;
  turns: number;
  mmrDelta: number;
  expansionWeek: string;
}
