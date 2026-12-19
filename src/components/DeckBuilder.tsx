import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Filter,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CARDS, getCardById, HERO_LIST, HEROES, KEYWORD_LABELS } from '../shared/cards.ts';
import { EXPANSION_SETS, getActiveWeeklyExpansion } from '../shared/expansions.ts';
import type {
  CardDefinition,
  CardRarity,
  CardType,
  DeckFormat,
  ExpansionId,
  HeroClassId,
  Keyword,
  SavedDeck,
} from '../shared/types.ts';
import { CardView } from './CardView.tsx';
import { PixelSprite } from './PixelSprite.tsx';

interface DeckBuilderProps {
  decks: SavedDeck[];
  activeHero: HeroClassId;
  activeDeckId: string;
  onSelectHero: (hero: HeroClassId) => void;
  onSelectDeck: (deck: SavedDeck) => void;
  onSaveDeck: (deck: {
    id?: string;
    name: string;
    heroClass: HeroClassId;
    cardIds: string[];
    format: DeckFormat;
  }) => Promise<void>;
  onDeleteDeck: (deckId: string) => Promise<void>;
  isSignedIn: boolean;
}

const KEYWORD_KEYS: Keyword[] = [
  'guard',
  'blitz',
  'rush',
  'shield',
  'overload',
  'surge',
  'revenge',
  'siphon',
  'overclock',
];

export function DeckBuilder({
  decks,
  activeHero,
  activeDeckId,
  onSelectHero,
  onSelectDeck,
  onSaveDeck,
  onDeleteDeck,
  isSignedIn,
}: DeckBuilderProps) {
  const activeExp = useMemo(() => getActiveWeeklyExpansion(), []);

  const [editingId, setEditingId] = useState<string | undefined>(
    decks.find((d) => d.id === activeDeckId)?.id,
  );
  const [deckName, setDeckName] = useState<string>(
    decks.find((d) => d.id === activeDeckId)?.name || `${HEROES[activeHero].name} Vanguard`,
  );
  const [deckHero, setDeckHero] = useState<HeroClassId>(
    decks.find((d) => d.id === activeDeckId)?.heroClass || activeHero,
  );
  const [deckFormat, setDeckFormat] = useState<DeckFormat>(
    decks.find((d) => d.id === activeDeckId)?.format || 'Standard',
  );
  const [deckCards, setDeckCards] = useState<string[]>(
    decks.find((d) => d.id === activeDeckId)?.cardIds || [...HEROES[activeHero].starterDeckIds],
  );

  // Easy Search & Filter Controls
  const [searchText, setSearchText] = useState('');
  const [classFilter, setClassFilter] = useState<'allowed' | 'class' | 'neutral'>('allowed');
  const [costFilter, setCostFilter] = useState<string>('all');
  const [expansionFilter, setExpansionFilter] = useState<'all' | ExpansionId>('all');
  const [rarityFilter, setRarityFilter] = useState<'all' | CardRarity>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | CardType>('all');
  const [keywordFilter, setKeywordFilter] = useState<'all' | Keyword>('all');

  const [inspectedCard, setInspectedCard] = useState<CardDefinition | null>(CARDS[0]);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast('');
    }, 2600);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const countMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const id of deckCards) {
      map[id] = (map[id] || 0) + 1;
    }
    return map;
  }, [deckCards]);

  const filteredCards = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return CARDS.filter((card) => {
      if (classFilter === 'allowed' && card.cardClass !== deckHero && card.cardClass !== 'neutral') {
        return false;
      }
      if (classFilter === 'class' && card.cardClass !== deckHero) return false;
      if (classFilter === 'neutral' && card.cardClass !== 'neutral') return false;

      if (deckFormat === 'Weekly' && card.expansion !== 'core' && card.expansion !== activeExp.id) {
        return false;
      }

      if (expansionFilter !== 'all' && card.expansion !== expansionFilter) return false;
      if (rarityFilter !== 'all' && card.rarity !== rarityFilter) return false;
      if (typeFilter !== 'all' && card.type !== typeFilter) return false;
      if (keywordFilter !== 'all' && !card.keywords.includes(keywordFilter)) return false;

      if (costFilter !== 'all') {
        if (costFilter === '6+') {
          if (card.cost < 6) return false;
        } else if (card.cost !== Number(costFilter)) {
          return false;
        }
      }

      if (q.length > 0) {
        const hay = `${card.name} ${card.subtitle} ${card.text} ${card.lore} ${card.keywords.join(' ')} ${card.originYear} ${card.expansion}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    }).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  }, [
    searchText,
    classFilter,
    costFilter,
    expansionFilter,
    rarityFilter,
    typeFilter,
    keywordFilter,
    deckHero,
    deckFormat,
    activeExp.id,
  ]);

  const manaCurve = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0, 0, 0]; // 0, 1, 2, 3, 4, 5, 6+
    for (const id of deckCards) {
      const c = getCardById(id);
      const idx = Math.min(6, c.cost);
      buckets[idx] += 1;
    }
    return buckets;
  }, [deckCards]);
  const maxCurve = Math.max(1, ...manaCurve);

  const sortedDeckList = useMemo(() => {
    const entries = Object.entries(countMap).map(([id, count]) => ({
      card: getCardById(id),
      count,
    }));
    return entries.sort((a, b) => a.card.cost - b.card.cost || a.card.name.localeCompare(b.card.name));
  }, [countMap]);

  const handleAddCard = (card: CardDefinition) => {
    if (card.cardClass !== 'neutral' && card.cardClass !== deckHero) {
      showToast(`Switch hero to ${HEROES[card.cardClass].name} to add this card.`);
      return;
    }
    if (deckCards.length >= 20) {
      showToast('Deck is full (20/20). Remove a card first.');
      return;
    }
    const existingCount = countMap[card.id] || 0;
    const maxCopies = card.rarity === 'legendary' ? 1 : 2;
    if (existingCount >= maxCopies) {
      showToast(maxCopies === 1 ? 'Only 1 copy of a Legend allowed.' : 'Max 2 copies per card.');
      return;
    }
    setDeckCards((prev) => [...prev, card.id]);
    setInspectedCard(card);
  };

  const handleRemoveCard = (cardId: string) => {
    setDeckCards((prev) => {
      const idx = prev.indexOf(cardId);
      if (idx === -1) return prev;
      const copy = [...prev];
      copy.splice(idx, 1);
      return copy;
    });
  };

  const handleSwitchHero = (hero: HeroClassId) => {
    setDeckHero(hero);
    onSelectHero(hero);
    setEditingId(undefined);
    setDeckName(`${HEROES[hero].name} Vanguard`);
    setDeckCards([...HEROES[hero].starterDeckIds]);
  };

  const handleLoadDeck = (deck: SavedDeck) => {
    setEditingId(deck.id);
    setDeckName(deck.name);
    setDeckHero(deck.heroClass);
    setDeckFormat(deck.format);
    setDeckCards([...deck.cardIds]);
    onSelectDeck(deck);
    onSelectHero(deck.heroClass);
  };

  const handleSave = async () => {
    if (deckCards.length < 10) {
      showToast('Add at least 10 cards before saving.');
      return;
    }
    if (deckFormat === 'Weekly') {
      const illegal = deckCards.some((id) => {
        const c = getCardById(id);
        return c.expansion !== 'core' && c.expansion !== activeExp.id;
      });
      if (illegal) {
        showToast(`Weekly format only allows Core and ${activeExp.name} cards.`);
        return;
      }
    }
    setSaving(true);
    try {
      await onSaveDeck({
        id: editingId,
        name: deckName.trim() || `${HEROES[deckHero].name} Deck`,
        heroClass: deckHero,
        cardIds: deckCards,
        format: deckFormat,
      });
      showToast(isSignedIn ? 'Deck saved to your account.' : 'Deck saved locally.');
    } catch {
      showToast('Could not save deck. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetFilters = () => {
    setSearchText('');
    setClassFilter('allowed');
    setCostFilter('all');
    setExpansionFilter('all');
    setRarityFilter('all');
    setTypeFilter('all');
    setKeywordFilter('all');
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
      {/* Left: Search, Filter & Collection Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#d99b38]/20 pb-4">
          <div>
            <h2 className="font-display text-4xl font-bold tracking-wide text-[#f6efe0]">
              Armory &amp; Deck Builder
            </h2>
            <p className="text-sm text-[#9aa3ad] mt-1">
              Build 20-card fast-paced squads from public domain legends. Active week: <span className="text-[#f0bc63] font-medium">{activeExp.name}</span>.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {HERO_LIST.map((hero) => (
              <button
                key={hero.id}
                type="button"
                onClick={() => handleSwitchHero(hero.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  deckHero === hero.id
                    ? 'bg-[#d99b38] text-[#0e1217]'
                    : 'bg-[#161c24] text-[#c8c0af] border border-white/10 hover:border-[#d99b38]/50'
                }`}
              >
                {hero.name}
              </button>
            ))}
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="rounded-xl bg-[#161c24] border border-[#d99b38]/20 p-4 space-y-3">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#9aa3ad] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search hero, keyword, effect, or year (e.g. Shield, 1940, draw)..."
                className="w-full pl-9 pr-8 py-2 rounded-lg bg-[#0e1217] border border-white/10 text-sm text-[#f6efe0] placeholder:text-[#6c7580] focus:outline-none focus:border-[#d99b38]"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9aa3ad] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0e1217] border border-white/10 text-xs font-medium text-[#c8c0af] hover:text-white hover:border-[#d99b38]/40 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 text-[#9aa3ad] mr-1">
              <Filter className="w-3.5 h-3.5" /> Brass:
            </span>
            {['all', '0', '1', '2', '3', '4', '5', '6+'].map((cost) => (
              <button
                key={cost}
                type="button"
                onClick={() => setCostFilter(cost)}
                className={`px-2.5 py-1 rounded font-mono tabular-nums transition-colors ${
                  costFilter === cost
                    ? 'bg-[#3c82c2] text-white font-semibold'
                    : 'bg-[#0e1217] text-[#9aa3ad] hover:text-white border border-white/10'
                }`}
              >
                {cost === 'all' ? 'All' : cost}
              </button>
            ))}

            <div className="h-4 w-px bg-white/10 mx-1" />

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value as 'allowed' | 'class' | 'neutral')}
              aria-label="Filter by class"
              className="px-2.5 py-1 rounded bg-[#0e1217] text-[#ede6d6] border border-white/10 focus:outline-none focus:border-[#d99b38]"
            >
              <option value="allowed">{HEROES[deckHero].name} + Neutral</option>
              <option value="class">{HEROES[deckHero].name} Only</option>
              <option value="neutral">Neutral Only</option>
            </select>

            <select
              value={expansionFilter}
              onChange={(e) => setExpansionFilter(e.target.value as 'all' | ExpansionId)}
              aria-label="Filter by expansion"
              className="px-2.5 py-1 rounded bg-[#0e1217] text-[#ede6d6] border border-white/10 focus:outline-none focus:border-[#d99b38]"
            >
              <option value="all">All Expansions</option>
              {EXPANSION_SETS.map((set) => (
                <option key={set.id} value={set.id}>
                  {set.name} ({set.weekLabel})
                </option>
              ))}
            </select>

            <select
              value={rarityFilter}
              onChange={(e) => setRarityFilter(e.target.value as 'all' | CardRarity)}
              aria-label="Filter by rarity"
              className="px-2.5 py-1 rounded bg-[#0e1217] text-[#ede6d6] border border-white/10 focus:outline-none focus:border-[#d99b38]"
            >
              <option value="all">All Rarities</option>
              <option value="common">Common</option>
              <option value="rare">Rare</option>
              <option value="epic">Epic</option>
              <option value="legendary">Legendary</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | CardType)}
              aria-label="Filter by type"
              className="px-2.5 py-1 rounded bg-[#0e1217] text-[#ede6d6] border border-white/10 focus:outline-none focus:border-[#d99b38]"
            >
              <option value="all">All Types</option>
              <option value="minion">Units</option>
              <option value="spell">Spells</option>
            </select>

            <select
              value={keywordFilter}
              onChange={(e) => setKeywordFilter(e.target.value as 'all' | Keyword)}
              aria-label="Filter by keyword"
              className="px-2.5 py-1 rounded bg-[#0e1217] text-[#ede6d6] border border-white/10 focus:outline-none focus:border-[#d99b38]"
            >
              <option value="all">Any Keyword</option>
              {KEYWORD_KEYS.map((kw) => (
                <option key={kw} value={kw}>
                  {KEYWORD_LABELS[kw].label}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-[#9aa3ad]">
            Showing <span className="text-[#f0bc63] font-mono tabular-nums">{filteredCards.length}</span> of {CARDS.length} heroes &amp; tactics · Click a card to add it to your squad
          </div>
        </div>

        {/* Cards Grid */}
        {filteredCards.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#161c24]/60 p-10 text-center space-y-2">
            <p className="text-[#ede6d6] font-medium">No cards match those filters.</p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-4 py-2 rounded-lg bg-[#d99b38] text-[#0e1217] text-xs font-semibold"
            >
              Show All Available Cards
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4 justify-items-center py-2">
            {filteredCards.map((card) => {
              const count = countMap[card.id] || 0;
              const maxCopies = card.rarity === 'legendary' ? 1 : 2;
              return (
                <CardView
                  key={card.id}
                  card={card}
                  count={count}
                  disabled={count >= maxCopies || deckCards.length >= 20}
                  onMouseEnter={() => setInspectedCard(card)}
                  onClick={() => handleAddCard(card)}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Active Deck Sidebar & Card Inspector */}
      <aside className="space-y-4 lg:sticky lg:top-20">
        {/* Saved Decks Picker */}
        <div className="rounded-xl bg-[#161c24] border border-[#d99b38]/25 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl font-bold text-[#f6efe0]">Your Squads</h3>
            <button
              type="button"
              onClick={() => {
                setEditingId(undefined);
                setDeckName(`${HEROES[deckHero].name} Custom`);
                setDeckCards([...HEROES[deckHero].starterDeckIds]);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0e1217] border border-white/10 text-xs text-[#f0bc63] hover:border-[#d99b38]"
            >
              <Plus className="w-3.5 h-3.5" /> New
            </button>
          </div>

          {decks.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto brass-scroll pr-1">
              {decks.map((d) => (
                <div
                  key={d.id}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                    editingId === d.id
                      ? 'bg-[#d99b38]/15 border-[#d99b38] text-[#fff4d9]'
                      : 'bg-[#0e1217]/80 border-white/5 text-[#c8c0af] hover:border-white/20'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleLoadDeck(d)}
                    className="flex-1 text-left truncate"
                  >
                    <span className="font-semibold">{d.name}</span>
                    <span className="ml-2 text-[#9aa3ad]">{HEROES[d.heroClass].name} · {d.cardIds.length}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${d.name}`}
                    onClick={() => void onDeleteDeck(d.id)}
                    className="text-[#9aa3ad] hover:text-[#e06363]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Active Deck Editor Header */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <input
              type="text"
              value={deckName}
              maxLength={40}
              onChange={(e) => setDeckName(e.target.value)}
              placeholder="Squad name"
              className="w-full px-3 py-1.5 rounded-lg bg-[#0e1217] border border-white/10 text-sm font-semibold text-[#f6efe0] focus:outline-none focus:border-[#d99b38]"
            />
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1">
                {(['Standard', 'Weekly', 'Wild'] as DeckFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setDeckFormat(fmt)}
                    className={`px-2 py-0.5 rounded font-medium ${
                      deckFormat === fmt
                        ? 'bg-[#d99b38] text-[#0e1217]'
                        : 'bg-[#0e1217] text-[#9aa3ad] hover:text-white'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
              <span className={`font-mono font-bold tabular-nums ${deckCards.length === 20 ? 'text-[#38b57f]' : 'text-[#f0bc63]'}`}>
                {deckCards.length}/20
              </span>
            </div>
          </div>

          {/* Mana Curve */}
          <div className="pt-2">
            <div className="grid grid-cols-7 gap-1 items-end h-14 px-1">
              {manaCurve.map((val, idx) => (
                <div key={idx} className="flex flex-col items-center gap-0.5 h-full justify-end">
                  <span className="text-[9px] font-mono tabular-nums text-[#9aa3ad]">{val || ''}</span>
                  <div
                    className="w-full rounded-t bg-gradient-to-t from-[#2a6db0] to-[#63a9e8] transition-transform duration-150"
                    style={{ height: `${Math.max(4, Math.round((val / maxCurve) * 34))}px` }}
                  />
                  <span className="text-[9px] font-mono text-[#c8c0af]">{idx === 6 ? '6+' : idx}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Deck Card List */}
          <div className="space-y-1 max-h-64 overflow-y-auto brass-scroll pr-1">
            {sortedDeckList.map(({ card, count }) => (
              <button
                key={card.id}
                type="button"
                onClick={() => handleRemoveCard(card.id)}
                onMouseEnter={() => setInspectedCard(card)}
                className="w-full flex items-center gap-2 px-2 py-1 rounded bg-[#0e1217]/90 border border-white/5 hover:border-[#c93b3b]/60 text-left text-xs group"
              >
                <span className="w-5 h-5 rounded bg-[#1f4d7a] text-white font-mono font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                  {card.cost}
                </span>
                <span className="flex-1 truncate text-[#ede6d6] font-medium group-hover:text-[#ff9c9c]">
                  {card.name}
                </span>
                <span className="font-mono text-[11px] text-[#f0bc63] tabular-nums">
                  {count > 1 ? `×${count}` : card.rarity === 'legendary' ? '★' : ''}
                </span>
              </button>
            ))}
          </div>

          {/* Save Actions */}
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setDeckCards([...HEROES[deckHero].starterDeckIds])}
              className="px-3 py-2 rounded-lg bg-[#0e1217] border border-white/10 text-xs font-medium text-[#c8c0af] hover:text-white whitespace-nowrap"
            >
              Starter Fill
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#d99b38] hover:bg-[#f0bc63] text-[#0e1217] font-semibold text-xs transition-colors disabled:opacity-60"
            >
              {toast ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              {saving ? 'Saving...' : 'Save Deck'}
            </button>
          </div>
          {toast && (
            <p className="text-xs text-[#38b57f] font-medium text-center">{toast}</p>
          )}
        </div>

        {/* Card Lore & Keyword Inspector */}
        {inspectedCard && (
          <div className="rounded-xl bg-[#161c24] border border-white/10 p-4 space-y-2">
            <div className="flex items-start gap-3">
              <div className="w-16 h-16 rounded-lg overflow-hidden border border-[#d99b38]/40 shrink-0 bg-[#0e1217]">
                <PixelSprite spriteKey={inspectedCard.spriteKey} accentColor={inspectedCard.accentColor} />
              </div>
              <div className="min-w-0">
                <h4 className="font-display text-2xl font-bold text-[#f6efe0] leading-none">
                  {inspectedCard.name}
                </h4>
                <p className="text-xs text-[#f0bc63] mt-1">
                  {inspectedCard.subtitle} · Debut {inspectedCard.originYear}
                </p>
                <p className="text-xs text-[#9aa3ad] mt-0.5 capitalize">
                  {inspectedCard.rarity} · {inspectedCard.cardClass.replace('_', ' ')}
                </p>
              </div>
            </div>
            <p className="text-xs text-[#ede6d6] leading-relaxed">{inspectedCard.text}</p>
            <p className="text-[11px] italic text-[#9aa3ad] leading-relaxed">“{inspectedCard.lore}”</p>
            {inspectedCard.keywords.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1">
                {inspectedCard.keywords.map((kw) => (
                  <div key={kw} className="text-[11px] text-[#c8c0af] flex items-start gap-1.5">
                    <Sparkles className="w-3 h-3 text-[#f0bc63] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#f0bc63]">{KEYWORD_LABELS[kw].label}:</strong>{' '}
                      {KEYWORD_LABELS[kw].desc}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
