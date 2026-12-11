import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CloudRain,
  FastForward,
  GraduationCap,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';

interface BeginnerTutorialModalProps {
  isOpen: boolean;
  modeLabel?: string;
  onComplete: () => void;
  onSkip: () => void;
}

type PracticeAction = 'attack' | 'parry' | 'discard';

export const BeginnerTutorialModal: React.FC<BeginnerTutorialModalProps> = ({
  isOpen,
  modeLabel,
  onComplete,
  onSkip,
}) => {
  const [step, setStep] = useState(0);

  // Interactive Step 2 mini-practice state
  const [dummyHp, setDummyHp] = useState(300);
  const [playerSpeed, setPlayerSpeed] = useState(25);
  const [parryReady, setParryReady] = useState(false);
  const [practiceDone, setPracticeDone] = useState<Record<PracticeAction, boolean>>({
    attack: false,
    parry: false,
    discard: false,
  });
  const [practiceFeedback, setPracticeFeedback] = useState(
    '點擊下方任一張教學卡牌，即時體驗攻防、反彈與棄牌加速！'
  );

  useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    setDummyHp(300);
    setPlayerSpeed(25);
    setParryReady(false);
    setPracticeDone({ attack: false, parry: false, discard: false });
    setPracticeFeedback('點擊下方任一張教學卡牌，即時體驗攻防、反彈與棄牌加速！');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onSkip]);

  if (!isOpen) return null;

  const totalSteps = 5;
  const completedPracticeCount = Object.values(practiceDone).filter(Boolean).length;

  const handlePracticeAction = (action: PracticeAction) => {
    setPracticeDone((prev) => ({ ...prev, [action]: true }));

    if (action === 'attack') {
      setDummyHp((prev) => Math.max(0, prev - 78));
      setParryReady(false);
      setPlayerSpeed(25);
      setPracticeFeedback('打出「拔刀斬」！對敵方造成 78 點傷害（出牌後棄牌加速狀態會歸位）。');
    } else if (action === 'parry') {
      setParryReady(true);
      setDummyHp((prev) => Math.max(0, prev - 55));
      setPracticeFeedback(
        '打出「居合閃」架起反制！木偶標靶揮斬時被成功格擋，並反彈 55 點傷害！'
      );
    } else {
      setParryReady(false);
      setPlayerSpeed(27);
      setPracticeFeedback(
        '消耗 1 次出牌機會棄牌！速度立即 +2（25 → 27），持續至下次出牌，可用於搶奪先手。'
      );
    }
  };

  const resetPractice = () => {
    setDummyHp(300);
    setPlayerSpeed(25);
    setParryReady(false);
    setPracticeFeedback('已重置演練木偶，請繼續體驗不同卡牌效果。');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 phone-landscape:p-1.5 backdrop-blur-sm"
      onClick={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-modal-title"
        className="w-full max-w-2xl max-h-[90vh] phone-landscape:max-h-[94dvh] phone-landscape:max-w-[92vw] flex flex-col rounded-xl bg-[#131823] border border-[#D4A853]/45 shadow-2xl overflow-hidden"
      >
        {/* Top Bar */}
        <div className="px-5 py-4 phone-landscape:px-4 phone-landscape:py-2 border-b border-white/10 flex items-center justify-between gap-4 bg-[#0E131D] shrink-0">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs phone-landscape:text-[11px] font-semibold text-[#F5C563]">
              <GraduationCap className="w-4 h-4 phone-landscape:w-3.5 phone-landscape:h-3.5" aria-hidden="true" />
              <span>
                新手劍道教學 · 步驟{' '}
                <span className="font-mono-num tabular-nums">
                  {step + 1}/{totalSteps}
                </span>
                {modeLabel ? ` · 即將進入 ${modeLabel}` : ''}
              </span>
            </div>
            <h3
              id="tutorial-modal-title"
              className="font-display text-lg sm:text-xl phone-landscape:text-base font-bold text-[#F4F1EA]"
            >
              {step === 0 && '基本規則與速度順位'}
              {step === 1 && '實戰出牌互動演練'}
              {step === 2 && '1v1 單挑與 2v2 陣型站位'}
              {step === 3 && '場景氣候與角色獨門被動'}
              {step === 4 && '準備就緒，踏入決鬥場！'}
            </h3>
          </div>

          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>略過</span>
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="grid grid-cols-5 gap-1.5 px-5 pt-3.5 phone-landscape:px-4 phone-landscape:pt-2 shrink-0">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setStep(i)}
              aria-label={`跳至第 ${i + 1} 步`}
              className={`h-1.5 rounded-full transition-colors cursor-pointer ${
                i <= step ? 'bg-[#F5C563]' : 'bg-white/12 hover:bg-white/25'
              }`}
            />
          ))}
        </div>

        {/* Content Body */}
        <div className="p-5 phone-landscape:p-3.5 overflow-y-auto arena-scroll space-y-4 phone-landscape:space-y-2.5 flex-1 min-h-0">
          {step === 0 && (
            <div className="space-y-4 phone-landscape:space-y-2.5">
              <p className="text-sm phone-landscape:text-xs leading-relaxed text-[#CBD5E1]">
                歡迎來到 <strong className="text-[#F4F1EA]">刃鳴決鬥</strong>！本遊戲採回合制手牌交鋒，只要將敵方場上所有劍士的生命值歸零即可獲勝。
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-3 phone-landscape:gap-2">
                <div className="rounded-xl bg-[#0D1118] border border-white/10 p-4 phone-landscape:p-2.5 space-y-1.5 phone-landscape:space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#F5C563]">
                    <Zap className="w-4 h-4" aria-hidden="true" />
                    <span>速度決定出手順序與連擊</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    每回合依雙方 <strong className="text-[#F4F1EA]">速度</strong> 由高至低行動。若速度達目標的{' '}
                    <span className="font-mono-num text-[#F5C563] font-semibold">1.5 / 2 / 3</span> 倍，該回合可連續打出{' '}
                    <span className="font-mono-num text-[#F5C563] font-semibold">2 / 3 / 4</span> 張牌！
                  </p>
                </div>

                <div className="rounded-xl bg-[#0D1118] border border-white/10 p-4 phone-landscape:p-2.5 space-y-1.5 phone-landscape:space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#7DD3FC]">
                    <Shield className="w-4 h-4" aria-hidden="true" />
                    <span>同速判定與護甲減傷</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    若雙方速度完全相同，則由 <strong className="text-[#F4F1EA]">手牌較多者先行動</strong>。每{' '}
                    <span className="font-mono-num text-[#F4F1EA] font-semibold">1</span> 點護甲提供{' '}
                    <span className="font-mono-num text-[#7DD3FC] font-semibold">0.7%</span> 傷害減免。
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#161D2B] border border-[#D4A853]/30 p-3.5 phone-landscape:p-2.5 text-xs text-[#E2E8F0] leading-relaxed">
                <strong className="text-[#F5C563]">小訣竅：</strong>
                輪到你出牌時，場上會清楚標示「當前行動者」與「剩餘出牌次數」，點選下方手牌即可直接發動技能。
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4 phone-landscape:space-y-2.5">
              <p className="text-sm phone-landscape:text-xs text-[#CBD5E1] leading-relaxed">
                每張牌分為 <strong className="text-[#FCA5A5]">攻擊</strong>、
                <strong className="text-[#7DD3FC]">防禦</strong>、
                <strong className="text-[#6EE7B7]">增益</strong> 與{' '}
                <strong className="text-[#F5C563]">奧義</strong> 四類。現在直接點擊下方卡片試試看！
              </p>

              {/* Mini Interactive Arena */}
              <div className="rounded-xl bg-[#0B0F17] border border-white/12 p-4 phone-landscape:p-2.5 space-y-4 phone-landscape:space-y-2">
                <div className="grid grid-cols-2 gap-3 phone-landscape:gap-2">
                  {/* Player Side */}
                  <div className="rounded-lg bg-[#141B29] border border-[#D4A853]/40 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-display font-bold text-[#F4F1EA]">你的劍士 · 曉</span>
                      <span className="font-mono-num tabular-nums text-[#F5C563] font-bold">
                        速 {playerSpeed}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full w-full bg-[#10B981]" />
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      狀態：
                      <span className="text-[#F4F1EA] font-medium">
                        {parryReady
                          ? '居合反制架勢（已反彈）'
                          : playerSpeed > 25
                            ? '棄牌加速中（+2 速）'
                            : '待命出招'}
                      </span>
                    </div>
                  </div>

                  {/* Dummy Target */}
                  <div className="rounded-lg bg-[#19151E] border border-[#C83E37]/45 p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-display font-bold text-[#F4F1EA]">演練木偶</span>
                      <span className="font-mono-num tabular-nums text-[#FCA5A5] font-bold">
                        HP {dummyHp}/300
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#C83E37] transition-all duration-300"
                        style={{ width: `${Math.round((dummyHp / 300) * 100)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                      <span>{dummyHp === 0 ? '已被擊破！' : '可鎖定攻擊目標'}</span>
                      {dummyHp < 300 && (
                        <button
                          type="button"
                          onClick={resetPractice}
                          className="text-[#F5C563] hover:underline cursor-pointer"
                        >
                          重置木偶
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Feedback Banner */}
                <div className="rounded-lg bg-[#121824] border border-white/10 px-3.5 py-2.5 phone-landscape:px-2.5 phone-landscape:py-1.5 text-xs text-[#F4F1EA] leading-relaxed">
                  {practiceFeedback}
                </div>

                {/* Interactive Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 phone-landscape:grid-cols-3 gap-2.5 phone-landscape:gap-2">
                  <button
                    type="button"
                    onClick={() => handlePracticeAction('attack')}
                    className="rounded-lg bg-[#1F1418] hover:bg-[#2C181E] border border-[#C83E37]/60 p-3 text-left transition-all active:scale-[0.98] cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FCA5A5]">
                        <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                        拔刀斬
                      </span>
                      {practiceDone.attack && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#CBD5E1]">攻擊牌 · 造成直接斬擊傷害</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePracticeAction('parry')}
                    className="rounded-lg bg-[#121D2B] hover:bg-[#18283B] border border-[#38BDF8]/55 p-3 text-left transition-all active:scale-[0.98] cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7DD3FC]">
                        <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                        居合閃
                      </span>
                      {practiceDone.parry && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#CBD5E1]">防禦牌 · 格擋並反彈敵方攻勢</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handlePracticeAction('discard')}
                    className="rounded-lg bg-[#1E1A12] hover:bg-[#2B2416] border border-[#D4A853]/55 p-3 text-left transition-all active:scale-[0.98] cursor-pointer space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5C563]">
                        <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                        棄牌加速
                      </span>
                      {practiceDone.discard && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                      )}
                    </div>
                    <p className="text-[11px] text-[#CBD5E1]">通用操作 · 耗 1 次出牌換 +2 速度</p>
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                  <span>
                    演練體驗進度：
                    <span className="font-mono-num tabular-nums font-bold text-[#F5C563]">
                      {completedPracticeCount}/3
                    </span>
                  </span>
                  {completedPracticeCount > 0 && (
                    <span className="text-[#34D399] font-semibold">已體驗實戰出牌操作！</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 phone-landscape:space-y-2.5">
              <p className="text-sm phone-landscape:text-xs text-[#CBD5E1] leading-relaxed">
                在下一步中，你可以自由選擇 <strong className="text-[#F4F1EA]">1v1 單挑</strong> 或{' '}
                <strong className="text-[#F5C563]">2v2 雙打</strong>：
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-3 phone-landscape:gap-2">
                <div className="rounded-xl bg-[#0D1118] border border-white/10 p-4 phone-landscape:p-2.5 space-y-2 phone-landscape:space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#F4F1EA]">
                    <Swords className="w-4 h-4 text-[#C83E37]" aria-hidden="true" />
                    <span>1v1 單挑決鬥</span>
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    各自挑選 1 位劍士正面交鋒，節奏明快，最適合新手熟悉單一角色的牌組與節奏。
                  </p>
                </div>

                <div className="rounded-xl bg-[#0D1118] border border-[#D4A853]/35 p-4 phone-landscape:p-2.5 space-y-2 phone-landscape:space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#F5C563]">
                    <Users className="w-4 h-4" aria-hidden="true" />
                    <span>2v2 前鋒 × 副將雙打</span>
                  </div>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    雙方輪流禁重選角（各選 2 位）。戰鬥時可自由鎖定敵方前鋒或副將作為目標。
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#151C29] border border-white/10 p-4 phone-landscape:p-2.5 space-y-2 phone-landscape:space-y-1">
                <div className="text-xs font-bold text-[#F5C563]">2v2 站位核心機制</div>
                <ul className="space-y-1.5 phone-landscape:space-y-1 text-xs text-[#CBD5E1] leading-relaxed">
                  <li>
                    • <strong className="text-[#F4F1EA]">前鋒分擔傷害：</strong>
                    當我方「前鋒」存活時，敵方攻擊我方「副將」造成的傷害將由前鋒分擔{' '}
                    <span className="font-mono-num text-[#F5C563] font-semibold">65%</span>，副將僅承受{' '}
                    <span className="font-mono-num text-[#F4F1EA] font-semibold">35%</span>。
                  </li>
                  <li>
                    • <strong className="text-[#F4F1EA]">戰術換位：</strong>
                    輪到我方任意劍士行動時，可消耗 1 次出牌機會交換前鋒與副將位置，保護殘血主力！
                  </li>
                </ul>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 phone-landscape:space-y-2.5">
              <p className="text-sm phone-landscape:text-xs text-[#CBD5E1] leading-relaxed">
                每場戰鬥都會動態輪轉 <strong className="text-[#F4F1EA]">場景氣候</strong>，而 13 位劍士皆擁有獨一無二的{' '}
                <strong className="text-[#F5C563]">被動技能</strong> 與專屬牌組。
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-3 phone-landscape:gap-2">
                <div className="rounded-xl bg-[#0D1118] border border-white/10 p-4 phone-landscape:p-2.5 space-y-1.5 phone-landscape:space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#7DD3FC]">
                    <CloudRain className="w-4 h-4" aria-hidden="true" />
                    <span>氣候環境加成</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    白晝、黑夜、烈陽、永夜、滿月、降雨與暴風雨會強化對應流派（例如滿月強化露夏德菈、降雨助璃疊加潮濕、黑夜為艾蘭補充復活次數）。
                  </p>
                </div>

                <div className="rounded-xl bg-[#0D1118] border border-white/10 p-4 phone-landscape:p-2.5 space-y-1.5 phone-landscape:space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#F5C563]">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>隨時查閱牌組與圖鑑</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    在選角頁或畫廊中可隨時點擊「牌組」預覽全套卡牌；戰鬥中點擊角色頭像或上方氣候列也能即時查看詳細數值與狀態。
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4 phone-landscape:space-y-2 py-2 phone-landscape:py-1 text-center">
              <div className="w-14 h-14 phone-landscape:w-10 phone-landscape:h-10 mx-auto rounded-2xl bg-gradient-to-br from-[#453112] to-[#1D1508] border border-[#F5C563]/70 flex items-center justify-center shadow-[0_0_24px_rgba(245,197,99,0.25)]">
                <Trophy className="w-7 h-7 phone-landscape:w-5 phone-landscape:h-5 text-[#F5C563]" aria-hidden="true" />
              </div>
              <div className="space-y-1.5 phone-landscape:space-y-1">
                <h4 className="font-display text-xl phone-landscape:text-base font-bold text-[#F4F1EA]">
                  恭喜完成新手教學！
                </h4>
                <p className="text-sm phone-landscape:text-xs text-[#CBD5E1] max-w-md mx-auto leading-relaxed">
                  你已掌握刃鳴決鬥的核心戰術。點擊下方按鈕即可領取{' '}
                  <strong className="text-[#F5C563]">「初窺劍道」成就徽章</strong>，並正式前往挑選對戰編制與劍士！
                </p>
              </div>
              <div className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#94A3B8] pt-1">
                <span>後續可隨時從上方導覽列重看教學</span>
                <span aria-hidden="true">·</span>
                <span>累積連勝與全角色出戰可解鎖更多專屬徽章</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 phone-landscape:px-4 phone-landscape:py-2 border-t border-white/10 bg-[#0E131D] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 phone-landscape:py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              step === 0
                ? 'text-[#475569] cursor-not-allowed'
                : 'text-[#CBD5E1] hover:text-white hover:bg-white/10 cursor-pointer'
            }`}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>上一步</span>
          </button>

          {step < totalSteps - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 phone-landscape:py-1.5 rounded-lg bg-[#D4A853] hover:bg-[#E5BA64] text-[#0B0E14] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>下一步</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onComplete}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 phone-landscape:py-1.5 rounded-lg bg-[#C83E37] hover:bg-[#D94A43] text-white text-xs font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>完成教學，開始對戰</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
