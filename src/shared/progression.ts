import type { DailyQuest, RankTier } from './types';

export interface RankInfo {
  tier: RankTier;
  division: number;
  stars: number;
  label: string;
}

export function computeRankFromMmr(mmr: number): RankInfo {
  const clamped = Math.max(0, Math.min(5000, Math.round(mmr)));
  if (clamped >= 2200) {
    return { tier: 'Legend', division: 1, stars: 5, label: `Legend · ${clamped}` };
  }
  const bands: Array<{ tier: RankTier; min: number; max: number }> = [
    { tier: 'Bronze', min: 0, max: 1099 },
    { tier: 'Silver', min: 1100, max: 1349 },
    { tier: 'Gold', min: 1350, max: 1599 },
    { tier: 'Platinum', min: 1600, max: 1899 },
    { tier: 'Diamond', min: 1900, max: 2199 },
  ];
  const band = bands.find((b) => clamped >= b.min && clamped <= b.max) || bands[0];
  const span = band.max - band.min + 1;
  const rel = clamped - band.min;
  const divIdx = Math.min(4, Math.floor((rel / span) * 5));
  const division = 5 - divIdx; // 5 down to 1 like Hearthstone
  const stars = Math.min(5, Math.floor((((rel % (span / 5)) / (span / 5)) * 5)));
  return {
    tier: band.tier,
    division,
    stars,
    label: `${band.tier} ${division}`,
  };
}

export function getTodayDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export const DAILY_QUEST_TEMPLATES = [
  {
    questKey: 'play_matches',
    title: 'Skyline Patrol',
    description: 'Play 2 matches in any mode.',
    target: 2,
    rewardGold: 80,
    rewardGuildXp: 60,
  },
  {
    questKey: 'win_ranked',
    title: 'Brass Ascendant',
    description: 'Win 1 Ranked or Multiplayer match.',
    target: 1,
    rewardGold: 120,
    rewardGuildXp: 100,
  },
  {
    questKey: 'deal_raid_damage',
    title: 'Zeppelin Broadside',
    description: 'Deal 30 damage across matches or guild raids.',
    target: 30,
    rewardGold: 100,
    rewardGuildXp: 120,
  },
];

export function buildDailyQuests(ownerId: string, dateKey = getTodayDateKey()): DailyQuest[] {
  return DAILY_QUEST_TEMPLATES.map((t) => ({
    id: `${ownerId}_${dateKey}_${t.questKey}`,
    ownerId,
    questKey: t.questKey,
    title: t.title,
    description: t.description,
    target: t.target,
    progress: 0,
    rewardGold: t.rewardGold,
    rewardGuildXp: t.rewardGuildXp,
    claimed: false,
    dateKey,
  }));
}

export function getGuildLevelFromXp(xp: number): number {
  return Math.max(1, Math.min(100, Math.floor(xp / 500) + 1));
}
