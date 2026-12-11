import React, { useState } from 'react';
import {
  CloudLightning,
  CloudRain,
  CloudSun,
  EyeOff,
  Flame,
  Moon,
  MoonStar,
  Orbit,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  CLIMATE_CHARACTER_MATRIX,
  CLIMATE_COMPENDIUM,
  CLIMATE_SYSTEM_RULES,
  ClimateCompendiumEntry,
} from '../data/climates';

function getClimateIcon(id: string) {
  switch (id) {
    case 'day':
      return <Sun className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />;
    case 'blazing_sun':
      return <Flame className="w-4 h-4 text-[#FB923C]" aria-hidden="true" />;
    case 'night':
      return <Moon className="w-4 h-4 text-[#818CF8]" aria-hidden="true" />;
    case 'eternal_night':
      return <MoonStar className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />;
    case 'full_moon':
      return <MoonStar className="w-4 h-4 text-[#BAE6FD]" aria-hidden="true" />;
    case 'moonless_night':
      return <EyeOff className="w-4 h-4 text-[#94A3B8]" aria-hidden="true" />;
    case 'rain':
      return <CloudRain className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />;
    case 'storm':
      return <CloudLightning className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />;
    case 'meteor_shower':
      return <Sparkles className="w-4 h-4 text-[#F472B6]" aria-hidden="true" />;
    default:
      return <Orbit className="w-4 h-4 text-[#E879F9]" aria-hidden="true" />;
  }
}

export const ClimateCompendiumContent: React.FC = () => {
  const [selectedId, setSelectedId] = useState<string>(CLIMATE_COMPENDIUM[0].id);
  const selectedEntry: ClimateCompendiumEntry =
    CLIMATE_COMPENDIUM.find((entry) => entry.id === selectedId) ?? CLIMATE_COMPENDIUM[0];

  return (
    <div className="space-y-5 phone-landscape:space-y-3">
      {/* Core Cycle & Priority Rules */}
      <section className="rounded-lg bg-[#0D1118] border border-white/10 p-3.5 phone-landscape:p-2.5 space-y-2">
        <h4 className="font-display text-sm font-bold text-[#F5C563]">
          天象交替與優先級規則
        </h4>
        <ul className="space-y-1.5 text-xs leading-relaxed text-[#CBD5E1]">
          {CLIMATE_SYSTEM_RULES.map((rule, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="font-mono-num text-[#D4A853] font-bold shrink-0">
                {idx + 1}.
              </span>
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Climate Entries Grid + Detail */}
      <section className="space-y-3 phone-landscape:space-y-2">
        <div className="flex flex-wrap gap-1.5 phone-landscape:gap-1">
          {CLIMATE_COMPENDIUM.map((entry) => {
            const active = entry.id === selectedEntry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelectedId(entry.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 phone-landscape:px-2.5 phone-landscape:py-1 rounded-lg border text-xs phone-landscape:text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1E2636] border-[#D4A853] text-[#F4F1EA]'
                    : 'bg-[#0D1118] border-white/10 text-[#94A3B8] hover:text-white hover:border-white/25'
                }`}
              >
                {getClimateIcon(entry.id)}
                <span>{entry.name}</span>
              </button>
            );
          })}
        </div>

        <div
          className="rounded-xl bg-[#0D1118] border border-white/12 p-4 phone-landscape:p-3 space-y-3 phone-landscape:space-y-2"
          style={{ boxShadow: `inset 0 1px 0 ${selectedEntry.accentHex}33` }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 phone-landscape:pb-1.5 border-b border-white/10">
            <div className="flex items-center gap-2">
              {getClimateIcon(selectedEntry.id)}
              <h5 className="font-display text-lg phone-landscape:text-base font-bold text-[#F4F1EA]">
                {selectedEntry.name}
              </h5>
              <span className="text-xs text-[#94A3B8]">· {selectedEntry.categoryLabel}</span>
            </div>
            <span className="font-mono-num text-xs text-[#F5C563]">
              {selectedEntry.triggerRule}
            </span>
          </div>

          <p className="text-xs sm:text-sm leading-relaxed text-[#E2E8F0]">
            {selectedEntry.summary}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 phone-landscape:grid-cols-2 gap-3 phone-landscape:gap-2 pt-1">
            <div className="rounded-lg bg-[#141923]/80 border border-white/10 p-3 space-y-1.5">
              <div className="text-[11px] font-bold tracking-wide text-[#93C5FD]">
                環境與優先級機制
              </div>
              <ul className="space-y-1 text-xs leading-relaxed text-[#CBD5E1]">
                {selectedEntry.mechanics.map((m, idx) => (
                  <li key={idx}>• {m}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg bg-[#141923]/80 border border-white/10 p-3 space-y-1.5">
              <div className="text-[11px] font-bold tracking-wide text-[#F5C563]">
                劍士專屬影響
              </div>
              {selectedEntry.characterNotes.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  此異象不直接改動單一角色數值，透過高頻切換日夜影響戰場節奏與禹玉晨的「輪轉時空」。
                </p>
              ) : (
                <ul className="space-y-1 text-xs leading-relaxed text-[#CBD5E1]">
                  {selectedEntry.characterNotes.map((note, idx) => (
                    <li key={idx}>• {note}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Character-by-Character Climate Summary Matrix */}
      <section className="space-y-2.5 phone-landscape:space-y-1.5">
        <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
          全劍士氣候適應一覽（{CLIMATE_CHARACTER_MATRIX.length} 名）
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 phone-landscape:grid-cols-2 gap-2.5 phone-landscape:gap-2">
          {CLIMATE_CHARACTER_MATRIX.map((row) => (
            <div
              key={row.charId}
              className="rounded-lg bg-[#0D1118] border border-white/10 px-3.5 py-2.5 phone-landscape:px-2.5 phone-landscape:py-2 flex flex-col gap-1"
            >
              <span className="font-display text-sm font-bold text-[#F5C563]">
                {row.name}
              </span>
              <span className="text-xs leading-relaxed text-[#CBD5E1]">{row.effects}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

interface ClimateCompendiumModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ClimateCompendiumModal: React.FC<ClimateCompendiumModalProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 phone-landscape:p-1.5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] phone-landscape:max-h-[94dvh] phone-landscape:max-w-[95vw] flex flex-col rounded-xl bg-[#141923] border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 phone-landscape:px-4 phone-landscape:py-2 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <CloudSun className="w-4 h-4 text-[#F5C563] shrink-0" aria-hidden="true" />
            <h3 className="font-display text-lg phone-landscape:text-base font-bold text-[#F4F1EA] truncate">
              場景氣候圖鑑（{CLIMATE_COMPENDIUM.length} 種天象）
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="關閉氣候圖鑑"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto arena-scroll p-4 sm:p-5 phone-landscape:p-3">
          <ClimateCompendiumContent />
        </div>
      </div>
    </div>
  );
};
