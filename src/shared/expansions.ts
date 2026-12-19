import type { ExpansionId, ExpansionSet } from './types';

export const EXPANSION_SETS: ExpansionSet[] = [
  {
    id: 'core',
    name: '1938 Charter',
    weekLabel: 'Core Set',
    tagline: 'Founding legends of the brass skyline, always legal in Standard.',
    bossName: 'Dr. Brass Automaton',
    accent: '#d99b38',
    highlightMechanic: 'Guard & Surge',
  },
  {
    id: 'skyship_siege',
    name: 'Skyship Siege',
    weekLabel: 'Week 1 Rotation',
    tagline: 'High-altitude aces, zeppelin squadrons, and ballistic armor.',
    bossName: 'Baron Zeppelin',
    accent: '#3c82c2',
    highlightMechanic: 'Blitz & Shield',
  },
  {
    id: 'foundry_noir',
    name: 'Foundry Noir',
    weekLabel: 'Week 2 Rotation',
    tagline: 'Shadows, furnace traps, and vigilantes from the iron docks.',
    bossName: 'The Molten Foreman',
    accent: '#c95a38',
    highlightMechanic: 'Revenge & Overclock',
  },
  {
    id: 'atomic_frontiers',
    name: 'Atomic Frontiers',
    weekLabel: 'Week 3 Rotation',
    tagline: 'Experimental radium heroes pushing diesel science past the limit.',
    bossName: 'Radium Leviathan',
    accent: '#38b57f',
    highlightMechanic: 'Overload & Spell Burst',
  },
  {
    id: 'midnight_syndicate',
    name: 'Midnight Syndicate',
    weekLabel: 'Week 4 Rotation',
    tagline: 'Masked sleuths and rooftop brawlers fighting the syndicate under neon rain.',
    bossName: 'The Iron Syndicate Boss',
    accent: '#b07cd6',
    highlightMechanic: 'Siphon & Rush',
  },
];

const ROTATING_WEEKS: ExpansionId[] = [
  'skyship_siege',
  'foundry_noir',
  'atomic_frontiers',
  'midnight_syndicate',
];

export function getIsoWeekKey(date = new Date()): string {
  const temp = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((temp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getActiveWeeklyExpansion(date = new Date()): ExpansionSet {
  const weekStr = getIsoWeekKey(date);
  const weekNum = Number(weekStr.split('-W')[1] || '1');
  const activeId = ROTATING_WEEKS[weekNum % ROTATING_WEEKS.length];
  return EXPANSION_SETS.find((s) => s.id === activeId) || EXPANSION_SETS[1];
}

export function getExpansionById(id: ExpansionId): ExpansionSet {
  return EXPANSION_SETS.find((s) => s.id === id) || EXPANSION_SETS[0];
}

export function getNextWeeklyRotationCountdown(date = new Date()): string {
  const now = date.getTime();
  const nextMonday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = nextMonday.getUTCDay();
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  nextMonday.setUTCDate(nextMonday.getUTCDate() + daysUntilMonday);
  nextMonday.setUTCHours(0, 0, 0, 0);
  const diffMs = Math.max(0, nextMonday.getTime() - now);
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  return `${days}d ${hours}h`;
}
