import { CharacterId, FighterStance } from '../types/game';

export type ActionMotionStyle =
  | 'slashLunge'
  | 'overheadSlam'
  | 'quickDraw'
  | 'guardHold'
  | 'mysticRise'
  | 'phantomBlink'
  | 'waveSweep'
  | 'cursePulse'
  | 'breezeBloom';

export interface ActionPortraitConfig {
  imageUrl: string;
  poseLabel: string;
  focalPoint: string;
  motionStyle: ActionMotionStyle;
  accentGlow: string;
  /** Optional subtle visual framing zoom to further distinguish cards sharing an archetype */
  zoomScale?: number;
}

export const ACTION_IMAGES = {
  akatsuki: {
    base: '/src/assets/images/akatsuki_anime_portrait_1795694876373.jpg',
    slash: '/src/assets/images/akatsuki_anime_slash_1795694883649.jpg',
    guard: '/src/assets/images/akatsuki_anime_guard_1795694882212.jpg',
  },
  sotetsu: {
    base: '/src/assets/images/sotetsu_li_style_portrait_1796783477867.jpg',
    cleave: '/src/assets/images/sotetsu_blade_cleave_1796229437802.jpg',
    ironwall: '/src/assets/images/sotetsu_anime_ironwall_1796048941287.jpg',
  },
  kagetsuki: {
    base: '/src/assets/images/kagetsuki_li_style_portrait_1796658207618.jpg',
    ambush: '/src/assets/images/kagetsuki_li_style_ambush_1796658205803.jpg',
    mist: '/src/assets/images/kagetsuki_li_style_mist_1796658209947.jpg',
  },
  idiyas: {
    base: '/src/assets/images/hailey_anime_portrait_1795798682097.jpg',
    lance: '/src/assets/images/hailey_anime_lance_1795798682934.jpg',
    prayer: '/src/assets/images/hailey_anime_prayer_1795798682422.jpg',
  },
  endarat: {
    knightBase: '/src/assets/images/endarat_li_style_knight_1796783471170.jpg',
    hellBase: '/src/assets/images/endarat_li_style_hell_1796783474057.jpg',
    charge: '/src/assets/images/endarat_li_style_knight_1796783471170.jpg',
    hell: '/src/assets/images/endarat_li_style_hell_1796783474057.jpg',
  },
  calaway: {
    base: '/src/assets/images/calaway_anim_portrait_1796721063862.jpg',
    fire: '/src/assets/images/calaway_anim_fire_1796721315580.jpg',
    aim: '/src/assets/images/calaway_anim_aim_1796721066442.jpg',
  },
  yuyuchen: {
    base: '/src/assets/images/yuyuchen_anime_portrait_1795769277897.jpg',
    strike: '/src/assets/images/yuyuchen_anime_strike_1795769259020.jpg',
    chrono: '/src/assets/images/yuyuchen_anime_chrono_1795769260552.jpg',
  },
  shulk: {
    base: '/src/assets/images/roencest_anime_portrait_1795875243722.jpg',
    slash: '/src/assets/images/roencest_anime_slash_1795875244962.jpg',
    art: '/src/assets/images/roencest_anime_art_1795875245817.jpg',
  },
  li: {
    base: '/src/assets/images/li_anime_portrait_1795614276710.jpg',
    tidal: '/src/assets/images/li_anime_tidal_slash_1795614281476.jpg',
    sleeve: '/src/assets/images/li_anime_sleeve_dance_1795614279108.jpg',
  },
  karma: {
    base: '/src/assets/images/karma_li_style_v2_portrait_1796804834681.jpg',
    burst: '/src/assets/images/karma_li_style_v2_burst_1796804834947.jpg',
    ritual: '/src/assets/images/karma_li_style_v2_ritual_1796804835782.jpg',
  },
  manas: {
    base: '/src/assets/images/manas_li_style_portrait_1796658213884.jpg',
    heal: '/src/assets/images/manas_li_style_heal_1796658207524.jpg',
    breeze: '/src/assets/images/manas_li_style_breeze_1796658211599.jpg',
  },
  lushadela: {
    base: '/src/assets/images/lushadela_li_style_v2_portrait_1796804361076.jpg',
    omen: '/src/assets/images/lushadela_li_style_v2_omen_1796804360297.jpg',
    prayer: '/src/assets/images/lushadela_li_style_v2_prayer_1796804360325.jpg',
  },
  ailan: {
    base: '/src/assets/images/ailan_anim_portrait_1795854924016.jpg',
    slash: '/src/assets/images/ailan_anim_slash_1795854924217.jpg',
    coffin: '/src/assets/images/ailan_anim_coffin_1795854926005.jpg',
  },
  celesa: {
    base: '/src/assets/images/celesa_anime_portrait_1795947375061.jpg',
    command: '/src/assets/images/celesa_anime_command_1795947375339.jpg',
    barrier: '/src/assets/images/celesa_anime_barrier_1795947377390.jpg',
    turret: '/src/assets/images/celesa_summon_turret.svg',
    tank: '/src/assets/images/celesa_summon_tank_1795875247686.jpg',
    ultimateWeapon: '/src/assets/images/celesa_summon_ultimate_1795875247690.jpg',
  },
  ine: {
    base: '/src/assets/images/ine_li_style_v2_portrait_1796804834179.jpg',
    thrust: '/src/assets/images/ine_li_style_v2_thrust_short_1796805070841.jpg',
    meteor: '/src/assets/images/ine_li_style_v2_meteor_1796804834307.jpg',
  },
  luoluowei: {
    base: '/src/assets/images/luoluowei_anime_portrait_1795950811178.jpg',
    grope: '/src/assets/images/luoluowei_anime_grope_1795950811573.jpg',
    mirror: '/src/assets/images/luoluowei_anime_mirror_1795950812182.jpg',
  },
  nitona: {
    base: '/src/assets/images/nitona_anime_match_portrait_1796199471827.jpg',
    tomb: '/src/assets/images/nitona_anime_match_tomb_1796199475311.jpg',
    sun: '/src/assets/images/nitona_sun_barefoot_1796229442068.jpg',
  },
  daioshuke: {
    base: '/src/assets/images/daioshuke_li_style_portrait_1796783520706.jpg',
    slash: '/src/assets/images/daioshuke_anime_slash_1796135020600.jpg',
    core: '/src/assets/images/daioshuke_anime_core_1796135021849.jpg',
  },
  vivian_anastasia: {
    base: '/src/assets/images/va_dual_anime_portrait_1796402301058.jpg',
    vivian: '/src/assets/images/vivian_anime_order_1796402299303.jpg',
    anastasia: '/src/assets/images/anastasia_anime_chaos_1796402303291.jpg',
  },
  author: {
    base: '/assets/aistudio/669123e3-702c-4e0b-b22f-c07bbcbb2a92_54e79d30.jpg',
    smile: '/assets/aistudio/8a026170-2017-4f2e-adc6-2df05a86acb3_94b96668.jpg',
    laugh: '/assets/aistudio/c0ecb9e4-a6d6-4855-9de0-09c91b9ed455_cc84931a.jpg',
  },
} as const;

const CARD_ACTION_PORTRAIT_MAP: Record<string, ActionPortraitConfig> = {
  // ===== 曉 (Akatsuki) =====
  aki_battou: {
    imageUrl: ACTION_IMAGES.akatsuki.slash,
    poseLabel: '拔刀一閃',
    focalPoint: '50% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#EF4444',
    zoomScale: 1.08,
  },
  aki_three_step: {
    imageUrl: ACTION_IMAGES.akatsuki.slash,
    poseLabel: '踏步連斬',
    focalPoint: '45% 28%',
    motionStyle: 'slashLunge',
    accentGlow: '#F87171',
    zoomScale: 1.03,
  },
  aki_full_moon: {
    imageUrl: ACTION_IMAGES.akatsuki.slash,
    poseLabel: '圓月弧斬',
    focalPoint: '50% 20%',
    motionStyle: 'waveSweep',
    accentGlow: '#DC2626',
    zoomScale: 1.06,
  },
  aki_chasing_flash: {
    imageUrl: ACTION_IMAGES.akatsuki.slash,
    poseLabel: '疾影追刃',
    focalPoint: '50% 18%',
    motionStyle: 'phantomBlink',
    accentGlow: '#F59E0B',
    zoomScale: 1.12,
  },
  aki_iai_flash: {
    imageUrl: ACTION_IMAGES.akatsuki.guard,
    poseLabel: '居合架勢',
    focalPoint: '50% 20%',
    motionStyle: 'guardHold',
    accentGlow: '#60A5FA',
  },
  aki_weigo: {
    imageUrl: ACTION_IMAGES.akatsuki.base,
    poseLabel: '威合凝氣',
    focalPoint: '50% 18%',
    motionStyle: 'mysticRise',
    accentGlow: '#F5C563',
    zoomScale: 1.09,
  },
  aki_sakura: {
    imageUrl: ACTION_IMAGES.akatsuki.guard,
    poseLabel: '櫻刃淨心',
    focalPoint: '50% 24%',
    motionStyle: 'breezeBloom',
    accentGlow: '#F472B6',
  },
  aki_tenko: {
    imageUrl: ACTION_IMAGES.akatsuki.guard,
    poseLabel: '天合蓄勢',
    focalPoint: '50% 18%',
    motionStyle: 'mysticRise',
    accentGlow: '#F5C563',
    zoomScale: 1.08,
  },
  aki_edge_release: {
    imageUrl: ACTION_IMAGES.akatsuki.slash,
    poseLabel: '鋒刃解放',
    focalPoint: '50% 22%',
    motionStyle: 'overheadSlam',
    accentGlow: '#EF4444',
    zoomScale: 1.12,
  },
  aki_shiniten: {
    imageUrl: ACTION_IMAGES.akatsuki.base,
    poseLabel: '心合歸元',
    focalPoint: '50% 20%',
    motionStyle: 'guardHold',
    accentGlow: '#7DD3FC',
  },
  aki_blade_infinity: {
    imageUrl: ACTION_IMAGES.akatsuki.slash,
    poseLabel: '奧義·無涯',
    focalPoint: '50% 20%',
    motionStyle: 'overheadSlam',
    accentGlow: '#C084FC',
    zoomScale: 1.14,
  },

  // ===== 蒼鐵 (Sotetsu) =====
  sot_cleave: {
    imageUrl: ACTION_IMAGES.sotetsu.cleave,
    poseLabel: '重劍劈裂',
    focalPoint: '50% 20%',
    motionStyle: 'overheadSlam',
    accentGlow: '#3B82F6',
    zoomScale: 1.06,
  },
  sot_crush: {
    imageUrl: ACTION_IMAGES.sotetsu.cleave,
    poseLabel: '重鎚震壓',
    focalPoint: '50% 26%',
    motionStyle: 'overheadSlam',
    accentGlow: '#60A5FA',
    zoomScale: 1.02,
  },
  sot_charge: {
    imageUrl: ACTION_IMAGES.sotetsu.cleave,
    poseLabel: '破陣強襲',
    focalPoint: '48% 18%',
    motionStyle: 'slashLunge',
    accentGlow: '#38BDF8',
    zoomScale: 1.1,
  },
  sot_mountain: {
    imageUrl: ACTION_IMAGES.sotetsu.cleave,
    poseLabel: '奧義·壓頂',
    focalPoint: '50% 18%',
    motionStyle: 'overheadSlam',
    accentGlow: '#F5C563',
    zoomScale: 1.14,
  },
  sot_ironwall: {
    imageUrl: ACTION_IMAGES.sotetsu.ironwall,
    poseLabel: '鐵壁不動',
    focalPoint: '50% 22%',
    motionStyle: 'guardHold',
    accentGlow: '#60A5FA',
  },
  sot_warspirit: {
    imageUrl: ACTION_IMAGES.sotetsu.ironwall,
    poseLabel: '戰意沸騰',
    focalPoint: '50% 16%',
    motionStyle: 'mysticRise',
    accentGlow: '#F5C563',
    zoomScale: 1.08,
  },

  // ===== 影月 (Kagetsuki) =====
  kag_twin_slash: {
    imageUrl: ACTION_IMAGES.kagetsuki.ambush,
    poseLabel: '雙刃疾影',
    focalPoint: '50% 28%',
    motionStyle: 'slashLunge',
    accentGlow: '#34D399',
  },
  kag_kunai: {
    imageUrl: ACTION_IMAGES.kagetsuki.ambush,
    poseLabel: '毒苦無擲',
    focalPoint: '50% 28%',
    motionStyle: 'quickDraw',
    accentGlow: '#A3E635',
    zoomScale: 1.08,
  },
  kag_ambush: {
    imageUrl: ACTION_IMAGES.kagetsuki.ambush,
    poseLabel: '暗隙突襲',
    focalPoint: '50% 26%',
    motionStyle: 'phantomBlink',
    accentGlow: '#C084FC',
    zoomScale: 1.1,
  },
  kag_shunpo: {
    imageUrl: ACTION_IMAGES.kagetsuki.ambush,
    poseLabel: '奧義·地獄門',
    focalPoint: '50% 28%',
    motionStyle: 'phantomBlink',
    accentGlow: '#F43F5E',
    zoomScale: 1.14,
  },
  kag_mist: {
    imageUrl: ACTION_IMAGES.kagetsuki.mist,
    poseLabel: '霧隱結印',
    focalPoint: '50% 18%',
    motionStyle: 'phantomBlink',
    accentGlow: '#34D399',
  },
  kag_shadowstep: {
    imageUrl: ACTION_IMAGES.kagetsuki.mist,
    poseLabel: '影步分身',
    focalPoint: '50% 18%',
    motionStyle: 'mysticRise',
    accentGlow: '#A855F7',
    zoomScale: 1.08,
  },

  // ===== 海莉 (Idiyas) =====
  idy_lance: {
    imageUrl: ACTION_IMAGES.idiyas.lance,
    poseLabel: '聖槍突貫',
    focalPoint: '50% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#FACC15',
    zoomScale: 1.06,
  },
  idy_shield_bash: {
    imageUrl: ACTION_IMAGES.idiyas.lance,
    poseLabel: '剛盾衝擊',
    focalPoint: '54% 26%',
    motionStyle: 'overheadSlam',
    accentGlow: '#F5C563',
    zoomScale: 1.04,
  },
  idy_white_shadow: {
    imageUrl: ACTION_IMAGES.idiyas.lance,
    poseLabel: '白影流光解放',
    focalPoint: '50% 20%',
    motionStyle: 'mysticRise',
    accentGlow: '#FEF08A',
    zoomScale: 1.12,
  },
  idy_prayer: {
    imageUrl: ACTION_IMAGES.idiyas.prayer,
    poseLabel: '聖光祈願',
    focalPoint: '50% 20%',
    motionStyle: 'breezeBloom',
    accentGlow: '#FDE047',
  },
  idy_supplication: {
    imageUrl: ACTION_IMAGES.idiyas.prayer,
    poseLabel: '淨化禱告',
    focalPoint: '50% 18%',
    motionStyle: 'mysticRise',
    accentGlow: '#FEF08A',
    zoomScale: 1.08,
  },
  idy_miracle: {
    imageUrl: ACTION_IMAGES.idiyas.prayer,
    poseLabel: '奇蹟降臨',
    focalPoint: '50% 16%',
    motionStyle: 'mysticRise',
    accentGlow: '#FACC15',
    zoomScale: 1.12,
  },

  // ===== 恩達拉特 (Endarat) =====
  end_dark_charge: {
    imageUrl: ACTION_IMAGES.endarat.charge,
    poseLabel: '暗騎突擊',
    focalPoint: '50% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#E11D48',
    zoomScale: 1.06,
  },
  end_night_slash: {
    imageUrl: ACTION_IMAGES.endarat.charge,
    poseLabel: '夜幕暗斬',
    focalPoint: '48% 26%',
    motionStyle: 'waveSweep',
    accentGlow: '#FB7185',
  },
  end_high_speed_assassinate: {
    imageUrl: ACTION_IMAGES.endarat.charge,
    poseLabel: '疾鋒刺殺',
    focalPoint: '50% 18%',
    motionStyle: 'phantomBlink',
    accentGlow: '#EF4444',
    zoomScale: 1.12,
  },
  end_march: {
    imageUrl: ACTION_IMAGES.endarat.knightBase,
    poseLabel: '鐵蹄行軍',
    focalPoint: '50% 20%',
    motionStyle: 'guardHold',
    accentGlow: '#F5C563',
  },
  end_maneuver: {
    imageUrl: ACTION_IMAGES.endarat.charge,
    poseLabel: '縱橫壓陣',
    focalPoint: '50% 22%',
    motionStyle: 'mysticRise',
    accentGlow: '#E11D48',
    zoomScale: 1.08,
  },
  end_fall: {
    imageUrl: ACTION_IMAGES.endarat.hell,
    poseLabel: '墮入地獄',
    focalPoint: '50% 20%',
    motionStyle: 'cursePulse',
    accentGlow: '#DC2626',
    zoomScale: 1.12,
  },
  end_hell_cleave: {
    imageUrl: ACTION_IMAGES.endarat.hell,
    poseLabel: '地獄重劈',
    focalPoint: '50% 22%',
    motionStyle: 'overheadSlam',
    accentGlow: '#EF4444',
    zoomScale: 1.08,
  },
  end_demon_grasp: {
    imageUrl: ACTION_IMAGES.endarat.hell,
    poseLabel: '鎖鏈魔握',
    focalPoint: '50% 28%',
    motionStyle: 'cursePulse',
    accentGlow: '#F43F5E',
  },
  end_claim_life: {
    imageUrl: ACTION_IMAGES.endarat.hellBase,
    poseLabel: '索命反噬',
    focalPoint: '50% 20%',
    motionStyle: 'guardHold',
    accentGlow: '#FB7185',
  },

  // ===== 卡拉維 (Calaway) =====
  cal_fire: {
    imageUrl: ACTION_IMAGES.calaway.fire,
    poseLabel: '雙槍齊發',
    focalPoint: '50% 22%',
    motionStyle: 'quickDraw',
    accentGlow: '#F59E0B',
    zoomScale: 1.08,
  },
  cal_aim: {
    imageUrl: ACTION_IMAGES.calaway.aim,
    poseLabel: '鷹眼鎖定',
    focalPoint: '50% 26%',
    motionStyle: 'guardHold',
    accentGlow: '#FBBF24',
  },
  cal_reload: {
    imageUrl: ACTION_IMAGES.calaway.aim,
    poseLabel: '疾速填彈',
    focalPoint: '50% 28%',
    motionStyle: 'quickDraw',
    accentGlow: '#D97706',
    zoomScale: 1.06,
  },
  cal_gallop: {
    imageUrl: ACTION_IMAGES.calaway.fire,
    poseLabel: '策馬脫困',
    focalPoint: '48% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#FDE047',
  },
  cal_life_and_death: {
    imageUrl: ACTION_IMAGES.calaway.base,
    poseLabel: '生死豪賭',
    focalPoint: '50% 20%',
    motionStyle: 'mysticRise',
    accentGlow: '#F59E0B',
  },
  cal_lucky_shot: {
    imageUrl: ACTION_IMAGES.calaway.aim,
    poseLabel: '傳奇好運',
    focalPoint: '50% 24%',
    motionStyle: 'mysticRise',
    accentGlow: '#FEF08A',
    zoomScale: 1.12,
  },

  // ===== 禹玉晨 (Yuyuchen) =====
  yuy_eternal_duel: {
    imageUrl: ACTION_IMAGES.yuyuchen.strike,
    poseLabel: '永恆薙擊',
    focalPoint: '50% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#22D3EE',
    zoomScale: 1.06,
  },
  yuy_abstract: {
    imageUrl: ACTION_IMAGES.yuyuchen.strike,
    poseLabel: '空間文譯',
    focalPoint: '46% 24%',
    motionStyle: 'waveSweep',
    accentGlow: '#67E8F9',
  },
  yuy_flash_strike: {
    imageUrl: ACTION_IMAGES.yuyuchen.strike,
    poseLabel: '五連閃殤',
    focalPoint: '52% 20%',
    motionStyle: 'phantomBlink',
    accentGlow: '#06B6D4',
    zoomScale: 1.12,
  },
  yuy_quadrant_seal: {
    imageUrl: ACTION_IMAGES.yuyuchen.chrono,
    poseLabel: '象限幽閉',
    focalPoint: '50% 22%',
    motionStyle: 'mysticRise',
    accentGlow: '#22D3EE',
  },
  yuy_long_term: {
    imageUrl: ACTION_IMAGES.yuyuchen.chrono,
    poseLabel: '時序鎖定',
    focalPoint: '50% 18%',
    motionStyle: 'guardHold',
    accentGlow: '#2DD4BF',
    zoomScale: 1.07,
  },
  yuy_transcend: {
    imageUrl: ACTION_IMAGES.yuyuchen.chrono,
    poseLabel: '絕行三界',
    focalPoint: '50% 24%',
    motionStyle: 'guardHold',
    accentGlow: '#F5C563',
  },
  yuy_infinite_realm: {
    imageUrl: ACTION_IMAGES.yuyuchen.chrono,
    poseLabel: '時空次元',
    focalPoint: '50% 20%',
    motionStyle: 'mysticRise',
    accentGlow: '#38BDF8',
    zoomScale: 1.12,
  },

  // ===== 羅恩賽斯特 (Roencest) =====
  shulk_monado_slash: {
    imageUrl: ACTION_IMAGES.shulk.slash,
    poseLabel: '杖劍·制裁',
    focalPoint: '50% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#38BDF8',
    zoomScale: 1.08,
  },
  shulk_speed: {
    imageUrl: ACTION_IMAGES.shulk.art,
    poseLabel: '秘式·突',
    focalPoint: '50% 22%',
    motionStyle: 'phantomBlink',
    accentGlow: '#38BDF8',
  },
  shulk_jump: {
    imageUrl: ACTION_IMAGES.shulk.art,
    poseLabel: '秘式·襲',
    focalPoint: '50% 18%',
    motionStyle: 'mysticRise',
    accentGlow: '#14B8A6',
    zoomScale: 1.06,
  },
  shulk_shield: {
    imageUrl: ACTION_IMAGES.shulk.art,
    poseLabel: '秘式·守',
    focalPoint: '50% 24%',
    motionStyle: 'guardHold',
    accentGlow: '#EAB308',
  },
  shulk_buster: {
    imageUrl: ACTION_IMAGES.shulk.slash,
    poseLabel: '秘式·殺',
    focalPoint: '50% 18%',
    motionStyle: 'overheadSlam',
    accentGlow: '#8B5CF6',
    zoomScale: 1.1,
  },
  shulk_smash: {
    imageUrl: ACTION_IMAGES.shulk.art,
    poseLabel: '秘式·鎮',
    focalPoint: '50% 20%',
    motionStyle: 'overheadSlam',
    accentGlow: '#EF4444',
    zoomScale: 1.1,
  },

  // ===== 璃 (Li) =====
  li_waterfall_slash: {
    imageUrl: ACTION_IMAGES.li.tidal,
    poseLabel: '瀑流銀斬',
    focalPoint: '50% 32%',
    motionStyle: 'waveSweep',
    accentGlow: '#38BDF8',
    zoomScale: 1.06,
  },
  li_spring_flash: {
    imageUrl: ACTION_IMAGES.li.tidal,
    poseLabel: '汨源水閃',
    focalPoint: '50% 30%',
    motionStyle: 'slashLunge',
    accentGlow: '#0EA5E9',
    zoomScale: 1.1,
  },
  li_azure_silver_blade: {
    imageUrl: ACTION_IMAGES.li.tidal,
    poseLabel: '奧義·斷銀刀',
    focalPoint: '50% 30%',
    motionStyle: 'waveSweep',
    accentGlow: '#7DD3FC',
    zoomScale: 1.14,
  },
  li_water_sleeve: {
    imageUrl: ACTION_IMAGES.li.sleeve,
    poseLabel: '水袖圓盾',
    focalPoint: '50% 22%',
    motionStyle: 'guardHold',
    accentGlow: '#38BDF8',
  },
  li_clear_spring: {
    imageUrl: ACTION_IMAGES.li.sleeve,
    poseLabel: '清泉凝望',
    focalPoint: '50% 20%',
    motionStyle: 'breezeBloom',
    accentGlow: '#7DD3FC',
    zoomScale: 1.07,
  },
  li_wave_stride: {
    imageUrl: ACTION_IMAGES.li.base,
    poseLabel: '踏浪遠行',
    focalPoint: '50% 20%',
    motionStyle: 'phantomBlink',
    accentGlow: '#34D399',
  },

  // ===== 業 (Karma) =====
  karma_blood_debt: {
    imageUrl: ACTION_IMAGES.karma.burst,
    poseLabel: '血債裂咒',
    focalPoint: '50% 34%',
    motionStyle: 'cursePulse',
    accentGlow: '#EF4444',
    zoomScale: 1.08,
  },
  karma_evil_god_descent: {
    imageUrl: ACTION_IMAGES.karma.burst,
    poseLabel: '惡神降臨',
    focalPoint: '50% 30%',
    motionStyle: 'cursePulse',
    accentGlow: '#DC2626',
    zoomScale: 1.15,
  },
  karma_eye_for_eye: {
    imageUrl: ACTION_IMAGES.karma.ritual,
    poseLabel: '反咒邪眼',
    focalPoint: '50% 34%',
    motionStyle: 'guardHold',
    accentGlow: '#C084FC',
  },
  karma_curse_ritual: {
    imageUrl: ACTION_IMAGES.karma.ritual,
    poseLabel: '血祭法陣',
    focalPoint: '50% 36%',
    motionStyle: 'mysticRise',
    accentGlow: '#E11D48',
    zoomScale: 1.06,
  },
  karma_ominous_bones: {
    imageUrl: ACTION_IMAGES.karma.ritual,
    poseLabel: '不祥遺骨',
    focalPoint: '50% 32%',
    motionStyle: 'guardHold',
    accentGlow: '#F87171',
    zoomScale: 1.1,
  },

  // ===== 瑪娜絲 (Manas) =====
  manas_forest_guide: {
    imageUrl: ACTION_IMAGES.manas.heal,
    poseLabel: '森杖引生',
    focalPoint: '50% 18%',
    motionStyle: 'breezeBloom',
    accentGlow: '#22C55E',
  },
  manas_along_stream: {
    imageUrl: ACTION_IMAGES.manas.heal,
    poseLabel: '溪流守護',
    focalPoint: '50% 18%',
    motionStyle: 'waveSweep',
    accentGlow: '#2DD4BF',
    zoomScale: 1.06,
  },
  manas_white_blossom: {
    imageUrl: ACTION_IMAGES.manas.base,
    poseLabel: '白花綻息',
    focalPoint: '50% 18%',
    motionStyle: 'breezeBloom',
    accentGlow: '#86EFAC',
  },
  manas_fallen_leaves: {
    imageUrl: ACTION_IMAGES.manas.breeze,
    poseLabel: '落葉歸根',
    focalPoint: '50% 22%',
    motionStyle: 'mysticRise',
    accentGlow: '#4ADE80',
  },
  manas_seed_of_hope: {
    imageUrl: ACTION_IMAGES.manas.breeze,
    poseLabel: '希望之種',
    focalPoint: '50% 22%',
    motionStyle: 'guardHold',
    accentGlow: '#BEF264',
    zoomScale: 1.08,
  },
  manas_forest_breeze: {
    imageUrl: ACTION_IMAGES.manas.breeze,
    poseLabel: '奧義·森意徐風',
    focalPoint: '50% 22%',
    motionStyle: 'breezeBloom',
    accentGlow: '#34D399',
    zoomScale: 1.14,
  },

  // ===== 露夏德菈 (Lushadela) =====
  lus_silver_omen: {
    imageUrl: ACTION_IMAGES.lushadela.omen,
    poseLabel: '銀輝預兆',
    focalPoint: '50% 20%',
    motionStyle: 'mysticRise',
    accentGlow: '#BAE6FD',
    zoomScale: 1.08,
  },
  lus_moon_offering: {
    imageUrl: ACTION_IMAGES.lushadela.prayer,
    poseLabel: '祭月奉神',
    focalPoint: '50% 20%',
    motionStyle: 'breezeBloom',
    accentGlow: '#E0F2FE',
    zoomScale: 1.04,
  },
  lus_gaze_fate: {
    imageUrl: ACTION_IMAGES.lushadela.omen,
    poseLabel: '望天示命',
    focalPoint: '50% 18%',
    motionStyle: 'guardHold',
    accentGlow: '#93C5FD',
  },
  lus_gentle_light: {
    imageUrl: ACTION_IMAGES.lushadela.base,
    poseLabel: '垂憐柔光',
    focalPoint: '50% 20%',
    motionStyle: 'breezeBloom',
    accentGlow: '#C7D2FE',
  },
  lus_moon_emerges: {
    imageUrl: ACTION_IMAGES.lushadela.omen,
    poseLabel: '夜雲出月',
    focalPoint: '50% 16%',
    motionStyle: 'mysticRise',
    accentGlow: '#E2E8F0',
    zoomScale: 1.12,
  },
  lus_moon_prayer: {
    imageUrl: ACTION_IMAGES.lushadela.prayer,
    poseLabel: '奧義·月神祈求',
    focalPoint: '50% 18%',
    motionStyle: 'mysticRise',
    accentGlow: '#F8FAFC',
    zoomScale: 1.15,
  },

  // ===== 艾蘭．希耶妲 (Ailan) =====
  ailan_death_price: {
    imageUrl: ACTION_IMAGES.ailan.slash,
    poseLabel: '死亡代償',
    focalPoint: '50% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#CBD5E1',
    zoomScale: 1.08,
  },
  ailan_styx_crossing: {
    imageUrl: ACTION_IMAGES.ailan.slash,
    poseLabel: '冥河異渡',
    focalPoint: '48% 20%',
    motionStyle: 'slashLunge',
    accentGlow: '#E2E8F0',
    zoomScale: 1.12,
  },
  ailan_reincarnation: {
    imageUrl: ACTION_IMAGES.ailan.base,
    poseLabel: '輪迴再戰',
    focalPoint: '50% 20%',
    motionStyle: 'mysticRise',
    accentGlow: '#D97706',
  },
  ailan_iron_coffin: {
    imageUrl: ACTION_IMAGES.ailan.coffin,
    poseLabel: '鐵棺入墳',
    focalPoint: '50% 20%',
    motionStyle: 'guardHold',
    accentGlow: '#94A3B8',
    zoomScale: 1.06,
  },
  ailan_revival_seal: {
    imageUrl: ACTION_IMAGES.ailan.base,
    poseLabel: '復甦之印',
    focalPoint: '50% 18%',
    motionStyle: 'breezeBloom',
    accentGlow: '#F59E0B',
    zoomScale: 1.1,
  },
  ailan_daylily_realm: {
    imageUrl: ACTION_IMAGES.ailan.coffin,
    poseLabel: '奧義·日光蘭之境',
    focalPoint: '50% 18%',
    motionStyle: 'mysticRise',
    accentGlow: '#FFFFFF',
    zoomScale: 1.14,
  },

  // ===== 瑟蕾莎 (Celesa) & 召喚物 =====
  celesa_tactics_rally: {
    imageUrl: ACTION_IMAGES.celesa.command,
    poseLabel: '戰術集結',
    focalPoint: '50% 20%',
    motionStyle: 'mysticRise',
    accentGlow: '#F59E0B',
    zoomScale: 1.06,
  },
  celesa_legion_strike: {
    imageUrl: ACTION_IMAGES.celesa.command,
    poseLabel: '軍團出擊',
    focalPoint: '50% 24%',
    motionStyle: 'slashLunge',
    accentGlow: '#DC2626',
    zoomScale: 1.08,
  },
  celesa_emergency_repair: {
    imageUrl: ACTION_IMAGES.celesa.barrier,
    poseLabel: '緊急修補',
    focalPoint: '50% 22%',
    motionStyle: 'breezeBloom',
    accentGlow: '#34D399',
  },
  celesa_cover_retreat: {
    imageUrl: ACTION_IMAGES.celesa.barrier,
    poseLabel: '掩護撤退',
    focalPoint: '50% 20%',
    motionStyle: 'guardHold',
    accentGlow: '#FB7185',
    zoomScale: 1.08,
  },
  celesa_beacon_fire: {
    imageUrl: ACTION_IMAGES.celesa.command,
    poseLabel: '奧義·烽火連天',
    focalPoint: '50% 22%',
    motionStyle: 'overheadSlam',
    accentGlow: '#F59E0B',
    zoomScale: 1.12,
  },
  summon_mg_strafe: {
    imageUrl: ACTION_IMAGES.celesa.turret,
    poseLabel: '機槍掃射',
    focalPoint: '50% 45%',
    motionStyle: 'quickDraw',
    accentGlow: '#F59E0B',
  },
  summon_mortar_fire: {
    imageUrl: ACTION_IMAGES.celesa.tank,
    poseLabel: '迫擊砲火',
    focalPoint: '50% 45%',
    motionStyle: 'overheadSlam',
    accentGlow: '#F97316',
    zoomScale: 1.08,
  },
  summon_suppress_fire: {
    imageUrl: ACTION_IMAGES.celesa.tank,
    poseLabel: '壓制射擊',
    focalPoint: '50% 45%',
    motionStyle: 'quickDraw',
    accentGlow: '#EF4444',
  },
  summon_t75_mg: {
    imageUrl: ACTION_IMAGES.celesa.ultimateWeapon,
    poseLabel: 'T75 機槍掃射',
    focalPoint: '50% 35%',
    motionStyle: 'quickDraw',
    accentGlow: '#FACC15',
  },
  summon_high_artillery: {
    imageUrl: ACTION_IMAGES.celesa.ultimateWeapon,
    poseLabel: '高位砲火',
    focalPoint: '50% 35%',
    motionStyle: 'overheadSlam',
    accentGlow: '#DC2626',
    zoomScale: 1.1,
  },
  summon_self_destruct: {
    imageUrl: ACTION_IMAGES.celesa.ultimateWeapon,
    poseLabel: '奧義·自我毀滅',
    focalPoint: '50% 35%',
    motionStyle: 'cursePulse',
    accentGlow: '#EF4444',
    zoomScale: 1.15,
  },

  // ===== 伊涅 (Ine) =====
  ine_opening: {
    imageUrl: ACTION_IMAGES.ine.base,
    poseLabel: '起手式',
    focalPoint: '50% 22%',
    motionStyle: 'quickDraw',
    accentGlow: '#38BDF8',
    zoomScale: 1.04,
  },
  ine_thrust: {
    imageUrl: ACTION_IMAGES.ine.thrust,
    poseLabel: '突刺連擊',
    focalPoint: '54% 28%',
    motionStyle: 'slashLunge',
    accentGlow: '#0EA5E9',
    zoomScale: 1.08,
  },
  ine_uppercut: {
    imageUrl: ACTION_IMAGES.ine.meteor,
    poseLabel: '流星上挑',
    focalPoint: '50% 26%',
    motionStyle: 'overheadSlam',
    accentGlow: '#7DD3FC',
    zoomScale: 1.1,
  },
  ine_starbreaker: {
    imageUrl: ACTION_IMAGES.ine.meteor,
    poseLabel: '奧義·碎星',
    focalPoint: '50% 20%',
    motionStyle: 'overheadSlam',
    accentGlow: '#FDE047',
    zoomScale: 1.16,
  },

  // ===== 洛洛薇 (Luoluowei) =====
  luo_grope: {
    imageUrl: ACTION_IMAGES.luoluowei.grope,
    poseLabel: '晦暗摸索',
    focalPoint: '50% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#A855F7',
    zoomScale: 1.06,
  },
  luo_point: {
    imageUrl: ACTION_IMAGES.luoluowei.base,
    poseLabel: '盲人指物',
    focalPoint: '50% 20%',
    motionStyle: 'guardHold',
    accentGlow: '#94A3B8',
    zoomScale: 1.04,
  },
  luo_clear_mirror: {
    imageUrl: ACTION_IMAGES.luoluowei.mirror,
    poseLabel: '心如明鏡',
    focalPoint: '50% 22%',
    motionStyle: 'breezeBloom',
    accentGlow: '#E2E8F0',
    zoomScale: 1.08,
  },
  luo_delusion: {
    imageUrl: ACTION_IMAGES.luoluowei.mirror,
    poseLabel: '奧義·妄想成真',
    focalPoint: '50% 18%',
    motionStyle: 'mysticRise',
    accentGlow: '#C084FC',
    zoomScale: 1.15,
  },
  luo_miss: {
    imageUrl: ACTION_IMAGES.luoluowei.grope,
    poseLabel: '妄猜落空',
    focalPoint: '50% 25%',
    motionStyle: 'phantomBlink',
    accentGlow: '#64748B',
    zoomScale: 1.0,
  },

  // ===== 妮托娜 (Nitona) =====
  nit_triangle_tomb: {
    imageUrl: ACTION_IMAGES.nitona.tomb,
    poseLabel: '金字塔封牌',
    focalPoint: '50% 22%',
    motionStyle: 'mysticRise',
    accentGlow: '#F59E0B',
    zoomScale: 1.06,
  },
  nit_sacred_coffin: {
    imageUrl: ACTION_IMAGES.nitona.tomb,
    poseLabel: '聖棺審判',
    focalPoint: '50% 20%',
    motionStyle: 'cursePulse',
    accentGlow: '#D97706',
    zoomScale: 1.08,
  },
  nit_ghost_burial: {
    imageUrl: ACTION_IMAGES.nitona.tomb,
    poseLabel: '幽魂陪葬',
    focalPoint: '50% 24%',
    motionStyle: 'phantomBlink',
    accentGlow: '#FBBF24',
    zoomScale: 1.03,
  },
  nit_sun_blessing: {
    imageUrl: ACTION_IMAGES.nitona.sun,
    poseLabel: '太陽庇佑',
    focalPoint: '50% 18%',
    motionStyle: 'breezeBloom',
    accentGlow: '#FDE047',
    zoomScale: 1.15,
  },
  nit_entomb: {
    imageUrl: ACTION_IMAGES.nitona.base,
    poseLabel: '奧義·神封',
    focalPoint: '50% 18%',
    motionStyle: 'mysticRise',
    accentGlow: '#F59E0B',
    zoomScale: 1.14,
  },

  // ===== 戴奧修克 (Daioshuke) =====
  dai_charge: {
    imageUrl: ACTION_IMAGES.daioshuke.base,
    poseLabel: '電容充能',
    focalPoint: '50% 22%',
    motionStyle: 'guardHold',
    accentGlow: '#38BDF8',
    zoomScale: 1.04,
  },
  dai_gear_slash: {
    imageUrl: ACTION_IMAGES.daioshuke.slash,
    poseLabel: '齒輪劍擊',
    focalPoint: '50% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#0EA5E9',
    zoomScale: 1.08,
  },
  dai_drive_core: {
    imageUrl: ACTION_IMAGES.daioshuke.core,
    poseLabel: '驅動核心',
    focalPoint: '50% 20%',
    motionStyle: 'mysticRise',
    accentGlow: '#22D3EE',
    zoomScale: 1.08,
  },
  dai_omni_part: {
    imageUrl: ACTION_IMAGES.daioshuke.base,
    poseLabel: '萬能零件',
    focalPoint: '50% 20%',
    motionStyle: 'quickDraw',
    accentGlow: '#FACC15',
    zoomScale: 1.06,
  },
  dai_signal_flood: {
    imageUrl: ACTION_IMAGES.daioshuke.core,
    poseLabel: '奧義·洪流',
    focalPoint: '50% 18%',
    motionStyle: 'mysticRise',
    accentGlow: '#38BDF8',
    zoomScale: 1.12,
  },

  // ===== Vivian & Anastasia =====
  va_conservation_arrow: {
    imageUrl: ACTION_IMAGES.vivian_anastasia.vivian,
    poseLabel: '守恆白箭',
    focalPoint: '50% 22%',
    motionStyle: 'quickDraw',
    accentGlow: '#F8FAFC',
    zoomScale: 1.08,
  },
  va_heaven_earth: {
    imageUrl: ACTION_IMAGES.vivian_anastasia.base,
    poseLabel: '天圓地方',
    focalPoint: '50% 20%',
    motionStyle: 'guardHold',
    accentGlow: '#E2E8F0',
  },
  va_origin_law: {
    imageUrl: ACTION_IMAGES.vivian_anastasia.vivian,
    poseLabel: '本源律法',
    focalPoint: '50% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#CBD5E1',
    zoomScale: 1.1,
  },
  va_otherworld_blessing: {
    imageUrl: ACTION_IMAGES.vivian_anastasia.base,
    poseLabel: '異世庇佑',
    focalPoint: '50% 20%',
    motionStyle: 'breezeBloom',
    accentGlow: '#94A3B8',
    zoomScale: 1.05,
  },
  va_chaos_transform: {
    imageUrl: ACTION_IMAGES.vivian_anastasia.anastasia,
    poseLabel: '渾沌轉化',
    focalPoint: '50% 22%',
    motionStyle: 'phantomBlink',
    accentGlow: '#71717A',
    zoomScale: 1.08,
  },
  va_turbulent_scout: {
    imageUrl: ACTION_IMAGES.vivian_anastasia.anastasia,
    poseLabel: '亂流斥候',
    focalPoint: '50% 22%',
    motionStyle: 'slashLunge',
    accentGlow: '#A1A1AA',
    zoomScale: 1.1,
  },
  va_chaos_truth: {
    imageUrl: ACTION_IMAGES.vivian_anastasia.anastasia,
    poseLabel: '混沌真理',
    focalPoint: '50% 22%',
    motionStyle: 'mysticRise',
    accentGlow: '#E4E4E7',
    zoomScale: 1.04,
  },
  va_otherworld_support: {
    imageUrl: ACTION_IMAGES.vivian_anastasia.anastasia,
    poseLabel: '異世援護',
    focalPoint: '50% 20%',
    motionStyle: 'breezeBloom',
    accentGlow: '#D4D4D8',
    zoomScale: 1.08,
  },
  va_heaven_chaos_ruin: {
    imageUrl: ACTION_IMAGES.vivian_anastasia.anastasia,
    poseLabel: '天紊地滅',
    focalPoint: '50% 20%',
    motionStyle: 'cursePulse',
    accentGlow: '#52525B',
    zoomScale: 1.14,
  },
  va_order_return: {
    imageUrl: ACTION_IMAGES.vivian_anastasia.vivian,
    poseLabel: '秩序再臨',
    focalPoint: '50% 22%',
    motionStyle: 'breezeBloom',
    accentGlow: '#FFFFFF',
    zoomScale: 1.06,
  },

  // ===== 作者 (Author) =====
  author_smile: {
    imageUrl: ACTION_IMAGES.author.smile,
    poseLabel: '作者微笑',
    focalPoint: '50% 34%',
    motionStyle: 'breezeBloom',
    accentGlow: '#FBBF24',
    zoomScale: 1.05,
  },
  author_laugh: {
    imageUrl: ACTION_IMAGES.author.laugh,
    poseLabel: '奧義·作者大笑',
    focalPoint: '50% 56%',
    motionStyle: 'mysticRise',
    accentGlow: '#FDE047',
    zoomScale: 1.12,
  },
  author_rocking_horse: {
    imageUrl: ACTION_IMAGES.author.laugh,
    poseLabel: '奧義·作者玩搖搖馬',
    focalPoint: '50% 42%',
    motionStyle: 'mysticRise',
    accentGlow: '#FBBF24',
    zoomScale: 1.1,
  },
};

export interface GalleryArtworkSpec {
  key: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  focalPoint?: string;
  zoomScale?: number;
  accentGlow?: string;
}

export const CHARACTER_GALLERY_ARTWORKS: Record<CharacterId, GalleryArtworkSpec[]> = {
  akatsuki: [
    { key: 'portrait', title: '基礎立繪 · 櫻風劍心', subtitle: '標準戰鬥立繪與心合劍意之姿', imageUrl: ACTION_IMAGES.akatsuki.base, focalPoint: '50% 15%' },
    { key: 'slash', title: '拔刀流光 · 鋒刃解放', subtitle: '赤紅劍氣疾斬瞬間的凌厲身段', imageUrl: ACTION_IMAGES.akatsuki.slash, focalPoint: '50% 20%' },
    { key: 'guard', title: '居合守勢 · 櫻刃淨心', subtitle: '雙指拭刃、靜觀來敵的沉穩構架', imageUrl: ACTION_IMAGES.akatsuki.guard, focalPoint: '50% 18%' },
  ],
  sotetsu: [
    { key: 'portrait', title: '基礎立繪 · 鐵甲戰魂', subtitle: '身披戰甲、握持重刀的堅毅身姿', imageUrl: ACTION_IMAGES.sotetsu.base, focalPoint: '50% 15%' },
    { key: 'cleave', title: '重斧開山 · 霸道劈斬', subtitle: '雙手舉刀劈落裂地的剛猛態勢', imageUrl: ACTION_IMAGES.sotetsu.cleave, focalPoint: '50% 18%' },
    { key: 'ironwall', title: '鐵壁防禦 · 百戰盔甲', subtitle: '鋼鎧凝氣硬撼衝擊的不動姿態', imageUrl: ACTION_IMAGES.sotetsu.ironwall, focalPoint: '50% 18%' },
  ],
  kagetsuki: [
    { key: 'portrait', title: '基礎立繪 · 月夜暗忍', subtitle: '玄衣面罩、金瞳凝視與負雙刀持苦無的月下靜立', imageUrl: ACTION_IMAGES.kagetsuki.base, focalPoint: '50% 18%' },
    { key: 'ambush', title: '地獄門 · 凌空瞬殺', subtitle: '滿月之下騰躍疾馳、反握銀苦無突襲的瞬殺構圖', imageUrl: ACTION_IMAGES.kagetsuki.ambush, focalPoint: '50% 28%' },
    { key: 'mist', title: '霧隱遁形 · 檐上潛影', subtitle: '立於水霧石階間牽引銀霧隱匿身形的忍者身法', imageUrl: ACTION_IMAGES.kagetsuki.mist, focalPoint: '50% 18%' },
  ],
  idiyas: [
    { key: 'portrait', title: '基礎立繪 · 聖庭女武神', subtitle: '銀甲聖槍佇立聖壇的白金姿態', imageUrl: ACTION_IMAGES.idiyas.base, focalPoint: '50% 15%' },
    { key: 'lance', title: '聖槍突刺 · 破陣連擊', subtitle: '金色長槍貫穿戰陣的光矢突進', imageUrl: ACTION_IMAGES.idiyas.lance, focalPoint: '50% 18%' },
    { key: 'prayer', title: '聖光祈願 · 奇蹟撫慰', subtitle: '雙手合十引導純淨金輝降臨的祈禱之姿', imageUrl: ACTION_IMAGES.idiyas.prayer, focalPoint: '50% 16%' },
  ],
  endarat: [
    { key: 'knightBase', title: '幽魂騎士 · 靈駒衝陣', subtitle: '身披銀灰重甲駕馭幽藍靈駒、執持幽魂長槍奔襲月夜戰場之姿', imageUrl: ACTION_IMAGES.endarat.knightBase, focalPoint: '50% 18%' },
    { key: 'hellBase', title: '煉獄形態 · 冥焰巨劍', subtitle: '踏碎月下遺跡、執握符文冥焰巨劍覺醒的幽魂狂戰姿態', imageUrl: ACTION_IMAGES.endarat.hellBase, focalPoint: '50% 18%' },
  ],
  calaway: [
    { key: 'portrait', title: '基礎立繪 · 雙槍遊俠', subtitle: '褐帽紅巾、暗色披風獵風與雙持銀輪左輪的夕陽大漠姿態', imageUrl: ACTION_IMAGES.calaway.base, focalPoint: '50% 18%' },
    { key: 'fire', title: '連射開火 · 彈雨傾瀉', subtitle: '大漠落日塵煙間疾馳出擊、雙手左輪交替傾瀉火舌的疾風射擊', imageUrl: ACTION_IMAGES.calaway.fire, focalPoint: '50% 20%' },
    { key: 'aim', title: '鷹眼瞄準 · 精密填彈', subtitle: '帽檐陰影下銳利棕瞳鎖定敵手破綻、舉起銀輪左輪瞄準的冷靜一瞬', imageUrl: ACTION_IMAGES.calaway.aim, focalPoint: '50% 22%' },
  ],
  yuyuchen: [
    { key: 'portrait', title: '基礎立繪 · 時空大使', subtitle: '銀藍長髮與幾何光紋浮現的知性姿態', imageUrl: ACTION_IMAGES.yuyuchen.base, focalPoint: '50% 15%' },
    { key: 'strike', title: '永恆殊死 · 次元裁決', subtitle: '穿梭空間裂隙揮出的光刃斬擊', imageUrl: ACTION_IMAGES.yuyuchen.strike, focalPoint: '50% 20%' },
    { key: 'chrono', title: '輪轉時空 · 象限展開', subtitle: '引動青色時空法陣操控回合節奏', imageUrl: ACTION_IMAGES.yuyuchen.chrono, focalPoint: '50% 18%' },
  ],
  shulk: [
    { key: 'portrait', title: '基礎立繪 · 因果學者', subtitle: '手持懷錶與杖劍的優雅學者姿態', imageUrl: ACTION_IMAGES.shulk.base, focalPoint: '50% 15%' },
    { key: 'slash', title: '杖劍制裁 · 預視破綻', subtitle: '光刃劃破因果線的凌空揮砍', imageUrl: ACTION_IMAGES.shulk.slash, focalPoint: '50% 20%' },
    { key: 'art', title: '本源秘式 · 因果懷錶', subtitle: '轉動懷錶啟動「突襲守殺鎮」五大秘式', imageUrl: ACTION_IMAGES.shulk.art, focalPoint: '50% 18%' },
  ],
  li: [
    { key: 'portrait', title: '基礎立繪 · 清流銀刀', subtitle: '水袖輕揚、銀刀伴浪的靈動身姿', imageUrl: ACTION_IMAGES.li.base, focalPoint: '50% 15%' },
    { key: 'tidal', title: '瀑流銀斬 · 浪湧一擊', subtitle: '驅策奔騰水浪揮刀橫斷敵陣', imageUrl: ACTION_IMAGES.li.tidal, focalPoint: '50% 24%' },
    { key: 'sleeve', title: '水袖藏刀 · 柔水化勁', subtitle: '絲滑水袖結成圓壁卸去四成重擊', imageUrl: ACTION_IMAGES.li.sleeve, focalPoint: '50% 18%' },
  ],
  karma: [
    { key: 'portrait', title: '基礎立繪 · 禁忌神像', subtitle: '血紅咒紋盤踞的異端災厄石像本體', imageUrl: ACTION_IMAGES.karma.base, focalPoint: '50% 15%' },
    { key: 'burst', title: '血債血償 · 怨詛爆發', subtitle: '猩紅血氣噴湧回敬一切傷害的恐怖威壓', imageUrl: ACTION_IMAGES.karma.burst, focalPoint: '50% 22%' },
    { key: 'ritual', title: '詛咒儀式 · 遺骨獻祭', subtitle: '紫紅咒陣旋繞賦予隊友禁忌增幅', imageUrl: ACTION_IMAGES.karma.ritual, focalPoint: '50% 24%' },
  ],
  manas: [
    { key: 'portrait', title: '基礎立繪 · 森語旅者', subtitle: '綠袍披肩、翠晶胸針與纏藤木杖的林間守護者姿態', imageUrl: ACTION_IMAGES.manas.base, focalPoint: '50% 18%' },
    { key: 'heal', title: '森命為引 · 翡翠湧泉', subtitle: '踏水引動淺綠生命光帶環繞自身的治癒姿態', imageUrl: ACTION_IMAGES.manas.heal, focalPoint: '50% 18%' },
    { key: 'breeze', title: '森意徐風 · 生命之風', subtitle: '高舉木杖捲起淺綠生命清風與飛舞新葉的治癒守護之姿', imageUrl: ACTION_IMAGES.manas.breeze, focalPoint: '50% 22%' },
  ],
  lushadela: [
    { key: 'portrait', title: '基礎立繪 · 月神祭司', subtitle: '銀白髮絲映月而立的清冷預言聖女', imageUrl: ACTION_IMAGES.lushadela.base, focalPoint: '50% 15%' },
    { key: 'omen', title: '銀輝預兆 · 冷月照臨', subtitle: '仰首觀測夜幕、星月紋路旋展於天際', imageUrl: ACTION_IMAGES.lushadela.omen, focalPoint: '50% 16%' },
    { key: 'prayer', title: '祭月奉神 · 垂憐柔光', subtitle: '虔誠雙手捧月引導冷月長明治療祝禱', imageUrl: ACTION_IMAGES.lushadela.prayer, focalPoint: '50% 18%' },
  ],
  ailan: [
    { key: 'portrait', title: '基礎立繪 · 冥河守墓人', subtitle: '白金幽瞳與黑銀大衣交織的宿命行者', imageUrl: ACTION_IMAGES.ailan.base, focalPoint: '50% 15%' },
    { key: 'slash', title: '冥河異渡 · 死亡代償', subtitle: '燃燒半數生機揮出無法規避的銀灰斬線', imageUrl: ACTION_IMAGES.ailan.slash, focalPoint: '50% 18%' },
    { key: 'coffin', title: '日光蘭 · 鐵棺白晝', subtitle: '群鬼推開聖白巨門封鎖敵魂的肅穆之景', imageUrl: ACTION_IMAGES.ailan.coffin, focalPoint: '50% 18%' },
  ],
  celesa: [
    { key: 'portrait', title: '基礎立繪 · 戰術指揮官', subtitle: '披掛戰術大衣統御重裝部隊的冷靜領袖', imageUrl: ACTION_IMAGES.celesa.base, focalPoint: '50% 15%' },
    { key: 'command', title: '全軍指揮 · 戰術集結', subtitle: '抬手下達全軍齊射號令的硝煙前線插畫', imageUrl: ACTION_IMAGES.celesa.command, focalPoint: '50% 18%' },
    { key: 'barrier', title: '能量屏障 · 掩護督戰', subtitle: '展開半透明護盾、修補機械單位的防禦姿態', imageUrl: ACTION_IMAGES.celesa.barrier, focalPoint: '50% 18%' },
  ],
  ine: [
    { key: 'portrait', title: '基礎立繪 · 星閃劍士', subtitle: '青銀細劍垂於身側的修長劍士立繪', imageUrl: ACTION_IMAGES.ine.base, focalPoint: '50% 15%' },
    { key: 'thrust', title: '破陣突刺 · 看破穿甲', subtitle: '踏步直刺敵人甲冑隙縫的高速殘影', imageUrl: ACTION_IMAGES.ine.thrust, focalPoint: '50% 20%' },
    { key: 'meteor', title: '流星碎星 · 星芒連招', subtitle: '喚起滿天星輝貫穿夜空的上挑爆擊', imageUrl: ACTION_IMAGES.ine.meteor, focalPoint: '50% 18%' },
  ],
  luoluowei: [
    { key: 'portrait', title: '基礎立繪 · 心盲旅者', subtitle: '矇眼布帶之下洞悉意念的紫眸幻術少女', imageUrl: ACTION_IMAGES.luoluowei.base, focalPoint: '50% 15%' },
    { key: 'grope', title: '晦暗摸索 · Blind Guess', subtitle: '伸手探尋對手手牌脈動的幽微幻姿', imageUrl: ACTION_IMAGES.luoluowei.grope, focalPoint: '50% 20%' },
    { key: 'mirror', title: '心如明鏡 · 明心換位', subtitle: '心鏡澄澈浮現、引導預知換位的優雅身段', imageUrl: ACTION_IMAGES.luoluowei.mirror, focalPoint: '50% 18%' },
  ],
  nitona: [
    { key: 'portrait', title: '基礎立繪 · 古埃及少女幽魂', subtitle: '頭戴金色神冠與古埃及華服的幽靈主神巫', imageUrl: ACTION_IMAGES.nitona.base, focalPoint: '50% 15%' },
    { key: 'tomb', title: '三角陵墓 · 金字塔封印', subtitle: '喚起金色能量金字塔封鎖對手手牌', imageUrl: ACTION_IMAGES.nitona.tomb, focalPoint: '50% 18%' },
    { key: 'sun', title: '太陽庇佑 · 赤足沐光', subtitle: '赤足立於神殿金暉中恢復日光能量的溫煦場景', imageUrl: ACTION_IMAGES.nitona.sun, focalPoint: '50% 18%' },
  ],
  daioshuke: [
    { key: 'portrait', title: '基礎立繪 · 機械授軀', subtitle: '深藍裝甲與電容接口並列的高科技機體', imageUrl: ACTION_IMAGES.daioshuke.base, focalPoint: '50% 15%' },
    { key: 'slash', title: '齒輪劍擊 · 能量光刃', subtitle: '機甲臂展高速齒輪光刃劈裂對手的動作圖', imageUrl: ACTION_IMAGES.daioshuke.slash, focalPoint: '50% 18%' },
    { key: 'core', title: '驅動核心 · 超頻自癒', subtitle: '胸口電容反應爐藍光滿載運轉的核心態勢', imageUrl: ACTION_IMAGES.daioshuke.core, focalPoint: '50% 18%' },
  ],
  vivian_anastasia: [
    { key: 'portrait', title: '雙生立繪 · 秩序＆渾沌', subtitle: '純白弓手 Vivian 與黑衣雙刃 Anastasia 並肩共鳴立繪', imageUrl: ACTION_IMAGES.vivian_anastasia.base, focalPoint: '50% 16%' },
    { key: 'vivian', title: '秩序箭舞 · 守恆之箭', subtitle: 'Vivian 身著白禮裙拉滿純白聖弓射出秩序光矢之姿', imageUrl: ACTION_IMAGES.vivian_anastasia.vivian, focalPoint: '50% 22%' },
    { key: 'anastasia', title: '渾沌鏡刃 · 亂流斥候', subtitle: 'Anastasia 執握紫焰雙刃於猩紅渾沌戰場突進斬擊之姿', imageUrl: ACTION_IMAGES.vivian_anastasia.anastasia, focalPoint: '50% 20%' },
  ],
  author: [
    { key: 'portrait', title: '作者本尊 · 實景寫真', subtitle: '直接套用的作者角色形象寫真', imageUrl: ACTION_IMAGES.author.base, focalPoint: '50% 18%' },
    { key: 'smile', title: '作者微笑 · 心情蓄能', subtitle: '打出【作者微笑】時顯示的實景微笑寫真', imageUrl: ACTION_IMAGES.author.smile, focalPoint: '50% 34%' },
    { key: 'laugh', title: '作者大笑 · 靈感爆發', subtitle: '打出【作者大笑】時顯示的實景大笑寫真', imageUrl: ACTION_IMAGES.author.laugh, focalPoint: '50% 56%' },
  ],
};

export function getActionPortraitConfig(
  charId: CharacterId,
  cardDefId: string,
  stance: FighterStance | undefined,
  fallbackUrl: string
): ActionPortraitConfig {
  const exact = CARD_ACTION_PORTRAIT_MAP[cardDefId];
  if (exact) {
    return exact;
  }

  // Fallback by character & stance
  if (charId === 'endarat' && stance === 'hell') {
    return {
      imageUrl: ACTION_IMAGES.endarat.hell,
      poseLabel: '地獄斬勢',
      focalPoint: '50% 22%',
      motionStyle: 'overheadSlam',
      accentGlow: '#EF4444',
    };
  }

  return {
    imageUrl: fallbackUrl,
    poseLabel: '招式發動',
    focalPoint: '50% 20%',
    motionStyle: 'slashLunge',
    accentGlow: '#D4A853',
  };
}

const preloadedUrls = new Set<string>();

/** Preloads action-pose portraits for the active match fighters so cut-ins show immediately */
export function preloadActionPortraits(charIds: CharacterId[]): void {
  if (typeof window === 'undefined') return;
  const unique = new Set(charIds);
  unique.forEach((cid) => {
    const group = ACTION_IMAGES[cid];
    if (!group) return;
    Object.values(group).forEach((url) => {
      if (preloadedUrls.has(url)) return;
      preloadedUrls.add(url);
      const img = new Image();
      img.src = url;
    });
  });
}
