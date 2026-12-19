import React from 'react';
import { Shield, Sparkles } from 'lucide-react';
import type { CardDefinition } from '../shared/types.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface CardViewProps {
  card: CardDefinition;
  playable?: boolean;
  selected?: boolean;
  overclockReady?: boolean;
  compact?: boolean;
  count?: number;
  disabled?: boolean;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

const RARITY_STYLES: Record<CardDefinition['rarity'], { border: string; gem: string; label: string }> = {
  common: { border: 'border-[#5a6675]', gem: 'bg-[#94a0ad]', label: 'Common' },
  rare: { border: 'border-[#3c82c2]', gem: 'bg-[#4ea1ed]', label: 'Rare' },
  epic: { border: 'border-[#9f6cd6]', gem: 'bg-[#bf8ef5]', label: 'Epic' },
  legendary: { border: 'border-[#f0bc63]', gem: 'bg-[#f5cb75]', label: 'Legend' },
};

export function CardView({
  card,
  playable = false,
  selected = false,
  overclockReady = false,
  compact = false,
  count,
  disabled = false,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: CardViewProps) {
  const rarity = RARITY_STYLES[card.rarity];

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      disabled={disabled}
      className={`group relative flex flex-col text-left select-none rounded-lg border-2 bg-gradient-to-b from-[#252f3b] via-[#171e26] to-[#11161c] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f0bc63] ${
        rarity.border
      } ${
        compact ? 'w-[122px] h-[176px] p-1.5' : 'w-[162px] h-[232px] p-2'
      } ${
        selected
          ? 'ring-2 ring-[#f0bc63] -translate-y-3 scale-105 shadow-[0_0_24px_rgba(240,188,99,0.55)] z-30'
          : playable
            ? 'ring-2 ring-[#38b57f]/80 hover:-translate-y-3 hover:scale-105 hover:z-30 shadow-[0_0_16px_rgba(56,181,127,0.35)]'
            : disabled
              ? 'opacity-50 cursor-not-allowed'
              : 'hover:-translate-y-1.5 hover:shadow-[0_10px_24px_rgba(0,0,0,0.55)]'
      }`}
    >
      {/* Brass Mana Gear Crystal */}
      <div
        className={`absolute -top-2 -left-2 z-20 flex items-center justify-center rounded-full border-2 font-display font-bold tabular-nums shadow-md ${
          compact ? 'w-7 h-7 text-base' : 'w-8 h-8 text-lg'
        } ${
          playable
            ? 'bg-[#2a6db0] border-[#f0bc63] text-white'
            : 'bg-[#1a334d] border-[#8c703c] text-[#d6e7fa]'
        }`}
      >
        {card.cost}
      </div>

      {/* Overclock hint */}
      {overclockReady && playable && (
        <div className="absolute -top-2 right-1 z-20 px-1.5 py-0.5 rounded bg-[#d99b38] text-[#0e1217] text-[9px] font-bold tracking-tight flex items-center gap-0.5">
          <Sparkles className="w-2.5 h-2.5" />
          Boost
        </div>
      )}

      {/* Duplicate count in deck builder */}
      {typeof count === 'number' && count > 0 && (
        <div className="absolute -top-2 -right-2 z-20 w-6 h-6 rounded-full bg-[#d99b38] text-[#0e1217] border border-[#fff2cf] text-xs font-bold tabular-nums flex items-center justify-center shadow">
          {count}
        </div>
      )}

      {/* Art frame */}
      <div
        className={`relative w-full overflow-hidden rounded border border-[#d99b38]/40 bg-[#0d1217] ${
          compact ? 'h-[86px]' : 'h-[118px]'
        }`}
      >
        <PixelSprite spriteKey={card.spriteKey} accentColor={card.accentColor} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-[#0d1217]/85 to-transparent" />
        <span className="absolute bottom-0.5 right-1 text-[9px] font-mono text-[#ede6d6]/85 drop-shadow">
          {card.originYear}
        </span>
      </div>

      {/* Name plate */}
      <div className={`mt-1 px-1 py-0.5 rounded bg-[#10151b] border border-[#d99b38]/25 ${compact ? 'min-h-[20px]' : 'min-h-[24px]'}`}>
        <div className={`font-display font-bold tracking-wide text-[#f6efe0] leading-none truncate ${compact ? 'text-[13px]' : 'text-[16px]'}`}>
          {card.name}
        </div>
      </div>

      {/* Card type + rarity line */}
      <div className="mt-1 flex items-center justify-between px-0.5 text-[9px] text-[#9aa3ad]">
        <span className="truncate">{card.type === 'minion' ? card.subtitle : 'Tactic Spell'}</span>
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${rarity.gem}`} title={rarity.label} />
      </div>

      {/* Effect text */}
      <div
        className={`mt-1 flex-1 rounded bg-[#0f141a]/90 border border-white/5 px-1.5 py-1 text-[#dcd4c1] leading-snug overflow-hidden ${
          compact ? 'text-[9.5px]' : 'text-[11px]'
        }`}
      >
        {card.text}
      </div>

      {/* Attack / Health stats */}
      {card.type === 'minion' && (
        <>
          <div
            className={`absolute -bottom-2 -left-2 z-20 flex items-center justify-center rounded-full border-2 border-[#f0bc63] bg-[#8f5e16] text-[#fff6e0] font-display font-bold tabular-nums shadow ${
              compact ? 'w-7 h-7 text-base' : 'w-8 h-8 text-lg'
            }`}
          >
            {card.attack}
          </div>
          <div
            className={`absolute -bottom-2 -right-2 z-20 flex items-center justify-center rounded-full border-2 border-[#e08989] bg-[#8f2626] text-[#fff6e0] font-display font-bold tabular-nums shadow ${
              compact ? 'w-7 h-7 text-base' : 'w-8 h-8 text-lg'
            }`}
          >
            {card.health}
          </div>
        </>
      )}

      {card.keywords.includes('guard') && !(typeof count === 'number' && count > 0) && (
        <div className="pointer-events-none absolute top-1.5 right-1.5 z-10 text-[#f0bc63] drop-shadow">
          <Shield className="w-3.5 h-3.5 fill-[#d99b38]/40" />
        </div>
      )}
    </button>
  );
}
