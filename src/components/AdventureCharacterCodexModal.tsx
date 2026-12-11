import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Lock,
  Swords,
  X,
} from 'lucide-react';
import { CHARACTER_LIST } from '../data/characters';
import {
  CHARACTER_CODEX_SECRETS,
  LORE_UNLOCK_MATCHES,
} from '../data/characterCodexLore';
import type { CharacterId } from '../types/game';
import { usePlayerProfile } from '../utils/achievements';

interface AdventureCharacterCodexModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCharId?: CharacterId;
}

export const AdventureCharacterCodexModal: React.FC<AdventureCharacterCodexModalProps> = ({
  isOpen,
  onClose,
  initialCharId = 'akatsuki',
}) => {
  const profile = usePlayerProfile();
  const [selectedCharId, setSelectedCharId] = useState<CharacterId>(initialCharId);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedCharId(initialCharId);
  }, [isOpen, initialCharId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const selectedChar = useMemo(
    () => CHARACTER_LIST.find((c) => c.id === selectedCharId) ?? CHARACTER_LIST[0],
    [selectedCharId]
  );

  const secret = CHARACTER_CODEX_SECRETS[selectedChar.id];
  const usageCount = profile.charUsageCounts?.[selectedChar.id] ?? 0;
  const loreUnlocked = usageCount >= LORE_UNLOCK_MATCHES;

  const fullyMasteredCount = useMemo(
    () =>
      CHARACTER_LIST.filter(
        (c) => (profile.charUsageCounts?.[c.id] ?? 0) >= LORE_UNLOCK_MATCHES
      ).length,
    [profile.charUsageCounts]
  );

  if (!isOpen) return null;

  const handleSelectChar = (charId: CharacterId) => {
    setSelectedCharId(charId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 phone-landscape:p-1.5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="冒險角色圖鑑"
        className="w-full max-w-5xl h-[88vh] phone-landscape:h-[94dvh] phone-landscape:max-w-[96vw] flex flex-col rounded-xl bg-[#111620] border border-white/15 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 phone-landscape:px-4 phone-landscape:py-2 border-b border-white/10 bg-[#0D1118]/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-5 h-5 text-[#F5C563] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl phone-landscape:text-base font-bold text-[#F4F1EA] truncate">
                冒險角色圖鑑 · 角色秘聞檔案
              </h2>
              <p className="text-[11px] text-[#94A3B8] truncate phone-landscape:hidden">
                出戰達 {LORE_UNLOCK_MATCHES} 場解鎖隱藏背景故事（秘聞 {fullyMasteredCount}/{CHARACTER_LIST.length}）
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="關閉冒險角色圖鑑"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Split */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row phone-landscape:flex-row overflow-hidden">
          {/* Left Character List */}
          <aside className="md:w-64 phone-landscape:w-48 shrink-0 border-b md:border-b-0 md:border-r phone-landscape:border-b-0 phone-landscape:border-r border-white/10 bg-[#0B0E15]/85 p-2.5 phone-landscape:p-1.5 flex md:flex-col phone-landscape:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto phone-landscape:overflow-y-auto phone-landscape:overflow-x-hidden arena-scroll">
            {CHARACTER_LIST.map((ch) => {
              const count = profile.charUsageCounts?.[ch.id] ?? 0;
              const isSelected = ch.id === selectedChar.id;
              const hasLore = count >= LORE_UNLOCK_MATCHES;

              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSelectChar(ch.id)}
                  className={`flex items-center gap-2.5 rounded-lg p-2 phone-landscape:p-1.5 border text-left transition-colors cursor-pointer shrink-0 md:shrink phone-landscape:shrink ${
                    isSelected
                      ? 'bg-[#1B2333] border-[#D4A853] text-[#F4F1EA] shadow-md'
                      : 'bg-[#121722]/75 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:bg-[#161D2B]'
                  }`}
                >
                  <img
                    src={ch.portraitUrl}
                    alt={ch.name}
                    referrerPolicy="no-referrer"
                    className={`w-10 h-11 rounded object-cover object-top shrink-0 border ${
                      hasLore ? 'border-[#F5C563]/70' : 'border-white/15'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-sm font-bold truncate">{ch.name}</span>
                      <span className="font-mono-num tabular-nums text-[10px] text-[#F5C563] shrink-0">
                        {count}場
                      </span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8] truncate">{ch.title}</div>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-[#64748B]">
                      <span className={hasLore ? 'text-[#F5C563]' : ''}>
                        {hasLore ? '秘聞解鎖' : `秘聞 ${Math.min(count, LORE_UNLOCK_MATCHES)}/${LORE_UNLOCK_MATCHES}`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Right Character Codex Content */}
          <div className="flex-1 min-h-0 overflow-y-auto arena-scroll p-4 sm:p-6 phone-landscape:p-3 space-y-5 phone-landscape:space-y-3">
            {/* Character Banner & Usage Progress */}
            <section className="rounded-xl bg-[#0D1118] border border-white/12 p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:items-center">
              <div className="relative w-28 h-36 sm:w-32 sm:h-40 rounded-xl overflow-hidden border border-[#D4A853]/50 bg-[#080B10] shrink-0 self-start">
                <img
                  src={selectedChar.portraitUrl}
                  alt={selectedChar.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#D4A853] font-semibold">
                    <span>{selectedChar.epithet}</span>
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <span className="text-[#94A3B8]">{selectedChar.characterClass}</span>
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <span className="text-[#CBD5E1]">{selectedChar.keyMechanic}</span>
                  </div>
                  <h3 className="font-display text-2xl font-black text-[#F4F1EA] mt-0.5">
                    {selectedChar.name}
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                    {selectedChar.backstory}
                  </p>
                </div>

                {/* Usage Milestones */}
                <div className="pt-2 border-t border-white/10">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#CBD5E1] font-semibold">
                        <Swords className="w-3.5 h-3.5 text-[#F5C563]" aria-hidden="true" />
                        <span>累積出戰次數</span>
                      </span>
                      <span className="font-mono-num tabular-nums font-bold text-[#F5C563]">
                        {usageCount} 場（最高門檻 {LORE_UNLOCK_MATCHES} 場）
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#38BDF8] via-[#D4A853] to-[#F5C563] transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round((usageCount / LORE_UNLOCK_MATCHES) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Hidden Backstory Section (Unlocks at 3 matches) */}
            <section className="rounded-xl bg-[#0D1118] border border-white/12 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-[#F4F1EA]">
                  <BookOpen className="w-4 h-4 text-[#F5C563]" aria-hidden="true" />
                  <span>隱藏背景故事 · 角色秘聞檔案</span>
                </div>
                <span
                  className={`font-mono-num tabular-nums text-xs font-semibold ${
                    loreUnlocked ? 'text-[#F5C563]' : 'text-[#94A3B8]'
                  }`}
                >
                  {loreUnlocked
                    ? '已解鎖'
                    : `未解鎖（需使用 ${LORE_UNLOCK_MATCHES} 場，目前 ${usageCount}/${LORE_UNLOCK_MATCHES}）`}
                </span>
              </div>

              {loreUnlocked ? (
                <div className="rounded-lg border border-[#D4A853]/35 bg-[#151A25] p-4 space-y-2">
                  <h4 className="font-display text-base font-bold text-[#F5C563]">
                    {secret.hiddenStoryTitle}
                  </h4>
                  <p className="text-sm leading-relaxed text-[#E2E8F0]">{secret.hiddenStory}</p>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-white/15 bg-[#090C12] p-5 flex items-center gap-3 text-xs text-[#94A3B8]">
                  <Lock className="w-5 h-5 text-[#64748B] shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-semibold text-[#CBD5E1]">
                      隱藏背景故事已密封（進度 {usageCount}/{LORE_UNLOCK_MATCHES} 場）
                    </div>
                    <p className="mt-0.5">
                      累計使用「{selectedChar.name}」出戰達 {LORE_UNLOCK_MATCHES} 場後，將解封不為人知的過去秘聞「{secret.hiddenStoryTitle}」。
                    </p>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
