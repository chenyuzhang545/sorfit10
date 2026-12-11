import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  CloudSun,
  Compass,
  Image as ImageIcon,
  Music,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CHARACTER_LIST } from '../data/characters';
import type { CharacterId, GameDifficulty } from '../types/game';
import {
  ACHIEVEMENTS,
  getPlayerRankTitle,
  getUnlockedAchievements,
  usePlayerProfile,
} from '../utils/achievements';
import { AchievementModal } from './AchievementUI';
import { AdventureLeaderboardModal } from './AdventureLeaderboardModal';
import { AudioSettingsControl } from './AudioSettingsControl';
import { CharacterGalleryModal } from './CharacterGalleryModal';
import { ClimateCompendiumModal } from './ClimateCompendiumModal';
import { AmbientClimateBackground, useAmbientClimate } from './AmbientClimateBackground';

interface TitleScreenProps {
  difficulty: GameDifficulty;
  onChangeDifficulty: (difficulty: GameDifficulty) => void;
  onStartAdventure: () => void;
  onEnterBattleLobby: () => void;
  bgmMuted: boolean;
  soundMuted: boolean;
  onToggleBgm: () => void;
  onToggleSound: () => void;
}

// Split all 20 fighters evenly across left (10) and right (10) flanks
const LEFT_FLANK_IDS: CharacterId[] = [
  'akatsuki',
  'sotetsu',
  'kagetsuki',
  'idiyas',
  'endarat',
  'calaway',
  'yuyuchen',
  'luoluowei',
  'daioshuke',
  'author',
];

const RIGHT_FLANK_IDS: CharacterId[] = [
  'shulk',
  'li',
  'karma',
  'manas',
  'lushadela',
  'ailan',
  'celesa',
  'ine',
  'nitona',
  'vivian_anastasia',
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  difficulty,
  onChangeDifficulty,
  onStartAdventure,
  onEnterBattleLobby,
  bgmMuted,
  soundMuted,
  onToggleBgm,
  onToggleSound,
}) => {
  const isAdventureLocked = difficulty === 'simple';
  const { preset: currentPhase, cycleClimate } = useAmbientClimate(8500);
  const profile = usePlayerProfile();
  const unlockedAchievementCount = getUnlockedAchievements(profile).length;
  const playerRankTitle = getPlayerRankTitle(unlockedAchievementCount);
  const [featuredCharId, setFeaturedCharId] = useState<CharacterId>('akatsuki');
  const [flankOffset, setFlankOffset] = useState(0);
  const [showGallery, setShowGallery] = useState(false);
  const [showClimate, setShowClimate] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  // Subtle spotlight rotation across characters every 6 seconds (paused while viewing Modals)
  useEffect(() => {
    if (showGallery || showClimate || showAchievements || showLeaderboard) return;
    const id = window.setInterval(() => {
      setFeaturedCharId((prev) => {
        const curIdx = CHARACTER_LIST.findIndex((c) => c.id === prev);
        return CHARACTER_LIST[(curIdx + 1) % CHARACTER_LIST.length].id;
      });
    }, 6000);
    return () => window.clearInterval(id);
  }, [showGallery, showClimate, showAchievements, showLeaderboard]);

  // Rotate left & right 4-character flank showcases every 4.5 seconds
  useEffect(() => {
    if (showGallery || showClimate || showAchievements || showLeaderboard) return;
    const id = window.setInterval(() => {
      setFlankOffset((prev) => (prev + 2) % LEFT_FLANK_IDS.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [showGallery, showClimate, showAchievements, showLeaderboard]);

  const featuredChar = useMemo(
    () => CHARACTER_LIST.find((c) => c.id === featuredCharId) ?? CHARACTER_LIST[0],
    [featuredCharId]
  );

  const visibleLeftChars = useMemo(() => {
    const len = LEFT_FLANK_IDS.length;
    return [0, 1, 2, 3]
      .map((i) => CHARACTER_LIST.find((c) => c.id === LEFT_FLANK_IDS[(flankOffset + i) % len])!)
      .filter(Boolean);
  }, [flankOffset]);

  const visibleRightChars = useMemo(() => {
    const len = RIGHT_FLANK_IDS.length;
    return [0, 1, 2, 3]
      .map((i) => CHARACTER_LIST.find((c) => c.id === RIGHT_FLANK_IDS[(flankOffset + i) % len])!)
      .filter(Boolean);
  }, [flankOffset]);

  return (
    <div className="relative min-h-dvh lg:h-dvh phone-landscape:h-dvh w-full overflow-x-hidden lg:overflow-hidden phone-landscape:overflow-hidden flex flex-col justify-between text-[#F4F1EA]">
      {/* Auto-Cycling Dynamic Climate Backdrop */}
      <AmbientClimateBackground
        preset={currentPhase}
        scrimClassName="bg-gradient-to-b from-[#0b101b]/24 via-[#0c1220]/10 to-[#090d16]/48"
      />

      {/* Top Navigation Bar */}
      <header className="relative z-20 shrink-0 w-full max-w-[1400px] mx-auto px-5 sm:px-8 py-2.5 lg:py-3 phone-landscape:px-4 phone-landscape:py-1.5 flex items-center justify-between gap-4 border-b border-white/10">
        <div className="flex items-center gap-3 text-xs">
          <span className={`font-semibold ${currentPhase.accentClass}`}>
            天象流轉 · {currentPhase.label}
          </span>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span className="hidden sm:inline phone-landscape:inline text-[#94A3B8] truncate max-w-[42vw]">
            {currentPhase.sublabel}
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3.5 text-xs">
          <button
            type="button"
            onClick={onToggleBgm}
            aria-pressed={!bgmMuted && !soundMuted}
            title={bgmMuted || soundMuted ? '開啟背景音樂' : '靜音背景音樂'}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
              bgmMuted || soundMuted ? 'text-[#64748B] hover:text-white' : 'text-[#F5C563]'
            }`}
          >
            <Music className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">
              {bgmMuted || soundMuted ? '音樂靜音' : '道場雅樂'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-pressed={soundMuted}
            aria-label={soundMuted ? '開啟全部音效' : '全部靜音'}
            className={`p-1.5 rounded transition-colors cursor-pointer ${
              soundMuted ? 'text-[#F87171]' : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <AudioSettingsControl />
        </div>
      </header>

      {/* Main Hero Stage with 4-Card Auto-Rotating Flanks and Single-Screen Center */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-2.5 lg:py-3 phone-landscape:px-4 phone-landscape:py-1.5 grid grid-cols-1 lg:grid-cols-12 phone-landscape:grid-cols-[230px_1fr] items-center gap-4 lg:gap-6 phone-landscape:gap-x-4 phone-landscape:gap-y-1.5">
        {/* Left Character Artwork Mosaic (Desktop: 4 rotating fighters) */}
        <div className="hidden lg:grid phone-landscape:hidden lg:col-span-3 grid-cols-2 gap-3 self-center">
          {visibleLeftChars.map((char, idx) => {
            const isActive = featuredChar.id === char.id;
            return (
              <motion.button
                key={`left-slot-${idx}-${char.id}`}
                type="button"
                initial={{ opacity: 0.25, scale: 0.96 }}
                animate={{ opacity: 1, scale: isActive ? 1.02 : 1 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                onClick={() => setFeaturedCharId(char.id)}
                className={`group relative overflow-hidden rounded-xl border text-left transition-all duration-300 cursor-pointer aspect-[3/4] max-h-[34dvh] w-full ${
                  isActive
                    ? 'border-[#D4A853] shadow-[0_0_25px_rgba(212,168,83,0.3)]'
                    : 'border-white/12 opacity-85 hover:opacity-100 hover:border-white/35'
                }`}
              >
                <img
                  src={char.portraitUrl}
                  alt={char.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07090E]/90 via-transparent to-transparent" />
                <div className="absolute bottom-2 left-2.5 right-2.5">
                  <div className="font-display text-sm font-bold text-[#F4F1EA] leading-tight">
                    {char.name}
                  </div>
                  <div className="text-[10px] text-[#94A3B8] truncate">{char.title}</div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Center Hero Title + Primary Entry Actions + Featured Artwork Preview */}
        <div className="lg:col-span-6 phone-landscape:contents flex flex-col items-center text-center space-y-3.5 xl:space-y-4 py-1">
          {/* Featured Character Vertical Portrait Closeup — click to open Character Gallery directly */}
          <motion.button
            type="button"
            key={featuredChar.id}
            initial={{ opacity: 0.4, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45 }}
            onClick={() => setShowGallery(true)}
            aria-label={`查看 ${featuredChar.name} 角色畫廊`}
            className="group relative mx-auto h-[27dvh] min-h-[196px] max-h-[268px] aspect-[3/4] phone-landscape:col-start-1 phone-landscape:row-start-1 phone-landscape:h-[148px] phone-landscape:min-h-0 phone-landscape:max-h-none rounded-2xl phone-landscape:rounded-xl overflow-hidden border border-[#D4A853]/45 hover:border-[#F5C563] bg-[#090C14] shadow-2xl transition-colors cursor-pointer text-left shrink-0"
          >
            <img
              src={featuredChar.portraitUrl}
              alt={`${featuredChar.name} 角色美術圖`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain object-center transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div
              className="absolute inset-x-0 bottom-0 h-[42%] pointer-events-none"
              style={{
                background: 'linear-gradient(180deg, transparent 0%, rgba(7,9,14,0.92) 82%)',
              }}
            />
            <span className="absolute top-2 right-2 phone-landscape:top-1.5 phone-landscape:right-1.5 inline-flex items-center gap-1 rounded-md bg-[#07090E]/75 border border-[#D4A853]/40 group-hover:border-[#F5C563] px-1.5 py-0.5 text-[10px] font-medium text-[#F5C563] group-hover:text-white transition-colors backdrop-blur-sm">
              <ImageIcon className="w-2.5 h-2.5" aria-hidden="true" />
              <span>畫廊</span>
            </span>
            <div className="absolute bottom-2 left-2.5 right-2.5 phone-landscape:bottom-1.5 phone-landscape:left-2 phone-landscape:right-2 text-left">
              <div className="text-[10px] font-semibold text-[#D4A853] tracking-wider truncate">
                {featuredChar.epithet}
              </div>
              <div className="flex items-baseline justify-between gap-1.5">
                <span className="font-display text-base xl:text-lg phone-landscape:text-sm font-black text-[#F4F1EA] leading-tight truncate">
                  {featuredChar.name}
                </span>
                <span className="text-[10px] text-[#CBD5E1] font-mono-num shrink-0">
                  {featuredChar.id === 'nitona'
                    ? `${featuredChar.maxHp}%`
                    : featuredChar.id === 'vivian_anastasia'
                      ? '450×2'
                      : featuredChar.maxHp}
                  ·速{featuredChar.baseSpeed}
                </span>
              </div>
              <div className="text-[10px] text-[#CBD5E1]/90 truncate">{featuredChar.title}</div>
            </div>
          </motion.button>

          {/* Title + Controls Wrapper (Right column in phone landscape) */}
          <div className="w-full flex flex-col items-center text-center space-y-3 xl:space-y-4 phone-landscape:col-start-2 phone-landscape:row-start-1 phone-landscape:row-span-3 phone-landscape:space-y-2">
            {/* Grand Title */}
            <div className="space-y-1.5 phone-landscape:space-y-0.5">
              <p className="text-[11px] sm:text-xs phone-landscape:text-[11px] tracking-[0.26em] phone-landscape:tracking-[0.2em] text-[#D4A853] font-semibold">
                和風戰術卡牌決鬥 · 全二十名劍士參戰
              </p>
              <h1
                className="font-display text-5xl sm:text-6xl xl:text-7xl phone-landscape:text-4xl font-black tracking-tight text-balance leading-none"
                style={{
                  background: 'linear-gradient(180deg, #FFFBEB 0%, #F5C563 58%, #B45309 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  filter: `drop-shadow(0 8px 32px ${currentPhase.glowColor})`,
                }}
              >
                刃鳴決鬥
              </h1>
              <p className="max-w-lg mx-auto text-xs xl:text-sm text-[#CBD5E1] leading-snug phone-landscape:hidden">
                晝夜更替、風雨雷電左右戰局，在瞬息萬變的天象下運籌牌組、斬破宿敵。
              </p>
            </div>

            {/* Difficulty Selector (Blue cards matching「進入對戰大廳」directly below title) */}
            <div className="w-full max-w-2xl mx-auto space-y-1.5 phone-landscape:space-y-1">
              <div
                role="radiogroup"
                aria-label="選擇遊戲難度"
                className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-2.5 lg:gap-3 phone-landscape:gap-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={difficulty === 'normal'}
                  onClick={() => onChangeDifficulty('normal')}
                  className={`group w-full rounded-xl px-5 py-2.5 xl:py-3 phone-landscape:px-3 phone-landscape:py-2 border text-left transition-all cursor-pointer ${
                    difficulty === 'normal'
                      ? 'bg-gradient-to-br from-[#0284C7] to-[#1E40AF] hover:from-[#0EA5E9] hover:to-[#1D4ED8] border-[#7DD3FC]/60 shadow-[0_14px_34px_rgba(2,132,199,0.42)]'
                      : 'bg-[#0F1B33]/85 hover:bg-[#16274A]/90 border-[#38BDF8]/30 hover:border-[#38BDF8]/60 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 phone-landscape:gap-1.5 font-display text-lg xl:text-xl phone-landscape:text-sm font-black text-white whitespace-nowrap">
                      <Shield className="w-4 h-4 xl:w-5 xl:h-5 phone-landscape:w-4 phone-landscape:h-4 text-[#BAE6FD]" aria-hidden="true" />
                      一般模式
                    </span>
                    <span
                      className={`text-[11px] phone-landscape:text-[10px] font-bold px-2 py-0.5 phone-landscape:px-1.5 rounded whitespace-nowrap ${
                        difficulty === 'normal'
                          ? 'bg-white/20 text-white'
                          : 'bg-white/10 text-[#94A3B8]'
                      }`}
                    >
                      {difficulty === 'normal' ? '已選擇 · 預設' : '預設'}
                    </span>
                  </div>
                  <p className="text-[11px] xl:text-xs phone-landscape:text-[11px] text-[#E0F2FE]/90 mt-0.5 truncate">
                    全角色完整牌組與機制 · 含冒險模式
                  </p>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={difficulty === 'simple'}
                  onClick={() => onChangeDifficulty('simple')}
                  className={`group w-full rounded-xl px-5 py-2.5 xl:py-3 phone-landscape:px-3 phone-landscape:py-2 border text-left transition-all cursor-pointer ${
                    difficulty === 'simple'
                      ? 'bg-gradient-to-br from-[#0284C7] to-[#1E40AF] hover:from-[#0EA5E9] hover:to-[#1D4ED8] border-[#7DD3FC]/60 shadow-[0_14px_34px_rgba(2,132,199,0.42)]'
                      : 'bg-[#0F1B33]/85 hover:bg-[#16274A]/90 border-[#38BDF8]/30 hover:border-[#38BDF8]/60 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 phone-landscape:gap-1.5 font-display text-lg xl:text-xl phone-landscape:text-sm font-black text-white whitespace-nowrap">
                      <Sparkles className="w-4 h-4 xl:w-5 xl:h-5 phone-landscape:w-4 phone-landscape:h-4 text-[#BAE6FD]" aria-hidden="true" />
                      簡單模式
                    </span>
                    <span
                      className={`text-[11px] phone-landscape:text-[10px] font-bold px-2 py-0.5 phone-landscape:px-1.5 rounded whitespace-nowrap ${
                        difficulty === 'simple'
                          ? 'bg-white/20 text-white'
                          : 'bg-white/10 text-[#94A3B8]'
                      }`}
                    >
                      {difficulty === 'simple' ? '已選擇 · 輕量' : '輕量'}
                    </span>
                  </div>
                  <p className="text-[11px] xl:text-xs phone-landscape:text-[11px] text-[#E0F2FE]/90 mt-0.5 truncate">
                    精簡卡牌與機制 · 禁用業、戴奧修克、妮托娜、雙子與冒險模式
                  </p>
                </button>
              </div>
              <p className="text-[11px] phone-landscape:text-[10px] text-[#94A3B8]">
                ※ 不同難度的玩家無法連線對戰；簡單模式無法遊玩冒險模式。
              </p>
            </div>

            {/* Primary Action Buttons */}
            <div className="w-full max-w-2xl mx-auto space-y-2.5 lg:space-y-3 phone-landscape:space-y-1.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-2.5 lg:gap-3 phone-landscape:gap-2">
                <button
                  type="button"
                  disabled={isAdventureLocked}
                  onClick={() => {
                    if (!isAdventureLocked) onStartAdventure();
                  }}
                  title={
                    isAdventureLocked
                      ? '冒險模式僅限「一般模式」遊玩，請於下方切換難度'
                      : '進入十六關試煉冒險模式'
                  }
                  className={`group w-full rounded-xl px-5 py-2.5 xl:py-3 phone-landscape:px-3.5 phone-landscape:py-2 border text-left transition-all ${
                    isAdventureLocked
                      ? 'bg-[#1A1F2B]/80 border-white/15 opacity-60 cursor-not-allowed'
                      : 'bg-gradient-to-br from-[#D97706] via-[#B45309] to-[#78350F] hover:from-[#F59E0B] hover:to-[#92400E] border-[#FDE68A]/45 shadow-[0_14px_34px_rgba(217,119,6,0.34)] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 phone-landscape:gap-1.5 font-display text-lg xl:text-xl phone-landscape:text-base font-black text-white whitespace-nowrap">
                      <Compass className="w-4 h-4 xl:w-5 xl:h-5 phone-landscape:w-4 phone-landscape:h-4 text-[#FEF3C7]" aria-hidden="true" />
                      冒險模式
                    </span>
                    {isAdventureLocked ? (
                      <span className="text-[11px] phone-landscape:text-[10px] font-bold px-2 py-0.5 phone-landscape:px-1.5 rounded bg-black/45 border border-white/20 text-[#FCD34D] whitespace-nowrap">
                        一般模式限定
                      </span>
                    ) : (
                      <Compass className="w-4 h-4 text-[#FEF3C7]/85 group-hover:translate-x-0.5 transition-transform" />
                    )}
                  </div>
                  <p className="text-[11px] xl:text-xs phone-landscape:text-[11px] text-[#FEF3C7]/90 mt-0.5 truncate">
                    {isAdventureLocked
                      ? '簡單模式下無法遊玩冒險模式，切換回「一般模式」即可解鎖'
                      : '十六關試煉 · 挑戰電腦雙人陣容與英雄榜'}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={onEnterBattleLobby}
                  className="group w-full rounded-xl px-5 py-2.5 xl:py-3 phone-landscape:px-3.5 phone-landscape:py-2 bg-gradient-to-br from-[#C83E37] to-[#991B1B] hover:from-[#DC4A42] hover:to-[#B91C1C] border border-[#FCA5A5]/40 text-left shadow-[0_14px_34px_rgba(200,62,55,0.38)] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 phone-landscape:gap-1.5 font-display text-lg xl:text-xl phone-landscape:text-base font-black text-white whitespace-nowrap">
                      <Swords className="w-4 h-4 xl:w-5 xl:h-5 phone-landscape:w-4 phone-landscape:h-4 text-[#FDE68A]" aria-hidden="true" />
                      進入對戰大廳
                    </span>
                    <Swords className="w-4 h-4 text-[#FDE68A]/85 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                  <p className="text-[11px] xl:text-xs phone-landscape:text-[11px] text-[#FECACA] mt-0.5 truncate">
                    對戰電腦 AI · 單機雙人 · 跨裝置連線（{difficulty === 'simple' ? '簡單模式' : '一般模式'}）
                  </p>
                </button>
              </div>

              {/* Compendium, Gallery & Leaderboard Quartet: 劍士畫廊 · 氣候圖鑑 · 成就圖鑑 · 英雄排行 */}
              <div className="grid grid-cols-2 sm:grid-cols-4 phone-landscape:grid-cols-4 gap-2 lg:gap-2.5 phone-landscape:gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGallery(true)}
                  className="group w-full rounded-xl px-3.5 py-2.5 xl:py-3 phone-landscape:px-2 phone-landscape:py-1.5 bg-gradient-to-br from-[#4338CA] to-[#312E81] hover:from-[#4F46E5] hover:to-[#3730A3] border border-[#A5B4FC]/45 text-left shadow-[0_14px_34px_rgba(67,56,202,0.36)] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm xl:text-base phone-landscape:text-xs font-black text-white whitespace-nowrap shrink-0">
                      <ImageIcon className="w-4 h-4 phone-landscape:w-3.5 phone-landscape:h-3.5 text-[#E0E7FF] shrink-0" aria-hidden="true" />
                      劍士畫廊
                    </span>
                    <ImageIcon className="w-3.5 h-3.5 text-[#E0E7FF]/85 group-hover:translate-x-0.5 transition-transform shrink-0 hidden xl:block" />
                  </div>
                  <p className="text-[11px] phone-landscape:text-[10px] text-[#E0E7FF]/90 mt-0.5 truncate">
                    立繪、奧義與牌組
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setShowClimate(true)}
                  className="group w-full rounded-xl px-3.5 py-2.5 xl:py-3 phone-landscape:px-2 phone-landscape:py-1.5 bg-gradient-to-br from-[#0F766E] to-[#115E59] hover:from-[#0D9488] hover:to-[#0F766E] border border-[#5EEAD4]/40 text-left shadow-[0_14px_34px_rgba(15,118,110,0.36)] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm xl:text-base phone-landscape:text-xs font-black text-white whitespace-nowrap shrink-0">
                      <CloudSun className="w-4 h-4 phone-landscape:w-3.5 phone-landscape:h-3.5 text-[#CCFBF1] shrink-0" aria-hidden="true" />
                      氣候圖鑑
                    </span>
                    <CloudSun className="w-3.5 h-3.5 text-[#CCFBF1]/85 group-hover:translate-x-0.5 transition-transform shrink-0 hidden xl:block" />
                  </div>
                  <p className="text-[11px] phone-landscape:text-[10px] text-[#CCFBF1]/90 mt-0.5 truncate">
                    晝夜、降雨與天象
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAchievements(true)}
                  className="group w-full rounded-xl px-3.5 py-2.5 xl:py-3 phone-landscape:px-2 phone-landscape:py-1.5 bg-gradient-to-br from-[#6D28D9] to-[#4C1D95] hover:from-[#7C3AED] hover:to-[#5B21B6] border border-[#C4B5FD]/45 text-left shadow-[0_14px_34px_rgba(109,40,217,0.36)] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm xl:text-base phone-landscape:text-xs font-black text-white whitespace-nowrap shrink-0">
                      <Trophy className="w-4 h-4 phone-landscape:w-3.5 phone-landscape:h-3.5 text-[#FDE68A] shrink-0" aria-hidden="true" />
                      成就圖鑑
                    </span>
                    <Trophy className="w-3.5 h-3.5 text-[#FDE68A]/85 group-hover:translate-x-0.5 transition-transform shrink-0 hidden xl:block" />
                  </div>
                  <p className="text-[11px] phone-landscape:text-[10px] text-[#EDE9FE]/90 mt-0.5 truncate font-mono-num tabular-nums">
                    {unlockedAchievementCount}/{ACHIEVEMENTS.length} · {playerRankTitle}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLeaderboard(true)}
                  className="group w-full rounded-xl px-3.5 py-2.5 xl:py-3 phone-landscape:px-2 phone-landscape:py-1.5 bg-gradient-to-br from-[#B45309] via-[#92400E] to-[#78350F] hover:from-[#D97706] hover:to-[#92400E] border border-[#FCD34D]/45 text-left shadow-[0_14px_34px_rgba(180,83,9,0.36)] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm xl:text-base phone-landscape:text-xs font-black text-white whitespace-nowrap shrink-0">
                      <Award className="w-4 h-4 phone-landscape:w-3.5 phone-landscape:h-3.5 text-[#FDE68A] shrink-0" aria-hidden="true" />
                      英雄排行
                    </span>
                    <Award className="w-3.5 h-3.5 text-[#FDE68A]/85 group-hover:translate-x-0.5 transition-transform shrink-0 hidden xl:block" />
                  </div>
                  <p className="text-[11px] phone-landscape:text-[10px] text-[#FEF3C7]/90 mt-0.5 truncate">
                    全球冒險雲端排名
                  </p>
                </button>
              </div>
            </div>
          </div>

          <div className="phone-landscape:col-start-1 phone-landscape:row-start-3 flex flex-wrap items-center justify-center gap-5 text-xs phone-landscape:text-[11px] text-[#94A3B8]">
            <button
              type="button"
              onClick={cycleClimate}
              className="hover:text-white transition-colors cursor-pointer"
            >
              切換背景天象（目前：{currentPhase.label}）
            </button>
          </div>
        </div>

        {/* Right Character Artwork Mosaic (Desktop: 4 rotating fighters) */}
        <div className="hidden lg:grid phone-landscape:hidden lg:col-span-3 grid-cols-2 gap-3 self-center">
          {visibleRightChars.map((char, idx) => {
            const isActive = featuredChar.id === char.id;
            return (
              <motion.button
                key={`right-slot-${idx}-${char.id}`}
                type="button"
                initial={{ opacity: 0.25, scale: 0.96 }}
                animate={{ opacity: 1, scale: isActive ? 1.02 : 1 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                onClick={() => setFeaturedCharId(char.id)}
                className={`group relative overflow-hidden rounded-xl border text-left transition-all duration-300 cursor-pointer aspect-[3/4] max-h-[34dvh] w-full ${
                  isActive
                    ? 'border-[#D4A853] shadow-[0_0_25px_rgba(212,168,83,0.3)]'
                    : 'border-white/12 opacity-85 hover:opacity-100 hover:border-white/35'
                }`}
              >
                <img
                  src={char.portraitUrl}
                  alt={char.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07090E]/90 via-transparent to-transparent" />
                <div className="absolute bottom-2 left-2.5 right-2.5">
                  <div className="font-display text-sm font-bold text-[#F4F1EA] leading-tight">
                    {char.name}
                  </div>
                  <div className="text-[10px] text-[#94A3B8] truncate">{char.title}</div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Mobile / Tablet Bottom Character Strip */}
        <div className="lg:hidden phone-landscape:flex phone-landscape:col-start-1 phone-landscape:row-start-2 flex gap-2.5 phone-landscape:gap-1.5 overflow-x-auto pb-2 phone-landscape:pb-1 snap-x arena-scroll">
          {CHARACTER_LIST.map((char) => {
            const isActive = featuredChar.id === char.id;
            return (
              <button
                key={char.id}
                type="button"
                onClick={() => setFeaturedCharId(char.id)}
                className={`shrink-0 snap-start w-20 phone-landscape:w-14 rounded-lg overflow-hidden border transition-all cursor-pointer ${
                  isActive ? 'border-[#D4A853]' : 'border-white/15 opacity-75'
                }`}
              >
                <div className="h-24 phone-landscape:h-12 bg-[#0D111A]">
                  <img
                    src={char.portraitUrl}
                    alt={char.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="px-1 py-1 phone-landscape:py-0.5 bg-[#0B0E14] text-[11px] phone-landscape:text-[10px] font-bold text-center truncate">
                  {char.name}
                </div>
              </button>
            );
          })}
        </div>
      </main>

      <CharacterGalleryModal
        isOpen={showGallery}
        initialCharId={featuredChar.id}
        initialDifficulty={difficulty}
        onClose={() => setShowGallery(false)}
      />

      <ClimateCompendiumModal isOpen={showClimate} onClose={() => setShowClimate(false)} />

      <AchievementModal
        isOpen={showAchievements}
        onClose={() => setShowAchievements(false)}
        profile={profile}
      />

      <AdventureLeaderboardModal
        isOpen={showLeaderboard}
        onClose={() => setShowLeaderboard(false)}
      />
    </div>
  );
};
