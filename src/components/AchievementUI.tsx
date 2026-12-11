import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Check,
  ChevronRight,
  Crown,
  Flame,
  GraduationCap,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { CHARACTER_LIST } from '../data/characters';
import {
  ACHIEVEMENTS,
  AchievementDefinition,
  AchievementIconKey,
  AchievementTier,
  PlayerProfile,
  getPlayerRankTitle,
  getUnlockedAchievements,
} from '../utils/achievements';

const TIER_STYLES: Record<
  AchievementTier,
  {
    unlockedBg: string;
    unlockedBorder: string;
    iconColor: string;
    tierLabel: string;
    tierTextColor: string;
  }
> = {
  bronze: {
    unlockedBg: 'bg-gradient-to-br from-[#3B2618] to-[#1E140E]',
    unlockedBorder: 'border-[#CD8B52]/70',
    iconColor: 'text-[#EAB37C]',
    tierLabel: '銅印',
    tierTextColor: 'text-[#EAB37C]',
  },
  silver: {
    unlockedBg: 'bg-gradient-to-br from-[#233042] to-[#121824]',
    unlockedBorder: 'border-[#94A3B8]/70',
    iconColor: 'text-[#E2E8F0]',
    tierLabel: '銀印',
    tierTextColor: 'text-[#CBD5E1]',
  },
  gold: {
    unlockedBg: 'bg-gradient-to-br from-[#453112] to-[#1D1508]',
    unlockedBorder: 'border-[#F5C563]/80',
    iconColor: 'text-[#F5C563]',
    tierLabel: '金印',
    tierTextColor: 'text-[#F5C563]',
  },
  crimson: {
    unlockedBg: 'bg-gradient-to-br from-[#4A1419] to-[#1F0B0D]',
    unlockedBorder: 'border-[#F87171]/80',
    iconColor: 'text-[#FCA5A5]',
    tierLabel: '緋印',
    tierTextColor: 'text-[#FCA5A5]',
  },
};

function renderBadgeIcon(icon: AchievementIconKey, className: string) {
  switch (icon) {
    case 'graduation':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'trophy':
      return <Trophy className={className} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} aria-hidden="true" />;
    case 'crown':
      return <Crown className={className} aria-hidden="true" />;
    case 'award':
      return <Award className={className} aria-hidden="true" />;
    case 'users':
      return <Users className={className} aria-hidden="true" />;
    case 'sword':
      return <Swords className={className} aria-hidden="true" />;
    case 'shield':
      return <Shield className={className} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={className} aria-hidden="true" />;
  }
}

export const AchievementMedallion: React.FC<{
  achievement: AchievementDefinition;
  unlocked: boolean;
  size?: 'sm' | 'md' | 'lg';
}> = ({ achievement, unlocked, size = 'md' }) => {
  const tier = TIER_STYLES[achievement.tier];
  const dim =
    size === 'sm'
      ? 'w-8 h-8 rounded-lg'
      : size === 'lg'
        ? 'w-12 h-12 rounded-xl'
        : 'w-10 h-10 rounded-lg';
  const iconDim = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';

  return (
    <div
      title={`${achievement.title}：${achievement.description}`}
      className={`shrink-0 border flex items-center justify-center transition-colors ${dim} ${
        unlocked
          ? `${tier.unlockedBg} ${tier.unlockedBorder} shadow-[0_0_12px_rgba(212,168,83,0.16)]`
          : 'bg-[#0D1118] border-white/10 text-[#475569]'
      }`}
    >
      {unlocked ? (
        renderBadgeIcon(achievement.icon, `${iconDim} ${tier.iconColor}`)
      ) : (
        <Lock className={`${iconDim} text-[#475569]`} aria-hidden="true" />
      )}
    </div>
  );
};

interface ProfileAchievementStripProps {
  profile: PlayerProfile;
  onOpenModal: () => void;
  compact?: boolean;
}

export const ProfileAchievementStrip: React.FC<ProfileAchievementStripProps> = ({
  profile,
  onOpenModal,
  compact = false,
}) => {
  const unlocked = getUnlockedAchievements(profile);
  const rankTitle = getPlayerRankTitle(unlocked.length);
  const totalChars = CHARACTER_LIST.length;

  if (compact) {
    return (
      <div className="rounded-xl bg-[#121722] border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1.5 font-display font-bold text-[#F5C563]">
            <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{rankTitle}</span>
          </span>
          <span className="text-[#475569]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#CBD5E1]">
            勝場 <strong className="font-mono-num tabular-nums text-[#F4F1EA]">{profile.totalWins}</strong>
          </span>
          <span className="text-[#475569]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#CBD5E1]">
            最高連勝{' '}
            <strong className="font-mono-num tabular-nums text-[#F5C563]">
              {profile.bestWinStreak}
            </strong>
          </span>
          <span className="text-[#475569]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#CBD5E1]">
            角色{' '}
            <strong className="font-mono-num tabular-nums text-[#F4F1EA]">
              {profile.usedCharIds.length}/{totalChars}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {unlocked.length > 0 ? (
            <div className="flex items-center gap-1.5">
              {unlocked.slice(0, 5).map((ach) => (
                <AchievementMedallion key={ach.id} achievement={ach} unlocked size="sm" />
              ))}
              {unlocked.length > 5 && (
                <span className="font-mono-num tabular-nums text-xs text-[#94A3B8] pl-0.5">
                  +{unlocked.length - 5}
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-[#94A3B8]">尚未解鎖徽章</span>
          )}
          <button
            type="button"
            onClick={onOpenModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-[#F4F1EA] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>
              成就 <span className="font-mono-num tabular-nums text-[#F5C563]">{unlocked.length}/{ACHIEVEMENTS.length}</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-[#121722] border border-white/12 p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D4A853]">
            <Trophy className="w-4 h-4" aria-hidden="true" />
            <span>劍士履歷與成就徽章</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-display text-lg font-bold text-[#F4F1EA]">{rankTitle}</h2>
            <p className="text-xs text-[#94A3B8]">
              勝場{' '}
              <span className="font-mono-num tabular-nums font-bold text-[#F4F1EA]">
                {profile.totalWins}
              </span>
              <span className="mx-1.5 text-[#475569]">·</span>
              目前連勝{' '}
              <span className="font-mono-num tabular-nums font-bold text-[#F5C563]">
                {profile.currentWinStreak}
              </span>
              <span className="mx-1.5 text-[#475569]">·</span>
              最高連勝{' '}
              <span className="font-mono-num tabular-nums font-bold text-[#F5C563]">
                {profile.bestWinStreak}
              </span>
              <span className="mx-1.5 text-[#475569]">·</span>
              已用角色{' '}
              <span className="font-mono-num tabular-nums font-bold text-[#F4F1EA]">
                {profile.usedCharIds.length}/{totalChars}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenModal}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A2130] hover:bg-[#222C3F] border border-[#D4A853]/40 hover:border-[#F5C563]/70 text-xs font-bold text-[#F5C563] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <span>
            查看全部成就（
            <span className="font-mono-num tabular-nums">
              {unlocked.length}/{ACHIEVEMENTS.length}
            </span>
            ）
          </span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {unlocked.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-white/8">
          {unlocked.map((ach) => (
            <button
              key={ach.id}
              type="button"
              onClick={onOpenModal}
              className="group flex items-center gap-2.5 pr-3 pl-1.5 py-1.5 rounded-lg bg-[#0D1118] border border-white/10 hover:border-[#D4A853]/50 transition-colors cursor-pointer text-left"
            >
              <AchievementMedallion achievement={ach} unlocked size="sm" />
              <div className="leading-tight">
                <div className="text-xs font-bold text-[#F4F1EA] group-hover:text-[#F5C563] transition-colors">
                  {ach.title}
                </div>
                <div className={`text-[11px] ${TIER_STYLES[ach.tier].tierTextColor}`}>
                  {TIER_STYLES[ach.tier].tierLabel}徽章
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="pt-3 border-t border-white/8 flex items-center justify-between gap-3 text-xs text-[#94A3B8]">
          <span>尚未解鎖成就徽章 · 完成新手教學、達成連勝或使用全部劍士出戰即可收集專屬徽章。</span>
        </div>
      )}
    </div>
  );
};

interface AchievementModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: PlayerProfile;
}

export const AchievementModal: React.FC<AchievementModalProps> = ({
  isOpen,
  onClose,
  profile,
}) => {
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const unlockedCount = getUnlockedAchievements(profile).length;
  const rankTitle = getPlayerRankTitle(unlockedCount);
  const usedSet = new Set(profile.usedCharIds);

  const filtered = ACHIEVEMENTS.filter((ach) => {
    const isUnlocked = Boolean(profile.unlockedAt[ach.id]);
    if (filter === 'unlocked') return isUnlocked;
    if (filter === 'locked') return !isUnlocked;
    return true;
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 phone-landscape:p-1.5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="achievement-modal-title"
        className="w-full max-w-4xl max-h-[88vh] phone-landscape:max-h-[94dvh] phone-landscape:max-w-[95vw] flex flex-col rounded-xl bg-[#131823] border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 phone-landscape:px-4 phone-landscape:py-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="space-y-1 phone-landscape:space-y-0">
            <div className="flex items-center gap-2 text-xs phone-landscape:text-[11px] font-semibold text-[#D4A853]">
              <Trophy className="w-4 h-4 phone-landscape:w-3.5 phone-landscape:h-3.5" aria-hidden="true" />
              <span>個人成就檔案 · {rankTitle}</span>
            </div>
            <h3
              id="achievement-modal-title"
              className="font-display text-xl phone-landscape:text-base font-bold text-[#F4F1EA]"
            >
              成就圖鑑 · 徽章總覽
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 phone-landscape:p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="關閉成就圖鑑視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Metrics & Filter */}
        <div className="px-5 py-3.5 phone-landscape:px-4 phone-landscape:py-2 bg-[#0D1118] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 phone-landscape:gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 phone-landscape:gap-x-3 phone-landscape:gap-y-1 text-xs phone-landscape:text-[11px]">
            <div>
              <span className="text-[#94A3B8]">已解鎖徽章</span>
              <div className="font-mono-num tabular-nums text-base phone-landscape:text-sm font-bold text-[#F5C563]">
                {unlockedCount}/{ACHIEVEMENTS.length}
              </div>
            </div>
            <div className="w-px h-7 phone-landscape:h-5 bg-white/10" aria-hidden="true" />
            <div>
              <span className="text-[#94A3B8]">總勝場 / 總場次</span>
              <div className="font-mono-num tabular-nums text-base phone-landscape:text-sm font-bold text-[#F4F1EA]">
                {profile.totalWins} / {profile.totalMatches}
              </div>
            </div>
            <div className="w-px h-7 phone-landscape:h-5 bg-white/10" aria-hidden="true" />
            <div>
              <span className="text-[#94A3B8]">目前 / 最高連勝</span>
              <div className="font-mono-num tabular-nums text-base phone-landscape:text-sm font-bold text-[#F4F1EA]">
                {profile.currentWinStreak} / <span className="text-[#F5C563]">{profile.bestWinStreak}</span>
              </div>
            </div>
            <div className="w-px h-7 phone-landscape:h-5 bg-white/10" aria-hidden="true" />
            <div>
              <span className="text-[#94A3B8]">已使用角色</span>
              <div className="font-mono-num tabular-nums text-base phone-landscape:text-sm font-bold text-[#F4F1EA]">
                {profile.usedCharIds.length}/{CHARACTER_LIST.length}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-[#141A26] p-1 rounded-lg border border-white/10">
            {(
              [
                { key: 'all', label: `全部 (${ACHIEVEMENTS.length})` },
                { key: 'unlocked', label: `已解鎖 (${unlockedCount})` },
                { key: 'locked', label: `進行中 (${ACHIEVEMENTS.length - unlockedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1.5 phone-landscape:px-2.5 phone-landscape:py-1 rounded-md text-xs phone-landscape:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab.key
                    ? 'bg-[#D4A853] text-[#0B0E14]'
                    : 'text-[#CBD5E1] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 phone-landscape:p-3 overflow-y-auto arena-scroll space-y-6 phone-landscape:space-y-3 flex-1 min-h-0">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#94A3B8]">
              {filter === 'unlocked'
                ? '目前尚未解鎖任何成就，快踏入決鬥場或完成新手教學取得第一枚徽章吧！'
                : '恭喜！所有成就徽章皆已全數解鎖。'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-3 phone-landscape:gap-2">
              {filtered.map((ach) => {
                const unlockedTimestamp = profile.unlockedAt[ach.id];
                const unlocked = Boolean(unlockedTimestamp);
                const { current, target } = ach.getProgress(profile);
                const pct = Math.min(100, Math.round((current / Math.max(1, target)) * 100));
                const tier = TIER_STYLES[ach.tier];

                return (
                  <div
                    key={ach.id}
                    className={`rounded-xl border p-4 phone-landscape:p-2.5 flex items-start gap-3.5 phone-landscape:gap-2.5 transition-colors ${
                      unlocked
                        ? 'bg-[#171E2C] border-[#D4A853]/40'
                        : 'bg-[#0E131C] border-white/8'
                    }`}
                  >
                    <AchievementMedallion achievement={ach} unlocked={unlocked} size="lg" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4
                          className={`font-display text-sm font-bold truncate ${
                            unlocked ? 'text-[#F4F1EA]' : 'text-[#94A3B8]'
                          }`}
                        >
                          {ach.title}
                        </h4>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap ${
                            unlocked ? tier.tierTextColor : 'text-[#64748B]'
                          }`}
                        >
                          {unlocked ? `${tier.tierLabel} · 已解鎖` : '未解鎖'}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-[#CBD5E1]">{ach.description}</p>

                      <div className="pt-1 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#94A3B8]">
                            {unlocked && unlockedTimestamp
                              ? `解鎖於 ${new Date(unlockedTimestamp).toLocaleDateString('zh-TW')}`
                              : '達成進度'}
                          </span>
                          <span className="font-mono-num tabular-nums font-bold text-[#F4F1EA]">
                            {current}/{target}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/8 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              unlocked ? 'bg-[#F5C563]' : 'bg-[#64748B]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Character Usage Checklist for "使用過所有角色" */}
          <div className="pt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[#F4F1EA]">
                劍士出戰圖錄（全角色成就進度）
              </h4>
              <span className="font-mono-num tabular-nums text-xs text-[#F5C563] font-semibold">
                {profile.usedCharIds.length} / {CHARACTER_LIST.length} 位已出戰
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 phone-landscape:grid-cols-7 gap-2 phone-landscape:gap-1.5">
              {CHARACTER_LIST.map((ch) => {
                const used = usedSet.has(ch.id);
                const count = profile.charUsageCounts?.[ch.id] ?? 0;
                return (
                  <div
                    key={ch.id}
                    className={`rounded-lg border p-2 flex flex-col items-center gap-1 text-center transition-colors ${
                      used
                        ? 'bg-[#171E2C] border-[#D4A853]/55'
                        : 'bg-[#0C1018] border-white/8 opacity-55'
                    }`}
                  >
                    <div className="relative w-11 h-11 rounded-md overflow-hidden border border-white/15 bg-[#090C12]">
                      <img
                        src={ch.portraitUrl}
                        alt={ch.name}
                        className={`w-full h-full object-cover object-top ${
                          used ? '' : 'grayscale'
                        }`}
                      />
                      {used && (
                        <div className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full bg-[#D4A853] text-[#0B0E14] flex items-center justify-center shadow">
                          <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-semibold truncate w-full ${
                        used ? 'text-[#F4F1EA]' : 'text-[#94A3B8]'
                      }`}
                    >
                      {ch.name}
                    </span>
                    <span className="font-mono-num tabular-nums text-[10px] text-[#94A3B8]">
                      出戰 {count} 場
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface AchievementToastProps {
  achievements: AchievementDefinition[];
  onDismiss: () => void;
}

export const AchievementToast: React.FC<AchievementToastProps> = ({
  achievements,
  onDismiss,
}) => {
  useEffect(() => {
    if (achievements.length === 0) return;
    const timer = window.setTimeout(onDismiss, 4500);
    return () => window.clearTimeout(timer);
  }, [achievements, onDismiss]);

  return (
    <AnimatePresence>
      {achievements.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-5 right-5 phone-landscape:bottom-2 phone-landscape:right-2 z-[90] w-[320px] phone-landscape:w-[270px] max-w-[calc(100vw-2rem)] space-y-2 pointer-events-auto"
          role="status"
          aria-live="polite"
        >
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className="rounded-xl bg-[#141A26]/95 border border-[#F5C563]/70 shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md p-3.5 flex items-center gap-3"
            >
              <AchievementMedallion achievement={ach} unlocked size="md" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold tracking-wider text-[#F5C563]">
                  解鎖成就徽章
                </div>
                <div className="font-display text-sm font-bold text-[#F4F1EA] truncate">
                  {ach.title}
                </div>
                <div className="text-[11px] text-[#CBD5E1] line-clamp-2">{ach.description}</div>
              </div>
              <button
                type="button"
                onClick={onDismiss}
                className="p-1 rounded text-[#94A3B8] hover:text-white transition-colors cursor-pointer shrink-0"
                aria-label="關閉成就通知"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
