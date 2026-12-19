import React, { useState } from 'react';
import { SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import { MUSIC_THEMES, type MusicSelection, type MusicThemeId } from '../lib/music.ts';

interface AudioControlWidgetProps {
  musicEnabled: boolean;
  musicVolume: number;
  musicSelection: MusicSelection;
  activeTheme: MusicThemeId;
  soundEnabled: boolean;
  onToggleMusic: () => void;
  onChangeVolume: (vol: number) => void;
  onSelectTheme: (sel: MusicSelection) => void;
  onToggleSound: () => void;
}

export function AudioControlWidget({
  musicEnabled,
  musicVolume,
  musicSelection,
  activeTheme,
  soundEnabled,
  onToggleMusic,
  onChangeVolume,
  onSelectTheme,
  onToggleSound,
}: AudioControlWidgetProps) {
  const [open, setOpen] = useState(false);
  const currentMeta = MUSIC_THEMES.find((t) => t.id === activeTheme) || MUSIC_THEMES[0];
  const pct = Math.round(musicVolume * 100);

  const isAudible = musicEnabled && pct > 0;

  return (
    <div
      data-audio-control="true"
      className="fixed bottom-4 right-4 z-40 pointer-events-auto flex flex-col items-end gap-2"
    >
      {open && (
        <div className="w-[260px] rounded-xl brass-bezel p-4 space-y-3.5 text-xs">
          <div className="flex items-center justify-between">
            <div className="font-display text-xl font-bold text-[#f6efe0] leading-none">
              Sound &amp; Music
            </div>
            <button
              type="button"
              aria-label="Close audio controls"
              onClick={() => setOpen(false)}
              className="text-[#9aa3ad] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Music toggle + active track */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[#ede6d6] font-semibold truncate">{currentMeta.name}</div>
              <div className="text-[11px] text-[#9aa3ad] truncate">
                {musicEnabled ? (pct === 0 ? 'Volume at 0% (Muted)' : `Playing · ${currentMeta.subtitle}`) : 'Muted'}
              </div>
            </div>
            <button
              type="button"
              aria-pressed={musicEnabled}
              onClick={onToggleMusic}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isAudible
                  ? 'bg-[#d99b38] text-[#0e1217] hover:bg-[#f0bc63]'
                  : 'bg-[#0e1217] border border-white/15 text-[#c8c0af] hover:border-[#d99b38]'
              }`}
            >
              {isAudible ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {musicEnabled ? 'Mute' : 'Play'}
            </button>
          </div>

          {/* Volume Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#9aa3ad] font-mono tabular-nums">
              <label htmlFor="music-volume-slider">Music Volume</label>
              <span>{pct === 0 ? '0% (Muted)' : `${pct}%`}</span>
            </div>
            <input
              id="music-volume-slider"
              type="range"
              min={0}
              max={100}
              value={pct}
              onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
              className="w-full accent-[#d99b38] cursor-pointer"
            />
          </div>

          {/* Theme Selector */}
          <div className="space-y-1">
            <label htmlFor="music-theme-select" className="block text-[11px] text-[#9aa3ad]">
              1930s Adventure Theme
            </label>
            <select
              id="music-theme-select"
              value={musicSelection}
              onChange={(e) => onSelectTheme(e.target.value as MusicSelection)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0e1217] border border-white/10 text-xs text-[#ede6d6] focus:outline-none focus:border-[#d99b38]"
            >
              <option value="auto">Auto (Match Mode)</option>
              {MUSIC_THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {t.subtitle}
                </option>
              ))}
            </select>
          </div>

          {/* SFX Toggle */}
          <div className="pt-2 border-t border-white/10 flex items-center justify-between">
            <span className="text-[#c8c0af]">Card &amp; Impact Effects</span>
            <button
              type="button"
              aria-pressed={soundEnabled}
              onClick={onToggleSound}
              className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${
                soundEnabled
                  ? 'bg-[#38b57f]/20 text-[#52e0a1] border border-[#38b57f]/40'
                  : 'bg-[#0e1217] text-[#9aa3ad] border border-white/10'
              }`}
            >
              {soundEnabled ? 'On' : 'Muted'}
            </button>
          </div>
        </div>
      )}

      {/* Compact single-row pill trigger */}
      <div className="flex items-center gap-1.5 rounded-full brass-bezel p-1">
        <button
          type="button"
          onClick={onToggleMusic}
          aria-pressed={musicEnabled}
          aria-label={musicEnabled ? 'Mute music' : 'Play music'}
          title={musicEnabled ? 'Mute music' : 'Play 1930s music'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
            isAudible
              ? 'bg-[#d99b38] text-[#0e1217] hover:bg-[#f0bc63]'
              : 'text-[#ede6d6] hover:bg-white/10'
          }`}
        >
          {isAudible ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span>{musicEnabled ? (pct === 0 ? 'Music 0%' : 'Music On') : 'Music Muted'}</span>
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Audio settings"
          aria-expanded={open}
          title="Volume & Theme"
          className="p-1.5 rounded-full text-[#c8c0af] hover:text-[#f0bc63] hover:bg-white/10 cursor-pointer transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
