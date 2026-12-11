import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Film,
  Image as ImageIcon,
  Layers,
  Shield,
  Sparkles,
  Swords,
  User,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react';
import {
  CELESA_SUMMON_META,
  CHARACTER_LIST,
  DAI_CAPACITOR_COMBOS,
} from '../data/characters';
import {
  getEffectiveAkatsukiEdgeDeck,
  getEffectiveAnastasiaChaosDeck,
  getEffectiveCharacterDefinition,
  getEffectiveEndaratHellDeck,
  isCharacterSelectableInDifficulty,
} from '../data/difficultyRules';
import { ACTION_IMAGES, CHARACTER_GALLERY_ARTWORKS, GalleryArtworkSpec } from '../data/actionPortraits';
import type { CharacterDefinition, CharacterId, GameDifficulty } from '../types/game';

interface CharacterGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCharId?: CharacterId;
  initialDifficulty?: GameDifficulty;
}

type GalleryTab = 'intro' | 'artworks' | 'animations' | 'deck';

type GalleryArtworkItem = GalleryArtworkSpec;

interface GalleryAnimationItem {
  id: string;
  title: string;
  triggerCard: string;
  description: string;
  videoUrl: string;
}

const CHARACTER_ANIMATIONS: Partial<Record<CharacterId, GalleryAnimationItem[]>> = {
  akatsuki: [
    {
      id: 'aki_edge_release_anim',
      title: '鋒刃解放',
      triggerCard: '奧義・鋒刃解放',
      description: '劍氣赤紅凝聚，解放「鋒刃」流派高爆發斬擊姿態與專屬牌組。',
      videoUrl: '/assets/aistudio/akatsuki_edge_release.mp4',
    },
    {
      id: 'aki_shiniten_anim',
      title: '心一合天',
      triggerCard: '奧義・心一合天',
      description: '天藍劍域展開，劍心合一重返「心合」沉穩守勢流派。',
      videoUrl: '/assets/aistudio/_1_33d1334a.mp4',
    },
  ],
  sotetsu: [
    {
      id: 'sot_mountain_anim',
      title: '泰山壓頂',
      triggerCard: '奧義・泰山壓頂',
      description: '周身捲起呼嘯風暴蓄勢，隨即凌空躍起以大太刀劈出震撼全場的破軍一擊。',
      videoUrl: '/assets/aistudio/___b1dec7d2.mp4',
    },
  ],
  kagetsuki: [
    {
      id: 'kag_hell_gate_anim',
      title: '地獄門',
      triggerCard: '奧義・地獄門',
      description: '烏雲自周遭匯聚蓄勢（1.5 秒），隨即自滿月屋檐疾躍發動瞬殺奧義「地獄門」，播放後於目標身上迸裂鮮紅血光。',
      videoUrl: '/assets/aistudio/____e6d61cc1.mp4',
    },
  ],
  idiyas: [
    {
      id: 'hailey_white_shadow_anim',
      title: '白影流光萬破敵',
      triggerCard: '集滿 4 張白影 / 奇蹟祈願',
      description: '聚斂聖潔金芒，釋放貫穿全場敵陣的金色極光裁決。',
      videoUrl: '/assets/aistudio/___9d98b819.mp4',
    },
  ],
  endarat: [
    {
      id: 'endarat_fall_anim',
      title: '墮落 · 地獄降臨',
      triggerCard: '墮落 / 騎士形態血量歸零下馬',
      description: '周遭凝聚藍色鬼火蓄力（1.5 秒），隨即播放闇騎墮落斬裂動畫，結束後無縫化作藍色鬼火席捲全場，捨棄坐騎進入「地獄」形態。',
      videoUrl: '/assets/aistudio/_____b83c5127.mp4',
    },
  ],
  yuyuchen: [
    {
      id: 'yuyuchen_infinite_anim',
      title: '無境-時空次元',
      triggerCard: '奧義・無境-時空次元',
      description: '迸發七彩時空光束撕裂維度，瞬間凝聚 8 層「輪轉時空」。',
      videoUrl: '/assets/aistudio/__9e6aaa20.mp4',
    },
  ],
  li: [
    {
      id: 'li_azure_blade_anim',
      title: '清浪碧海斷銀刀',
      triggerCard: '奧義・清浪碧海斷銀刀',
      description: '迴旋碧水破浪而出，引動落幕水簾斬擊敵方全體並附著潮濕。',
      videoUrl: '/assets/aistudio/video_1196603_cf6abc9d.mp4',
    },
  ],
  manas: [
    {
      id: 'manas_forest_breeze_anim',
      title: '森意徐風吹盡天涯',
      triggerCard: '奧義・森意徐風吹盡天涯',
      description: '先於角色周遭凝聚生機盎然的翠綠光華與新葉（1.5 秒），隨後播放「森意徐風吹盡天涯」奧義動畫，結束後無縫化作淺綠色生命之風席捲全場。',
      videoUrl: '/assets/aistudio/____03f18ca9.mp4',
    },
  ],
  lushadela: [
    {
      id: 'lushadela_prayer_anim',
      title: '月神，吾向您祈求',
      triggerCard: '奧義・月神，吾向您祈求',
      description: '與天空月之魔法陣共鳴，銀月光華傾注令本回合每次出牌連環觸發冷月判定。',
      videoUrl: '/assets/aistudio/___6d1ad1a5.mp4',
    },
  ],
  ailan: [
    {
      id: 'ailan_daylily_realm_anim',
      title: '日光蘭之境',
      triggerCard: '奧義・日光蘭之境',
      description: '群鬼自暗霧凝聚，推開巨門聖白之光，為對方全體附加 1 層「死亡侵蝕」，並將選定宿敵禁錮至深淵沉眠甦醒為止。',
      videoUrl: '/assets/aistudio/______1c0db69b.mp4',
    },
  ],
  celesa: [
    {
      id: 'celesa_beacon_fire_anim',
      title: '烽火連天',
      triggerCard: '奧義・烽火連天',
      description: '周遭砲火齊鳴蓄勢，吹響戰場號角召喚全套軍團兵器，隨後餘燼火焰於指揮官周身收束。',
      videoUrl: '/assets/aistudio/____6b016f5e.mp4',
    },
  ],
  ine: [
    {
      id: 'ine_starbreaker_anim',
      title: '碎星（流星共鳴）',
      triggerCard: '持有「流星」時發動「碎星」',
      description: '細劍周身凝聚璀璨星光（1.5 秒），隨即釋放西洋劍終極貫穿奧義，播放後星芒化作高速流星朝宿敵飛馳擊中！',
      videoUrl: '/assets/aistudio/___edf96980.mp4',
    },
  ],
  nitona: [
    {
      id: 'nit_shenfeng_anim',
      title: '神封',
      triggerCard: '奧義・神封',
      description: '中央先以金光構築並旋轉金字塔蓄勢（1.5 秒），隨後降臨神聖金字塔封印奧義，結束後金字塔化作金光微粒向四面八方消散。',
      videoUrl: '/assets/aistudio/nitona_shenfeng.mp4',
    },
  ],
  vivian_anastasia: [
    {
      id: 'va_chaos_transform_anim',
      title: '渾沌轉化',
      triggerCard: 'Vivian · 渾沌轉化',
      description: '純白秩序光華發散，破碎鏡界中切換由 Anastasia 執雙刃迎戰。',
      videoUrl: '/assets/aistudio/____69ddf999.mp4',
    },
    {
      id: 'va_order_return_anim',
      title: '秩序再臨',
      triggerCard: 'Anastasia · 秩序再臨',
      description: '暗影氣息消散，純白聖光重新收束喚回執弓之姿的 Vivian。',
      videoUrl: '/assets/aistudio/______e7fa6366.mp4',
    },
  ],
  luoluowei: [
    {
      id: 'luo_delusion_anim',
      title: '妄想成真',
      triggerCard: '奧義・妄想成真',
      description: '身旁迸發靈光一閃（1.5 秒），隨即開啟心盲實見動畫，結束後綻放金色光環圍繞角色。',
      videoUrl: '/assets/aistudio/____1edcbdbc.mp4',
    },
  ],
  author: [
    {
      id: 'author_rocking_horse_anim',
      title: '作者玩搖搖馬',
      triggerCard: '奧義・作者玩搖搖馬',
      description: '周遭迸發繽紛歡樂特效（1.5 秒），隨即播放作者玩搖搖馬實景動畫，結束後歡樂光輝朝角色收束，必定獲得 14% 好心情。',
      videoUrl: '/assets/aistudio/___f478eee9.mp4',
    },
  ],
  daioshuke: [
    {
      id: 'dai_flood_anim',
      title: '洪流',
      triggerCard: '奧義・洪流',
      description: '周遭湧現電弧蓄勢（1.5 秒），隨後播放「洪流」機甲動畫，結束後電流收束回角色體內並於持續期間散發藍光。',
      videoUrl: '/assets/aistudio/_____1cdbb5b7.mp4',
    },
  ],
  calaway: [
    {
      id: 'cal_lucky_shot_anim',
      title: '傳奇槍手的好運',
      triggerCard: '奧義・傳奇槍手的好運',
      description: '先於角色周遭捲起策馬奔騰的荒漠塵浪與疾風（1.5 秒），隨即播放夕陽馳騁雙槍連射動畫，結束後金色幸運光點無縫灑落於角色身上。',
      videoUrl: '/assets/aistudio/____7c0bf38d.mp4',
    },
  ],
};

function getArtworksForCharacter(char: CharacterDefinition): GalleryArtworkItem[] {
  const specs = CHARACTER_GALLERY_ARTWORKS[char.id];
  if (specs && specs.length > 0) {
    return specs;
  }
  const imgs = ACTION_IMAGES[char.id];
  return [
    {
      key: 'portrait',
      title: '角色立繪',
      subtitle: `${char.name} · ${char.title}`,
      imageUrl: char.portraitUrl,
      focalPoint: '50% 15%',
    },
    ...Object.entries(imgs).map(([k, url]) => ({
      key: k,
      title: k,
      subtitle: '專屬戰鬥插畫',
      imageUrl: url,
      focalPoint: '50% 18%',
    })),
  ];
}

const COLOR_DOT_MAP: Record<string, { border: string; dot: string; label: string }> = {
  sky: { border: 'border-[#38BDF8]/50', dot: 'bg-[#38BDF8]', label: '天藍色' },
  teal: { border: 'border-[#2DD4BF]/50', dot: 'bg-[#2DD4BF]', label: '青綠色' },
  yellow: { border: 'border-[#FACC15]/50', dot: 'bg-[#FACC15]', label: '黃色' },
  purple: { border: 'border-[#C084FC]/50', dot: 'bg-[#C084FC]', label: '紫色' },
  red: { border: 'border-[#F87171]/50', dot: 'bg-[#F87171]', label: '紅色' },
};

const CATEGORY_TEXT_MAP: Record<string, string> = {
  attack: '劍技',
  defense: '守勢',
  buff: '蓄勢',
  ultimate: '奧義',
};

export const CharacterGalleryModal: React.FC<CharacterGalleryModalProps> = ({
  isOpen,
  onClose,
  initialCharId = 'akatsuki',
  initialDifficulty = 'normal',
}) => {
  const [selectedCharId, setSelectedCharId] = useState<CharacterId>(initialCharId);
  const [galleryDifficulty, setGalleryDifficulty] = useState<GameDifficulty>(initialDifficulty);
  const [activeTab, setActiveTab] = useState<GalleryTab>('intro');
  const [zoomArtwork, setZoomArtwork] = useState<GalleryArtworkItem | null>(null);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setSelectedCharId(initialCharId);
      setGalleryDifficulty(initialDifficulty);
      setZoomArtwork(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialCharId, initialDifficulty]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (zoomArtwork) {
          setZoomArtwork(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, zoomArtwork, onClose]);

  const char = useMemo(
    () => getEffectiveCharacterDefinition(selectedCharId, galleryDifficulty),
    [selectedCharId, galleryDifficulty]
  );
  const isCharAvailableInGalleryDifficulty = isCharacterSelectableInDifficulty(
    char.id,
    galleryDifficulty
  );
  const effectiveEdgeDeck = useMemo(
    () => getEffectiveAkatsukiEdgeDeck(galleryDifficulty),
    [galleryDifficulty]
  );
  const effectiveHellDeck = useMemo(
    () => getEffectiveEndaratHellDeck(galleryDifficulty),
    [galleryDifficulty]
  );
  const effectiveAnastasiaDeck = useMemo(
    () => getEffectiveAnastasiaChaosDeck(galleryDifficulty),
    [galleryDifficulty]
  );
  const artworks = useMemo(() => getArtworksForCharacter(char), [char]);
  const animations = CHARACTER_ANIMATIONS[char.id] ?? [];
  const deckTotal = char.deckSpec.reduce((s, c) => s + c.count, 0);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 phone-landscape:p-1.5 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="劍士畫廊與檔案館"
        className="w-full max-w-6xl h-[88vh] phone-landscape:h-[94dvh] phone-landscape:max-w-[96vw] flex flex-col rounded-xl bg-[#111620] border border-white/15 shadow-[0_24px_70px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 phone-landscape:px-3.5 phone-landscape:py-2 phone-landscape:gap-2 border-b border-white/10 bg-[#0D1118]/90 shrink-0">
          <div className="flex items-center gap-3 phone-landscape:gap-2 min-w-0">
            <ImageIcon className="w-5 h-5 phone-landscape:w-4 phone-landscape:h-4 text-[#F5C563] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl phone-landscape:text-base font-bold text-[#F4F1EA] truncate">
                劍士畫廊 · 美術、動畫與牌組總覽
              </h2>
              <p className="text-[11px] text-[#94A3B8] truncate phone-landscape:hidden">
                收錄全 {CHARACTER_LIST.length} 名參戰角色之立繪插畫、專屬解放動畫、生平能力與{galleryDifficulty === 'simple' ? '簡單模式' : '一般模式'}牌庫
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="畫廊難度模式切換"
              className="inline-flex items-center rounded-lg bg-[#080B10] border border-white/15 p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setGalleryDifficulty('normal')}
                className={`px-3 py-1 rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  galleryDifficulty === 'normal'
                    ? 'bg-[#D4A853] text-[#090D16]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                一般模式
              </button>
              <button
                type="button"
                onClick={() => setGalleryDifficulty('simple')}
                className={`px-3 py-1 rounded-md font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  galleryDifficulty === 'simple'
                    ? 'bg-[#38BDF8] text-[#090D16]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                簡單模式
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              aria-label="關閉畫廊"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body Layout */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row phone-landscape:flex-row overflow-hidden">
          {/* Left Character Roster List */}
          <aside className="md:w-60 phone-landscape:w-44 shrink-0 border-b md:border-b-0 md:border-r phone-landscape:border-b-0 phone-landscape:border-r border-white/10 bg-[#0B0E15]/85 p-2.5 phone-landscape:p-1.5 flex md:flex-col phone-landscape:flex-col gap-1.5 phone-landscape:gap-1 overflow-x-auto md:overflow-y-auto phone-landscape:overflow-y-auto phone-landscape:overflow-x-hidden arena-scroll">
            {CHARACTER_LIST.map((c) => {
              const selected = c.id === selectedCharId;
              const animCount = CHARACTER_ANIMATIONS[c.id]?.length ?? 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedCharId(c.id);
                    setZoomArtwork(null);
                  }}
                  className={`flex items-center gap-2.5 phone-landscape:gap-2 rounded-lg p-2 phone-landscape:p-1.5 border text-left transition-colors cursor-pointer shrink-0 md:shrink phone-landscape:shrink ${
                    selected
                      ? 'bg-[#1B2333] border-[#D4A853] text-[#F4F1EA] shadow-md'
                      : 'bg-[#121722]/75 border-white/10 text-[#CBD5E1] hover:border-white/25 hover:bg-[#161D2B]'
                  }`}
                >
                  <img
                    src={c.portraitUrl}
                    alt={c.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-11 phone-landscape:w-8 phone-landscape:h-9 rounded object-cover object-top border border-white/15 bg-[#080B10] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display font-bold text-sm phone-landscape:text-xs truncate">{c.name}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        {!isCharacterSelectableInDifficulty(c.id, galleryDifficulty) && (
                          <span className="text-[10px] font-bold px-1 py-0.5 rounded bg-[#7F1D1D]/70 text-[#FECACA]">
                            禁用
                          </span>
                        )}
                        {animCount > 0 && (
                          <Film
                            className="w-3.5 h-3.5 text-[#BAE6FD] shrink-0"
                            aria-label="收錄專屬動畫"
                          />
                        )}
                      </div>
                    </div>
                    <div className="text-[11px] phone-landscape:text-[10px] text-[#94A3B8] truncate">{c.title}</div>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Right Character Showcase Pane */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#101520]/65">
            {/* Sub-header & Section Tabs */}
            <div className="px-4 sm:px-6 pt-4 pb-3 phone-landscape:px-3.5 phone-landscape:py-2 border-b border-white/10 flex flex-col sm:flex-row phone-landscape:flex-row sm:items-center phone-landscape:items-center justify-between gap-3 phone-landscape:gap-2 bg-[#0E131D]/60 shrink-0">
              <div className="min-w-0">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h3 className="font-display text-2xl phone-landscape:text-lg font-black text-[#F4F1EA] tracking-tight">
                    {char.name}
                  </h3>
                  <span className="text-sm phone-landscape:text-xs font-medium text-[#D4A853]">{char.title}</span>
                  {char.roleTag && (
                    <span className="text-xs text-[#94A3B8] phone-landscape:hidden">· {char.roleTag}</span>
                  )}
                </div>
                <p className="text-xs text-[#94A3B8] mt-0.5 truncate phone-landscape:hidden">{char.epithet}</p>
              </div>

              <div
                role="tablist"
                aria-label="角色畫廊分類"
                className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#0A0D14] border border-white/10 p-1 shrink-0"
              >
                {[
                  { id: 'intro' as GalleryTab, label: '角色介紹', Icon: User },
                  {
                    id: 'artworks' as GalleryTab,
                    label: `美術圖 (${artworks.length})`,
                    Icon: ImageIcon,
                  },
                  {
                    id: 'animations' as GalleryTab,
                    label: `動畫 (${animations.length})`,
                    Icon: Film,
                  },
                  {
                    id: 'deck' as GalleryTab,
                    label: `牌組 (${char.deckSpec.length})`,
                    Icon: Layers,
                  },
                ].map(({ id, label, Icon }) => {
                  const isActive = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 phone-landscape:px-2 phone-landscape:py-1 rounded-md text-xs phone-landscape:text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[#1E2738] text-[#F5C563] border border-[#D4A853]/45'
                          : 'text-[#94A3B8] hover:text-white border border-transparent'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 phone-landscape:w-3 phone-landscape:h-3" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Scrollable Content */}
            <div className="flex-1 min-h-0 overflow-y-auto arena-scroll p-4 sm:p-6 phone-landscape:p-3">
              {!isCharAvailableInGalleryDifficulty && (
                <div className="mb-4 phone-landscape:mb-2.5 rounded-xl border border-[#EF4444]/45 bg-[#7F1D1D]/30 px-4 py-2.5 phone-landscape:px-3 phone-landscape:py-1.5 text-xs font-semibold text-[#FECACA]">
                  ※ 目前正檢視「簡單模式」介紹：此角色於簡單模式中無法作為出戰角色選擇（切換上方至「一般模式」即可正常使用）。
                </div>
              )}
              {activeTab === 'intro' && (
                <div className="space-y-6 phone-landscape:space-y-3">
                  <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] phone-landscape:grid-cols-[150px_1fr] gap-6 phone-landscape:gap-3.5 items-start">
                    {/* Hero Portrait Card */}
                    <button
                      type="button"
                      onClick={() => setZoomArtwork(artworks[0])}
                      className="group relative w-full max-w-[260px] phone-landscape:max-w-[150px] mx-auto aspect-[3/4] rounded-xl overflow-hidden border border-white/15 bg-[#080B10] shadow-xl cursor-zoom-in text-left"
                    >
                      <img
                        src={char.portraitUrl}
                        alt={char.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex items-center justify-between">
                        <div>
                          <div className="font-display font-bold text-sm text-[#F4F1EA]">
                            {char.name}
                          </div>
                          <div className="text-[11px] text-[#CBD5E1]">{char.title}</div>
                        </div>
                        <ZoomIn className="w-4 h-4 text-[#F5C563] opacity-85" aria-hidden="true" />
                      </div>
                    </button>

                    {/* Lore, Stats & Passive */}
                    <div className="space-y-4 phone-landscape:space-y-2.5">
                      {/* Core Stats Row */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 phone-landscape:grid-cols-4 gap-2.5 phone-landscape:gap-1.5">
                        <div className="rounded-lg bg-[#0C1018] border border-white/10 p-3 phone-landscape:p-2">
                          <div className="text-[11px] text-[#94A3B8]">
                            {char.id === 'nitona'
                              ? '日光能量'
                              : char.id === 'vivian_anastasia'
                                ? '雙子生命 (秩序/渾沌)'
                                : '最大生命'}
                          </div>
                          <div className="font-mono-num tabular-nums text-xl phone-landscape:text-base font-black text-[#F4F1EA] mt-0.5">
                            {char.id === 'nitona'
                              ? `${char.maxHp}%`
                              : char.id === 'vivian_anastasia'
                                ? '450 + 450'
                                : char.maxHp}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#0C1018] border border-white/10 p-3 phone-landscape:p-2">
                          <div className="text-[11px] text-[#94A3B8] inline-flex items-center gap-1">
                            <Swords className="w-3 h-3 text-[#C83E37]" aria-hidden="true" />
                            <span>基礎攻擊</span>
                          </div>
                          <div className="font-mono-num tabular-nums text-xl phone-landscape:text-base font-black text-[#F4F1EA] mt-0.5">
                            {char.id === 'vivian_anastasia' ? '45 / 55' : char.baseAtk}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#0C1018] border border-white/10 p-3 phone-landscape:p-2">
                          <div className="text-[11px] text-[#94A3B8] inline-flex items-center gap-1">
                            <Zap className="w-3 h-3 text-[#F5C563]" aria-hidden="true" />
                            <span>基礎速度</span>
                          </div>
                          <div className="font-mono-num tabular-nums text-xl phone-landscape:text-base font-black text-[#F4F1EA] mt-0.5">
                            {char.baseSpeed < 0 ? '無法主動行動' : char.baseSpeed}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#0C1018] border border-white/10 p-3 phone-landscape:p-2">
                          <div className="text-[11px] text-[#94A3B8] inline-flex items-center gap-1">
                            <Shield className="w-3 h-3 text-[#60A5FA]" aria-hidden="true" />
                            <span>{char.id === 'lushadela' ? '最大手牌' : '基礎護甲 / 牌庫'}</span>
                          </div>
                          <div className="font-mono-num tabular-nums text-xl phone-landscape:text-base font-black text-[#F4F1EA] mt-0.5">
                            {char.id === 'lushadela'
                              ? '5 張'
                              : `${char.baseArmor} / ${deckTotal}張`}
                          </div>
                        </div>
                      </div>

                      {/* Passive Ability Card */}
                      <div className="rounded-xl bg-[#0C1018] border border-[#D4A853]/35 p-4 phone-landscape:p-2.5 space-y-2 phone-landscape:space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-display font-bold text-base text-[#F5C563]">
                            <Sparkles className="w-4 h-4" aria-hidden="true" />
                            <span>被動特性：{char.passiveName}</span>
                          </span>
                          <span className="font-mono-num text-[11px] text-[#94A3B8]">
                            牌庫 {deckTotal} 張
                            {char.id === 'lushadela' ? ' · 手牌上限 5 張' : ' · 手牌上限 4 張'}
                          </span>
                        </div>
                        <p className="text-sm leading-relaxed text-[#E2E8F0]">
                          {char.passiveDescription}
                        </p>
                      </div>

                      {/* Character Backstory Card */}
                      {char.backstory && (
                        <div className="rounded-xl bg-[#0C1018] border border-white/12 p-4 space-y-2">
                          <div className="text-xs font-bold text-[#D4A853]">角色背景故事</div>
                          <p className="text-xs sm:text-sm leading-relaxed text-[#CBD5E1]">
                            {char.backstory}
                          </p>
                        </div>
                      )}

                      {/* Tactical Highlights & Stances */}
                      <div className="rounded-xl bg-[#0C1018] border border-white/10 p-4 space-y-2">
                        <div className="text-xs font-bold text-[#CBD5E1]">戰鬥定位與核心機制</div>
                        <p className="text-xs leading-relaxed text-[#94A3B8]">
                          {char.keyMechanic}
                        </p>
                        {char.id === 'endarat' && (
                          <p className="text-xs text-[#FDA4AF] pt-1">
                            ※ 「地獄」形態基礎面板為：700 生命 / 120 攻擊 / 16 速度，切換為高傷覺醒牌組。
                          </p>
                        )}
                        {char.id === 'vivian_anastasia' && (
                          <p className="text-xs text-[#E2E8F0] pt-1">
                            ※ 初始由 Vivian（純白秩序血條 · 450命 / 45攻 / 33速）站前，可隨時切換至 Anastasia（混濁灰渾沌血條 · 450命 / 55攻 / 33速）於顛倒反世界出牌。
                          </p>
                        )}
                      </div>

                      {char.id === 'daioshuke' && (
                        <div className="rounded-xl bg-[#0C1018] border border-[#38BDF8]/40 p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-bold text-[#7DD3FC]">
                              電容空位符號效果圖鑑（3 格由左往右觸發）
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num text-[#CBD5E1]">
                              <span className="px-1.5 py-0.5 rounded bg-[#0284C7]/35 border border-[#7DD3FC]/40 text-[#E0F2FE]">
                                ＃ 充能
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#0284C7]/35 border border-[#7DD3FC]/40 text-[#E0F2FE]">
                                ＊ 劍擊
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#0284C7]/35 border border-[#7DD3FC]/40 text-[#E0F2FE]">
                                ＆ 核心
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#0EA5E9]/45 border border-[#FDE047]/55 text-[#FEF08A]">
                                ！ 萬能（任意符號）
                              </span>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {DAI_CAPACITOR_COMBOS.map((combo) => (
                              <div
                                key={combo.code}
                                className="rounded-lg bg-[#090D15] border border-[#38BDF8]/25 px-3 py-2 flex items-center justify-between gap-2"
                              >
                                <span className="font-mono-num text-sm font-black tracking-widest text-[#7DD3FC] shrink-0">
                                  {combo.displayCode}
                                </span>
                                <span className="text-xs text-[#E2E8F0] text-right">
                                  {combo.effect}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Quick Jump Shortcuts */}
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveTab('artworks')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161D2B] hover:bg-[#1E2738] border border-white/15 text-xs font-medium text-[#F4F1EA] transition-colors cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-[#F5C563]" aria-hidden="true" />
                          <span>瀏覽 {artworks.length} 張美術圖</span>
                        </button>
                        {animations.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('animations')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161D2B] hover:bg-[#1E2738] border border-[#BAE6FD]/35 text-xs font-medium text-[#E0F2FE] transition-colors cursor-pointer"
                          >
                            <Film className="w-3.5 h-3.5 text-[#BAE6FD]" aria-hidden="true" />
                            <span>觀賞 {animations.length} 部奧義動畫</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveTab('deck')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161D2B] hover:bg-[#1E2738] border border-white/15 text-xs font-medium text-[#F4F1EA] transition-colors cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5 text-[#D4A853]" aria-hidden="true" />
                          <span>查看完整牌組 ({deckTotal} 張)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'artworks' && (
                <div className="space-y-4 phone-landscape:space-y-2.5">
                  <div className="text-xs text-[#94A3B8]">
                    點擊任一角色美術圖可放大全幅細覽（共 {artworks.length} 幅）
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 phone-landscape:grid-cols-3 gap-4 phone-landscape:gap-2.5">
                    {artworks.map((art) => (
                      <button
                        key={art.key}
                        type="button"
                        onClick={() => setZoomArtwork(art)}
                        className="group rounded-xl bg-[#0C1018] border border-white/12 hover:border-[#D4A853]/70 overflow-hidden text-left transition-all cursor-zoom-in flex flex-col"
                      >
                        <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#080B10]">
                          <img
                            src={art.imageUrl}
                            alt={`${char.name} - ${art.title}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            style={{
                              objectPosition: art.focalPoint ?? '50% 18%',
                              transform: art.zoomScale ? `scale(${art.zoomScale})` : undefined,
                            }}
                          />
                          {art.accentGlow && (
                            <div
                              className="pointer-events-none absolute inset-0 opacity-35 mix-blend-screen"
                              style={{
                                background: `radial-gradient(circle at 50% 35%, ${art.accentGlow}55, transparent 72%)`,
                              }}
                            />
                          )}
                          <div className="absolute top-2.5 right-2.5 p-1.5 rounded-md bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                            <ZoomIn className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </div>
                        <div className="p-3 border-t border-white/10">
                          <div className="font-display font-bold text-sm text-[#F4F1EA]">
                            {art.title}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] mt-0.5">{art.subtitle}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'animations' && (
                <div className="space-y-4">
                  {animations.length === 0 ? (
                    <div className="rounded-xl bg-[#0C1018] border border-white/10 p-8 text-center space-y-2.5">
                      <Film className="w-8 h-8 text-[#64748B] mx-auto" aria-hidden="true" />
                      <div className="font-display text-base font-bold text-[#F4F1EA]">
                        {char.name} 暫無全屏解放動畫影片
                      </div>
                      <p className="text-xs text-[#94A3B8] max-w-md mx-auto leading-relaxed">
                        此角色出牌時會於場上呈現專屬戰鬥軌跡與招式立繪特寫，歡迎切換至「美術圖」分頁細覽各招式插畫。
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 phone-landscape:grid-cols-2 gap-5 phone-landscape:gap-3">
                      {animations.map((anim) => (
                        <div
                          key={anim.id}
                          className="rounded-xl bg-[#0C1018] border border-white/15 overflow-hidden flex flex-col shadow-lg"
                        >
                          <div className="bg-black aspect-video w-full">
                            <video
                              key={anim.videoUrl}
                              src={anim.videoUrl}
                              controls
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-contain bg-black"
                            />
                          </div>
                          <div className="p-4 space-y-1.5 border-t border-white/10">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-display font-bold text-base text-[#F4F1EA]">
                                {anim.title}
                              </h4>
                              <span className="text-[11px] font-medium text-[#F5C563] whitespace-nowrap">
                                {anim.triggerCard}
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#CBD5E1]">
                              {anim.description}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'deck' && (
                <div className="space-y-5">
                  <div>
                    {(char.id === 'akatsuki' ||
                      char.id === 'endarat' ||
                      char.id === 'vivian_anastasia') && (
                      <h4 className="font-display font-bold text-sm text-[#F5C563] mb-3">
                        {char.id === 'akatsuki'
                          ? '初始牌組 · 「心合」流派'
                          : char.id === 'endarat'
                            ? '初始牌組 · 「騎士」形態'
                            : '初始牌組 · 「Vivian（秩序）」形態（450 命 / 45 攻 / 33 速）'}
                      </h4>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-3 phone-landscape:gap-2">
                      {char.deckSpec.map((card) => {
                        const colorMeta = card.colorTheme ? COLOR_DOT_MAP[card.colorTheme] : null;
                        return (
                          <div
                            key={card.id}
                            className={`rounded-lg bg-[#0C1018] border p-3.5 flex flex-col gap-1.5 ${
                              colorMeta ? colorMeta.border : 'border-white/10'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="inline-flex items-center gap-2 min-w-0">
                                {card.capacitorSymbol && (
                                  <span className="inline-flex items-center justify-center w-4 h-4 rounded text-[11px] font-black font-mono-num bg-[#0284C7] text-white border border-[#7DD3FC] shrink-0">
                                    {card.capacitorSymbol}
                                  </span>
                                )}
                                {colorMeta && (
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${colorMeta.dot}`}
                                    title={colorMeta.label}
                                  />
                                )}
                                <span className="font-display font-bold text-base text-[#F4F1EA] truncate">
                                  {card.name}
                                </span>
                                <span className="text-[11px] text-[#94A3B8] whitespace-nowrap">
                                  {CATEGORY_TEXT_MAP[card.category] ?? card.category}
                                </span>
                              </div>
                              <span className="font-mono-num tabular-nums text-xs font-bold text-[#F5C563] whitespace-nowrap shrink-0">
                                × {card.count} 張
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#CBD5E1]">
                              {card.description}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {char.id === 'akatsuki' && (
                    <div className="pt-4 border-t border-white/10">
                      <h4 className="font-display font-bold text-sm text-[#FCA5A5] mb-3">
                        解放牌組 · 「鋒刃」流派（使用「鋒刃解放」後切換）
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-3 phone-landscape:gap-2">
                        {effectiveEdgeDeck.map((card) => (
                          <div
                            key={card.id}
                            className="rounded-lg bg-[#0C1018] border border-[#C83E37]/35 p-3.5 flex flex-col gap-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-base text-[#F4F1EA]">
                                {card.name}
                              </span>
                              <span className="font-mono-num tabular-nums text-xs font-bold text-[#F5C563] whitespace-nowrap">
                                × {card.count} 張
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#CBD5E1]">
                              {card.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {char.id === 'endarat' && (
                    <div className="pt-4 border-t border-white/10">
                      <h4 className="font-display font-bold text-sm text-[#FB7185] mb-3">
                        覺醒牌組 · 「地獄」形態（700 命 / 120 攻 / 16 速）
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-3 phone-landscape:gap-2">
                        {effectiveHellDeck.map((card) => (
                          <div
                            key={card.id}
                            className="rounded-lg bg-[#0C1018] border border-[#E11D48]/35 p-3.5 flex flex-col gap-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-base text-[#F4F1EA]">
                                {card.name}
                              </span>
                              <span className="font-mono-num tabular-nums text-xs font-bold text-[#F5C563] whitespace-nowrap">
                                × {card.count} 張
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#CBD5E1]">
                              {card.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {char.id === 'vivian_anastasia' && (
                    <div className="pt-4 border-t border-white/10">
                      <h4 className="font-display font-bold text-sm text-[#CBD5E1] mb-3">
                        渾沌牌組 · 「Anastasia（渾沌）」形態（450 命 / 55 攻 / 33 速 · 僅於反世界選目標出牌）
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-3 phone-landscape:gap-2">
                        {effectiveAnastasiaDeck.map((card) => (
                          <div
                            key={card.id}
                            className="rounded-lg bg-[#0C1018] border border-zinc-400/35 p-3.5 flex flex-col gap-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-base text-[#F4F1EA]">
                                {card.name}
                              </span>
                              <span className="font-mono-num tabular-nums text-xs font-bold text-[#F5C563] whitespace-nowrap">
                                × {card.count} 張
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#CBD5E1]">
                              {card.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {char.id === 'celesa' && (
                    <div className="pt-4 border-t border-white/10 space-y-4">
                      <h4 className="font-display font-bold text-sm text-[#F59E0B]">
                        軍團召喚物與專屬牌組（場上最多 3 隻 · 手牌上限 4 張 · 召喚後於下回合啟動）
                      </h4>
                      <div className="space-y-3.5">
                        {Object.values(CELESA_SUMMON_META).map((summon) => (
                          <div
                            key={summon.kind}
                            className="rounded-xl bg-[#0C1018] border border-[#F59E0B]/30 p-3.5 space-y-3"
                          >
                            <div className="flex items-center gap-3">
                              <img
                                src={summon.portraitUrl}
                                alt={summon.name}
                                referrerPolicy="no-referrer"
                                className="w-12 h-12 rounded-lg object-cover border border-white/15 bg-[#080B10] shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <span className="font-display font-bold text-base text-[#F4F1EA]">
                                    {summon.name}
                                  </span>
                                  <span className="font-mono-num text-[11px] text-[#F5C563]">
                                    {summon.durationLabel}
                                  </span>
                                </div>
                                <div className="font-mono-num text-[11px] text-[#94A3B8] mt-0.5">
                                  繼承：{summon.hpRatioLabel} · {summon.atkRatioLabel} · {summon.speedRatioLabel}
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {summon.deck.map((sc) => (
                                <div
                                  key={sc.id}
                                  className="rounded-lg bg-[#111622] border border-white/10 p-3 flex flex-col gap-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-display font-bold text-sm text-[#F4F1EA]">
                                      {sc.name}
                                    </span>
                                    <span className="font-mono-num text-xs font-bold text-[#F5C563] whitespace-nowrap">
                                      × {sc.count} 張
                                    </span>
                                  </div>
                                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                                    {sc.description}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {char.id === 'daioshuke' && (
                    <div className="pt-4 border-t border-white/10 space-y-3">
                      <h4 className="font-display font-bold text-sm text-[#38BDF8]">
                        機械授軀 · 電容空位符號效果表（由左往右填滿 3 格觸發；「！」可視為任意符號）
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {DAI_CAPACITOR_COMBOS.map((combo) => (
                          <div
                            key={combo.code}
                            className="rounded-lg bg-[#0C1018] border border-[#38BDF8]/30 px-3.5 py-2.5 flex items-center justify-between gap-2"
                          >
                            <span className="font-mono-num text-sm font-black tracking-widest text-[#7DD3FC]">
                              {combo.displayCode}
                            </span>
                            <span className="text-xs text-[#E2E8F0] text-right">{combo.effect}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox Zoom Overlay for Artwork Inspection */}
      {zoomArtwork && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 phone-landscape:p-2 backdrop-blur-md"
          onClick={(e) => {
            e.stopPropagation();
            setZoomArtwork(null);
          }}
        >
          <div
            className="relative max-w-3xl max-h-[90vh] phone-landscape:max-h-[94dvh] flex flex-col items-center gap-3 phone-landscape:gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomArtwork(null)}
              aria-label="關閉大圖檢視"
              className="absolute -top-2 -right-2 z-10 p-2 rounded-full bg-black/80 hover:bg-black text-white border border-white/25 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={zoomArtwork.imageUrl}
              alt={`${char.name} - ${zoomArtwork.title}`}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] phone-landscape:max-h-[76dvh] w-auto rounded-xl border border-white/20 shadow-2xl object-contain"
            />
            <div className="text-center">
              <div className="font-display text-base phone-landscape:text-sm font-bold text-[#F4F1EA]">
                {char.name} · {zoomArtwork.title}
              </div>
              <div className="text-xs text-[#94A3B8]">{zoomArtwork.subtitle}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
