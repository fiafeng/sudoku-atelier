<template>
  <view class="page" :class="{ 'theme-dark': prefs.darkMode }">
    <view class="page-inner">
      <template v-if="state.hasGame">
        <view class="panel board-panel">
          <view class="hero">
            <view class="hero-copy">
              <text class="eyebrow">CURRENT PUZZLE</text>
              <text class="mode-title">{{ modeTitle }}</text>
              <view class="meta-row">
                <text class="meta-badge">{{ difficultyLabel }}</text>
                <text class="meta-text">{{ state.clues }} 个已知数</text>
                <text class="meta-text">逻辑：{{ logicShort }}</text>
                <text class="meta-text meta-status">{{ statusLabel }}</text>
                <text v-if="prefs.challengeMode" class="meta-text meta-challenge">挑战模式</text>
              </view>
            </view>
            <view class="hero-actions">
              <view class="small-action" hover-class="is-pressed" @tap="openGenerator">新题</view>
              <view class="small-action" hover-class="is-pressed" @tap="openSettings">设置</view>
            </view>
          </view>

          <view class="board-area">
            <SudokuBoard
              :values="state.values"
              :display-masks="displayMasks"
              :cell-classes="cellClasses"
              :overlay="overlay"
              @cell="selectCell"
            />
          </view>

          <view class="board-footer">
            <view class="progress-top">
              <text class="progress-label">已填 {{ filledCount }} / {{ totalEditable }} 格</text>
              <text class="progress-percent">{{ progressPercent }}%</text>
            </view>
            <view class="progress-track">
              <view class="progress-bar" :style="{ width: progressPercent + '%' }"></view>
            </view>
            <view class="board-tools">
              <view
                class="mini-action"
                :class="{ 'is-active': prefs.autoCandidates }"
                hover-class="is-pressed"
                @tap="toggleAutoCandidates"
              >自动候选</view>
              <view
                class="mini-action"
                :class="{ 'is-active': ruleScopeActive, 'is-disabled': !ruleScopeAvailable }"
                hover-class="is-pressed"
                @tap="toggleRuleScope"
              >规则范围</view>
              <text v-if="conflictCount || wrongCount" class="board-alert">
                {{ conflictCount ? `冲突 ${conflictCount}` : '' }}{{ conflictCount && wrongCount ? ' · ' : '' }}{{ wrongCount ? `错误 ${wrongCount}` : '' }}
              </text>
            </view>
          </view>
        </view>

        <view class="panel play-panel">
          <view class="play-head">
            <view>
              <text class="play-eyebrow">PLAY</text>
              <text class="play-title">填写与推理</text>
            </view>
            <view class="small-action" hover-class="is-pressed" @tap="quickNewGame">换一题</view>
          </view>

          <view class="tool-row">
            <view class="tool-button" :class="{ 'is-disabled': !canUndo }" hover-class="is-pressed" @tap="undo">
              <text class="tool-icon">↶</text>
              <text>撤销</text>
            </view>
            <view class="tool-button" :class="{ 'is-disabled': !canRedo }" hover-class="is-pressed" @tap="redo">
              <text class="tool-icon">↷</text>
              <text>重做</text>
            </view>
            <view
              class="tool-button"
              :class="{ 'is-active': state.notesMode, 'is-disabled': !canToggleNotes }"
              hover-class="is-pressed"
              @tap="toggleNotesMode"
            >
              <text class="tool-icon">✎</text>
              <text>笔记</text>
            </view>
            <view class="tool-button" :class="{ 'is-disabled': !canErase }" hover-class="is-pressed" @tap="eraseSelected">
              <text class="tool-icon">⌫</text>
              <text>擦除</text>
            </view>
          </view>

          <view class="numpad" :class="{ 'is-notes': state.notesMode }">
            <view
              v-for="digit in digits"
              :key="digit"
              class="number-button"
              :class="{ 'is-disabled': !selectedEditable }"
              hover-class="is-pressed"
              @tap="inputDigit(digit)"
            >
              <text class="number-value">{{ digit }}</text>
              <text class="number-count">{{ remainingCount(digit) }}</text>
            </view>
          </view>

          <view class="action-row">
            <view class="action-button" :class="{ 'is-disabled': hintDisabled }" hover-class="is-pressed" @tap="openHint">提示</view>
            <view class="action-button" :class="{ 'is-disabled': checkDisabled }" hover-class="is-pressed" @tap="checkBoard">检查</view>
            <view class="action-button" :class="{ 'is-disabled': walkthroughDisabled }" hover-class="is-pressed" @tap="openWalkthrough">推理</view>
            <view class="action-button is-danger" :class="{ 'is-disabled': answerDisabled }" hover-class="is-pressed" @tap="confirmReveal">答案</view>
          </view>

          <view class="play-tip">
            <text>先选一个空格，再点数字。笔记模式下数字会切换笔记。</text>
          </view>
        </view>
      </template>

      <view v-else-if="!generating" class="empty-state">
        <text class="empty-kicker">SUDOKU ATELIER</text>
        <text class="empty-title">准备一道数独</text>
        <text class="empty-copy">{{ generationError || '选择规则和难度，开始一局新的数独。' }}</text>
        <view class="primary-button" hover-class="is-pressed" @tap="openGenerator">选择题目</view>
      </view>

      <text class="page-footer">SUDOKU ATELIER · UNI-APP · 本地运行</text>
    </view>

    <BottomSheet
      :visible="sheets.generator"
      title="定制一道谜题"
      subtitle="选择玩法与难度，每一题都会校验唯一解。"
      kicker="GENERATOR"
      footer
      @close="sheets.generator = false"
    >
      <view class="selector-section">
        <view class="selector-head">
          <text class="selector-label">专项变体</text>
          <text class="selector-hint">与特殊规则互斥</text>
        </view>
        <view class="chip-wrap">
          <view
            v-for="variant in variantTiles"
            :key="variant.key"
            class="chip"
            :class="{ 'is-active': ui.variant === variant.key }"
            hover-class="is-pressed"
            @tap="selectVariant(variant.key)"
          >{{ variant.label }}</view>
        </view>
      </view>

      <view class="selector-section">
        <view class="selector-head">
          <text class="selector-label">可叠加规则</text>
          <text class="selector-hint">{{ ui.variant ? '专项变体已禁用常规规则' : '可叠加' }}</text>
        </view>
        <view class="rule-grid">
          <view
            v-for="rule in ruleTiles"
            :key="rule.key"
            class="rule-tile"
            :class="{ 'is-active': uiRuleSelected(rule.key), 'is-disabled': uiRuleDisabled(rule.key) }"
            hover-class="is-pressed"
            @tap="toggleRule(rule.key)"
          >
            <text class="rule-glyph">{{ rule.glyph }}</text>
            <view class="rule-copy">
              <text class="rule-label">{{ rule.key === 'standard' ? '标准' : rule.label }}</text>
              <text class="rule-formula">{{ rule.key === 'standard' ? '经典规则' : rule.formula }}</text>
            </view>
            <text v-if="uiRuleSelected(rule.key)" class="rule-check">✓</text>
          </view>
        </view>
        <text class="rule-note">对角线最多再叠加 1 种其他特殊规则；马步、国王、不连续可以自由组合。</text>
      </view>

      <view class="selector-section">
        <view class="selector-head">
          <text class="selector-label">难度</text>
        </view>
        <view class="chip-wrap difficulty-wrap">
          <view
            v-for="item in difficultyOptions"
            :key="item.key"
            class="chip"
            :class="{ 'is-active': ui.difficulty === item.key }"
            hover-class="is-pressed"
            @tap="selectDifficulty(item.key)"
          >{{ item.label }}</view>
        </view>
      </view>
      <template #footer>
        <view class="sheet-footer-row">
          <text class="target-copy">目标 {{ uiTargetClues }} 个已知数</text>
          <view class="primary-button sheet-submit" hover-class="is-pressed" @tap="generateFromUi">生成新题</view>
        </view>
      </template>
    </BottomSheet>

    <BottomSheet
      :visible="sheets.settings"
      title="设置"
      subtitle="偏好会保存在本机。"
      kicker="SETTINGS"
      @close="sheets.settings = false"
    >
      <view class="setting-row">
        <view class="setting-copy">
          <text class="setting-title">深色主题</text>
          <text class="setting-note">使用深色纸张与棋盘配色。</text>
        </view>
        <switch :checked="prefs.darkMode" :color="switchColor" @change="onSettingChange('darkMode', $event)" />
      </view>
      <view class="setting-row">
        <view class="setting-copy">
          <text class="setting-title">自动候选数</text>
          <text class="setting-note">在空格里直接显示当前全部候选数。</text>
        </view>
        <switch :checked="prefs.autoCandidates" :color="switchColor" @change="onSettingChange('autoCandidates', $event)" />
      </view>
      <view class="setting-row">
        <view class="setting-copy">
          <text class="setting-title">自动清理笔记</text>
          <text class="setting-note">填入数字后，从其他格子的笔记里移除不可能的数字。</text>
        </view>
        <switch :checked="prefs.autoClean" :color="switchColor" @change="onSettingChange('autoClean', $event)" />
      </view>
      <view class="setting-row">
        <view class="setting-copy">
          <text class="setting-title">自动检查错误</text>
          <text class="setting-note">每次填入后立即标出与唯一解不符的数字。</text>
        </view>
        <switch :checked="prefs.autoCheck" :color="switchColor" @change="onSettingChange('autoCheck', $event)" />
      </view>
      <view class="setting-row">
        <view class="setting-copy">
          <text class="setting-title">挑战模式</text>
          <text class="setting-note">关闭提示、检查、答案和逐步推理，只保留手动推理。</text>
        </view>
        <switch :checked="prefs.challengeMode" :color="switchColor" @change="onSettingChange('challengeMode', $event)" />
      </view>
      <view class="setting-divider"></view>
      <view class="link-row" hover-class="is-pressed" @tap="openHelp">
        <text>玩法说明</text>
        <text class="link-arrow">›</text>
      </view>
      <text class="version-note">uni-app 版本 0.1.0</text>
    </BottomSheet>

    <BottomSheet
      :visible="sheets.hint"
      title="下一步提示"
      subtitle="提示会优先展示可解释的逻辑步骤。"
      kicker="NEXT MOVE"
      footer
      @close="sheets.hint = false"
    >
      <view class="hint-card" :class="{ 'is-warning': hint.isWarning }">
        <view class="hint-card-top">
          <text class="hint-summary">{{ hint.summary }}</text>
          <text class="hint-technique">{{ hint.technique }}</text>
        </view>
        <text class="hint-explanation">{{ hint.explanation }}</text>
      </view>
      <text class="hint-footnote">提示适用于当前盘面；每次填入会记入提示次数。</text>
      <template #footer>
        <view class="sheet-footer-row">
          <view class="ghost-button" hover-class="is-pressed" @tap="openWalkthroughFromHint">完整推理</view>
          <view
            class="primary-button sheet-submit"
            :class="{ 'is-disabled': hintApplyDisabled }"
            hover-class="is-pressed"
            @tap="applyHint"
          >{{ hint.applyLabel }}</view>
        </view>
      </template>
    </BottomSheet>

    <BottomSheet
      :visible="sheets.help"
      title="玩法说明"
      subtitle="标准数独、特殊规则与四种专项变体。"
      kicker="HOW TO PLAY"
      @close="sheets.help = false"
    >
      <view class="help-block">
        <text class="help-title">基本操作</text>
        <text class="help-text">先点选空格，再点数字填入。每个数字在行、列和普通 3×3 宫内都不能重复。</text>
        <text class="help-text">“笔记”模式下点数字可添加或移除候选笔记；开启“自动候选数”后会直接显示全部候选。</text>
        <text class="help-text">“规则范围”会高亮当前格在特殊规则或专项玩法下会互相影响的格子。</text>
      </view>
      <view class="help-block">
        <text class="help-title">可叠加规则</text>
        <view v-for="rule in specialRuleTiles" :key="rule.key" class="help-rule">
          <text class="help-rule-name">{{ rule.glyph }} · {{ rule.fullLabel }}</text>
          <text class="help-rule-desc">{{ rule.description }}</text>
        </view>
      </view>
      <view class="help-block">
        <text class="help-title">专项变体</text>
        <view v-for="variant in variantHelpTiles" :key="variant.key" class="help-rule">
          <text class="help-rule-name">{{ variant.label }}</text>
          <text class="help-rule-desc">{{ variant.description }}</text>
        </view>
        <text class="help-text">极限杀手不使用单格笼：单格笼的笼和直接等于该格答案，会变成额外的已知数。</text>
      </view>
      <view class="help-block">
        <text class="help-title">逐步推理</text>
        <text class="help-text">“系统标准解法”从原始题面开始；“当前确认盘面”使用当前已填且校验正确的数字继续推理。逻辑无法推进时会进入反证试探，并可以展开分支验证路径。</text>
      </view>
    </BottomSheet>

    <WalkthroughPanel
      :visible="walkthroughVisible"
      :walkthrough="walkthrough"
      :current-source="currentWalkthroughSource"
      :overlay="overlay"
      @close="closeWalkthrough"
      @source="changeWalkthroughSource"
    />

    <view v-if="generating" class="loading-mask">
      <view class="loading-card">
        <view class="spinner"></view>
        <text class="loading-title">{{ loadingTitle }}</text>
        <text class="loading-note">{{ loadingNote }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { onHide, onLoad } from '@dcloudio/uni-app';
import * as Game from '../../core/game-api.js';
import { buildVariantOverlay } from '../../core/overlay.js';
import SudokuBoard from '../../components/SudokuBoard.vue';
import BottomSheet from '../../components/BottomSheet.vue';
import WalkthroughPanel from '../../components/WalkthroughPanel.vue';

const STORAGE_GAME = 'sudoku-uniapp:game:v1';
const STORAGE_PREFS = 'sudoku-uniapp:prefs:v1';
const CELL_COUNT = 81;
const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const emptyMasks = () => new Array(CELL_COUNT).fill(0);

const VARIANT_SHORT = {
  windoku: '窗口',
  jigsaw: '锯齿',
  consecutive: '连续',
  killer: '杀手',
};

const standardTile = { key: 'standard', label: '标准', glyph: '▦', formula: '经典规则' };
const ruleTiles = [standardTile, ...Game.RULE_DEFINITIONS];
const specialRuleTiles = Game.RULE_DEFINITIONS;
const variantHelpTiles = Game.VARIANT_KEYS.map((key) => Game.VARIANT_DEFINITIONS[key]);
const variantTiles = [
  { key: '', label: '常规' },
  ...Game.VARIANT_KEYS.map((key) => ({ key, label: VARIANT_SHORT[key] })),
];
const difficultyOptions = Object.values(Game.DIFFICULTIES);

const prefs = reactive({
  darkMode: false,
  autoCandidates: false,
  autoClean: true,
  autoCheck: false,
  challengeMode: false,
  ruleScope: false,
});

function emptyGameState() {
  return {
    hasGame: false,
    puzzle: new Array(CELL_COUNT).fill(0),
    solution: new Array(CELL_COUNT).fill(0),
    rules: Game.normalizeRules({}),
    difficulty: 'medium',
    clues: 0,
    values: new Array(CELL_COUNT).fill(0),
    notes: new Array(CELL_COUNT).fill(0),
    selected: -1,
    history: [],
    future: [],
    revealed: false,
    solved: false,
    checked: false,
    notesMode: false,
    hints: 0,
    logicRating: 0,
    winAnnounced: false,
  };
}

const state = reactive(emptyGameState());
const ui = reactive({
  variant: '',
  rules: {
    diagonal: false,
    antiKnight: false,
    antiKing: false,
    nonConsecutive: false,
  },
  difficulty: 'medium',
});
const sheets = reactive({
  generator: false,
  settings: false,
  hint: false,
  help: false,
});
const generating = ref(false);
const generationError = ref('');
const switchColor = computed(() => (prefs.darkMode ? '#5bc8b7' : '#1e7267'));

const hint = reactive({
  summary: '',
  technique: '',
  explanation: '',
  placement: null,
  applyLabel: '直接填入一个数字',
  isWarning: false,
});
const walkthroughVisible = ref(false);
const walkthrough = ref(null);

/* ------------------------------------------------------------
   Computed presentation
   ------------------------------------------------------------ */

const modeTitle = computed(() => Game.getModeTitle(state.rules));
const difficultyLabel = computed(() => Game.difficultyMeta(state.difficulty).label);
const logicShort = computed(() => Game.LOGIC_SHORT_LABELS[state.logicRating] || '基础');
const statusLabel = computed(() => {
  if (state.revealed) return '答案已揭晓';
  if (state.solved) return '已完成';
  return '唯一解';
});
const hasVariantGame = computed(() => Boolean(state.rules.variant));
const hasRuleConditions = computed(() => Boolean(
  state.rules.variant || Game.activeRuleKeys(state.rules).length > 0,
));
const ruleScopeAvailable = computed(() => state.hasGame && hasRuleConditions.value);
const ruleScopeActive = computed(() => Boolean(prefs.ruleScope && ruleScopeAvailable.value));
const overlay = computed(() => buildVariantOverlay(state.rules));

const currentBoardProgress = computed(() => {
  let filled = 0;
  let wrong = 0;
  if (state.hasGame) {
    for (let index = 0; index < CELL_COUNT; index += 1) {
      if (state.puzzle[index] !== 0) continue;
      const value = state.values[index];
      if (value === 0) continue;
      filled += 1;
      if (value !== state.solution[index]) wrong += 1;
    }
  }
  return { filled, wrong };
});

const totalEditable = computed(() => Math.max(0, CELL_COUNT - state.clues));
const filledCount = computed(() => currentBoardProgress.value.filled);
const progressPercent = computed(() => {
  if (!state.hasGame || totalEditable.value === 0) return 0;
  return Math.round((filledCount.value / totalEditable.value) * 100);
});

const conflictSet = computed(() => {
  if (!state.hasGame) return new Set();
  try {
    return Game.getConflicts(state.values, state.rules);
  } catch (error) {
    return new Set();
  }
});
const conflictCount = computed(() => conflictSet.value.size);

const wrongSet = computed(() => {
  const wrong = new Set();
  if (!state.hasGame || state.revealed || state.solved || prefs.challengeMode) return wrong;
  if (!prefs.autoCheck && !state.checked) return wrong;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (state.puzzle[index] !== 0) continue;
    const value = state.values[index];
    if (value !== 0 && value !== state.solution[index]) wrong.add(index);
  }
  return wrong;
});
const wrongCount = computed(() => wrongSet.value.size);

const selectedValue = computed(() => (
  state.selected >= 0 && state.hasGame ? state.values[state.selected] : 0
));

const relatedSet = computed(() => {
  const related = new Set();
  if (!state.hasGame || state.selected < 0) return related;
  const selected = state.selected;
  if (hasVariantGame.value) {
    for (const peer of Game.getRulePeers(selected, state.rules)) related.add(peer);
    return related;
  }
  const row = Math.floor(selected / 9);
  const col = selected % 9;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (index === selected) continue;
    if (Math.floor(index / 9) === row || index % 9 === col || (
      Math.floor(index / 27) === Math.floor(selected / 27)
      && Math.floor((index % 9) / 3) === Math.floor(col / 3)
    )) related.add(index);
  }
  return related;
});

const rulePeerSet = computed(() => {
  const peers = new Set();
  if (!state.hasGame || state.selected < 0 || !ruleScopeActive.value) return peers;
  try {
    for (const peer of Game.getRulePeers(state.selected, state.rules)) peers.add(peer);
  } catch (error) {
    // Keep the rest of the board usable if a custom rule combination rejects a peer query.
  }
  return peers;
});

const sameDigitSet = computed(() => {
  const same = new Set();
  if (!state.hasGame || state.selected < 0 || selectedValue.value === 0) return same;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (index !== state.selected && state.values[index] === selectedValue.value) same.add(index);
  }
  return same;
});

const cellClasses = computed(() => {
  const classes = new Array(CELL_COUNT).fill('');
  for (let index = 0; index < CELL_COUNT; index += 1) {
    const parts = [];
    if (state.puzzle[index] !== 0) parts.push('is-given');
    else if (state.values[index] !== 0) parts.push('is-user');
    if (index === state.selected) parts.push('is-selected');
    else {
      if (relatedSet.value.has(index)) parts.push('is-related');
      if (sameDigitSet.value.has(index)) parts.push('is-same');
    }
    if (rulePeerSet.value.has(index)) parts.push('is-rule-peer');
    if (!hasVariantGame.value && state.rules.diagonal) {
      const row = Math.floor(index / 9);
      const col = index % 9;
      if (row === col || row + col === 8) parts.push('is-diagonal');
    }
    if (wrongSet.value.has(index)) parts.push('is-wrong');
    if (conflictSet.value.has(index)) parts.push('is-conflict');
    classes[index] = parts.join(' ');
  }
  return classes;
});

const autoMasks = computed(() => {
  if (!state.hasGame || !prefs.autoCandidates) return null;
  try {
    return Game.getCandidates(state.values, state.rules);
  } catch (error) {
    return null;
  }
});

const displayMasks = computed(() => {
  const masks = new Array(CELL_COUNT).fill(0);
  if (!state.hasGame) return masks;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (state.values[index] !== 0) continue;
    masks[index] = prefs.autoCandidates
      ? (autoMasks.value ? autoMasks.value[index] || 0 : 0)
      : state.notes[index] || 0;
  }
  return masks;
});

const valueCounts = computed(() => {
  const counts = new Array(10).fill(0);
  if (state.hasGame) {
    for (const value of state.values) {
      if (value > 0 && value < 10) counts[value] += 1;
    }
  }
  return counts;
});

function remainingCount(digit) {
  return Math.max(0, 9 - (valueCounts.value[digit] || 0));
}

const selectedEditable = computed(() => (
  state.hasGame
  && !generating.value
  && !state.revealed
  && !state.solved
  && state.selected >= 0
  && state.puzzle[state.selected] === 0
));

const canInput = computed(() => state.hasGame && !generating.value && !state.revealed && !state.solved);
const canUndo = computed(() => state.hasGame && state.history.length > 0 && !state.revealed);
const canRedo = computed(() => state.hasGame && state.future.length > 0 && !state.revealed);
const canToggleNotes = computed(() => canInput.value);
const canErase = computed(() => selectedEditable.value);
const hintDisabled = computed(() => !canInput.value || prefs.challengeMode);
const checkDisabled = computed(() => !canInput.value || prefs.challengeMode);
const walkthroughDisabled = computed(() => !state.hasGame || generating.value || prefs.challengeMode);
const answerDisabled = computed(() => !canInput.value || prefs.challengeMode);
const hintApplyDisabled = computed(() => !state.hasGame || state.revealed);

const currentWalkthroughSource = computed(() => {
  if (!state.hasGame) {
    return { available: false, reason: '当前没有对局。', progress: 0 };
  }
  const info = currentBoardProgress.value;
  if (state.revealed) {
    return {
      available: false,
      reason: '当前盘面已经揭晓答案，请使用系统标准解法。',
      progress: info.filled,
    };
  }
  if (state.solved) {
    return {
      available: false,
      reason: '当前盘面已经完成，请使用系统标准解法。',
      progress: info.filled,
    };
  }
  if (info.wrong > 0) {
    return {
      available: false,
      reason: `当前有 ${info.wrong} 个数字与唯一解不符，请先修正。`,
      progress: info.filled,
    };
  }
  return {
    available: true,
    reason: info.filled > 0
      ? '使用当前确认盘面中已校验正确的填写，从这里继续推理。'
      : '当前确认盘面还没有手动填写，等同于系统标准解法。',
    progress: info.filled,
  };
});

const loadingTitle = computed(() => (state.hasGame ? '正在生成新题' : '正在准备谜题'));
const loadingNote = '正在构造满足全部规则的题目，首次生成可能需要几秒。';

/* ------------------------------------------------------------
   UI selection helpers
   ------------------------------------------------------------ */

const uiNormalizedRules = computed(() => {
  if (ui.variant) return Game.normalizeRules({ variant: ui.variant });
  return Game.normalizeRules(ui.rules);
});
const uiTargetClues = computed(() => Game.targetCluesFor(ui.difficulty, uiNormalizedRules.value));

function uiRuleSelected(key) {
  if (key === 'standard') return !ui.variant && Game.activeRuleKeys(Game.normalizeRules(ui.rules)).length === 0;
  return !ui.variant && Boolean(ui.rules[key]);
}

function uiRuleDisabled(key) {
  if (ui.variant) return true;
  if (key === 'standard') return false;
  if (ui.rules[key]) return false;
  try {
    return !Game.canToggleRule(Game.normalizeRules(ui.rules), key);
  } catch (error) {
    return true;
  }
}

function selectVariant(key) {
  if (key === ui.variant) return;
  ui.variant = key;
  if (key) {
    for (const ruleKey of Game.RULE_KEYS) ui.rules[ruleKey] = false;
  }
}

function toggleRule(key) {
  if (ui.variant) return;
  if (key === 'standard') {
    for (const ruleKey of Game.RULE_KEYS) ui.rules[ruleKey] = false;
    return;
  }
  if (ui.rules[key]) {
    ui.rules[key] = false;
    return;
  }
  let allowed = false;
  try {
    allowed = Game.canToggleRule(Game.normalizeRules(ui.rules), key);
  } catch (error) {
    allowed = false;
  }
  if (!allowed) {
    toast('对角线最多再叠加一种特殊规则。');
    return;
  }
  ui.rules[key] = true;
}

function selectDifficulty(key) {
  if (Game.DIFFICULTIES[key]) ui.difficulty = key;
}

function buildUiRules() {
  if (ui.variant) return Game.normalizeRules({ variant: ui.variant });
  return Game.normalizeRules(ui.rules);
}

function syncUiFromGame() {
  if (!state.hasGame) return;
  ui.variant = state.rules.variant || '';
  for (const key of Game.RULE_KEYS) ui.rules[key] = Boolean(state.rules[key]);
  ui.difficulty = state.difficulty;
}

/* ------------------------------------------------------------
   Toast, lifecycle and persistence
   ------------------------------------------------------------ */

function toast(title, duration = 2200) {
  try {
    uni.showToast({ title, icon: 'none', duration });
  } catch (error) {
    // Storage/UI APIs can be unavailable in a bare H5 embed.
  }
}

function persistPrefs() {
  try {
    uni.setStorageSync(STORAGE_PREFS, { ...prefs });
  } catch (error) {
    // Ignore quota / privacy mode failures.
  }
}

function loadPrefs() {
  try {
    const saved = uni.getStorageSync(STORAGE_PREFS);
    if (saved && typeof saved === 'object') {
      for (const key of Object.keys(prefs)) {
        if (typeof saved[key] === 'boolean') prefs[key] = saved[key];
      }
    }
  } catch (error) {
    // Use defaults.
  }
}

function applyWindowTheme() {
  const dark = prefs.darkMode;
  const background = dark ? '#14181b' : '#f3eee3';
  try {
    uni.setBackgroundColor({
      backgroundColor: background,
      backgroundColorTop: background,
      backgroundColorBottom: background,
    });
  } catch (error) {
    // H5 may not need this API.
  }
  try {
    uni.setNavigationBarColor({
      frontColor: '#ffffff',
      backgroundColor: dark ? '#14181b' : '#1f2a30',
      animation: { duration: 0, timingFunc: 'linear' },
    });
  } catch (error) {
    // Navigation bar color is only a decorative enhancement.
  }
}

function saveGame() {
  if (!state.hasGame) {
    try {
      uni.removeStorageSync(STORAGE_GAME);
    } catch (error) {
      // ignore
    }
    return;
  }
  try {
    uni.setStorageSync(STORAGE_GAME, {
      puzzle: state.puzzle,
      solution: state.solution,
      rules: state.rules,
      difficulty: state.difficulty,
      clues: state.clues,
      values: state.values,
      notes: state.notes,
      revealed: state.revealed,
      solved: state.solved,
      hints: state.hints,
      logicRating: state.logicRating,
    });
  } catch (error) {
    // Ignore storage failures.
  }
}

function isArrayOfLength(value, length) {
  return Array.isArray(value) && value.length === length;
}

function loadGame() {
  let saved;
  try {
    saved = uni.getStorageSync(STORAGE_GAME);
  } catch (error) {
    return false;
  }
  if (!saved || !isArrayOfLength(saved.puzzle, CELL_COUNT) || !isArrayOfLength(saved.solution, CELL_COUNT)) {
    return false;
  }
  let rules;
  try {
    rules = Game.normalizeRules(saved.rules || {});
  } catch (error) {
    return false;
  }
  if (!Game.isRuleCombinationValid(rules)) return false;
  if (!isArrayOfLength(saved.values, CELL_COUNT)) return false;
  state.hasGame = true;
  state.puzzle = saved.puzzle.map((value) => Number(value) || 0);
  state.solution = saved.solution.map((value) => Number(value) || 0);
  state.rules = rules;
  state.difficulty = Game.DIFFICULTIES[saved.difficulty] ? saved.difficulty : 'medium';
  state.clues = Number.isInteger(saved.clues)
    ? saved.clues
    : state.puzzle.filter((value) => value !== 0).length;
  state.values = saved.values.map((value) => Number(value) || 0);
  state.notes = isArrayOfLength(saved.notes, CELL_COUNT)
    ? saved.notes.map((value) => Number(value) || 0)
    : new Array(CELL_COUNT).fill(0);
  state.selected = -1;
  state.history = [];
  state.future = [];
  state.revealed = Boolean(saved.revealed);
  state.checked = false;
  state.notesMode = false;
  state.hints = Number.isInteger(saved.hints) ? saved.hints : 0;
  state.logicRating = Number.isInteger(saved.logicRating)
    ? saved.logicRating
    : Game.rateLogic(state.puzzle, state.rules);
  state.solved = !state.revealed && Game.isSolved(state.values, state.rules);
  state.winAnnounced = state.solved;
  return true;
}

function updateSolved(announce) {
  if (!state.hasGame || state.revealed) {
    state.solved = false;
    return;
  }
  const solved = Game.isSolved(state.values, state.rules);
  state.solved = solved;
  if (solved && !state.winAnnounced) {
    state.winAnnounced = true;
    if (announce !== false) {
      setTimeout(showWinDialog, 220);
    }
  }
}

function showWinDialog() {
  try {
    uni.showModal({
      title: '数独完成',
      content: '全部数字都正确。要再来一题吗？',
      confirmText: '再来一题',
      cancelText: '留在此题',
      success: (result) => {
        if (result.confirm) quickNewGame();
      },
    });
  } catch (error) {
    // Ignore modal failures on minimal runtimes.
  }
}

function closeSheets() {
  sheets.generator = false;
  sheets.settings = false;
  sheets.hint = false;
  sheets.help = false;
}

function openGenerator() {
  syncUiFromGame();
  closeSheets();
  sheets.generator = true;
}

function openSettings() {
  closeSheets();
  sheets.settings = true;
}

function openHelp() {
  closeSheets();
  sheets.help = true;
}

function onSettingChange(key, event) {
  const value = Boolean(event && event.detail && event.detail.value);
  if (!Object.prototype.hasOwnProperty.call(prefs, key)) return;
  prefs[key] = value;
  if (key === 'autoCandidates' && value) state.notesMode = false;
  if (key === 'challengeMode' && value) {
    state.checked = false;
  }
  if (key === 'darkMode') applyWindowTheme();
  persistPrefs();
}

/* ------------------------------------------------------------
   Generation
   ------------------------------------------------------------ */

function applyResult(result) {
  const rules = Game.normalizeRules(result.rules || {});
  state.hasGame = true;
  state.puzzle = result.puzzle.slice();
  state.solution = result.solution.slice();
  state.rules = rules;
  state.difficulty = Game.DIFFICULTIES[result.difficulty] ? result.difficulty : 'medium';
  state.clues = Number.isInteger(result.clues)
    ? result.clues
    : state.puzzle.filter((value) => value !== 0).length;
  state.values = result.puzzle.slice();
  state.notes = new Array(CELL_COUNT).fill(0);
  state.selected = -1;
  state.history = [];
  state.future = [];
  state.revealed = false;
  state.solved = false;
  state.checked = false;
  state.notesMode = false;
  state.hints = 0;
  state.logicRating = Game.rateLogic(state.puzzle, state.rules);
  state.winAnnounced = false;
  ui.variant = rules.variant || '';
  for (const key of Game.RULE_KEYS) ui.rules[key] = Boolean(rules[key]);
  ui.difficulty = state.difficulty;
  generationError.value = '';
  saveGame();
  persistPrefs();
}

function runGeneration(rules, difficulty, options) {
  if (generating.value) return;
  const opts = options || {};
  let normalizedRules;
  try {
    normalizedRules = Game.normalizeRules(rules);
  } catch (error) {
    toast('当前规则组合无效。');
    return;
  }
  if (!Game.isRuleCombinationValid(normalizedRules)) {
    toast('对角线最多再叠加一种特殊规则。');
    return;
  }
  closeSheets();
  generating.value = true;
  generationError.value = '';
  nextTick(() => {
    setTimeout(() => {
      let result = null;
      let error = null;
      try {
        result = Game.generatePuzzle({ rules: normalizedRules, difficulty });
      } catch (caught) {
        error = caught;
      }
      if (!result) {
        generating.value = false;
        generationError.value = `生成失败：${(error && error.message) || '请稍后重试。'}`;
        if (!opts.initial) toast(generationError.value, 3200);
        return;
      }
      try {
        applyResult(result);
        generating.value = false;
        if (!opts.initial) {
          toast(`新题已生成 · ${Game.difficultyMeta(result.difficulty).label} · ${result.clues} 个已知数`);
        }
      } catch (caught) {
        generating.value = false;
        generationError.value = '题目载入失败，请重试。';
        toast(generationError.value, 3200);
      }
    }, 70);
  });
}

function generateFromUi() {
  if (generating.value) return;
  const rules = buildUiRules();
  runGeneration(rules, ui.difficulty);
}

function quickNewGame() {
  if (generating.value) return;
  if (!state.hasGame) {
    openGenerator();
    return;
  }
  runGeneration(state.rules, state.difficulty);
}

/* ------------------------------------------------------------
   Board interaction
   ------------------------------------------------------------ */

function selectCell(index) {
  if (!state.hasGame || generating.value) return;
  state.selected = index;
}

function snapshot() {
  return { values: state.values.slice(), notes: state.notes.slice() };
}

function pushSnapshot(before) {
  state.history.push(before || snapshot());
  if (state.history.length > 80) state.history.shift();
  state.future = [];
}

function addHistory() {
  pushSnapshot(snapshot());
}

function placeValue(index, digit, options) {
  if (!state.hasGame || state.revealed) return;
  const opts = options || {};
  addHistory();
  state.values[index] = digit;
  state.notes[index] = 0;
  if (prefs.autoClean) {
    try {
      Game.pruneNotes(state.notes, state.values, state.rules, [{ index, digit }]);
    } catch (error) {
      // Keep editing available if a custom rule cannot be pruned.
    }
  }
  if (opts.hints) state.hints += 1;
  if (opts.select) state.selected = index;
  updateSolved(opts.announce !== false);
  saveGame();
}

function inputDigit(digit) {
  if (!state.hasGame || generating.value || state.revealed || state.solved) return;
  if (state.selected < 0) {
    toast('先选择一个空格。');
    return;
  }
  if (state.puzzle[state.selected] !== 0) {
    toast('已知数字不能修改。');
    return;
  }
  if (state.notesMode) {
    if (state.values[state.selected] !== 0) {
      toast('笔记模式下请选择空格。');
      return;
    }
    addHistory();
    state.notes[state.selected] ^= 1 << (digit - 1);
    saveGame();
    return;
  }
  if (state.values[state.selected] === digit) return;
  placeValue(state.selected, digit);
}

function eraseSelected() {
  if (!selectedEditable.value) return;
  const index = state.selected;
  if (state.values[index] === 0 && state.notes[index] === 0) return;
  addHistory();
  state.values[index] = 0;
  state.notes[index] = 0;
  updateSolved(false);
  saveGame();
}

function toggleNotesMode() {
  if (!canInput.value) return;
  state.notesMode = !state.notesMode;
  if (state.notesMode && prefs.autoCandidates) {
    prefs.autoCandidates = false;
    persistPrefs();
  }
}

function toggleAutoCandidates() {
  if (!state.hasGame || generating.value) return;
  prefs.autoCandidates = !prefs.autoCandidates;
  if (prefs.autoCandidates) state.notesMode = false;
  persistPrefs();
}

function toggleRuleScope() {
  if (!ruleScopeAvailable.value) return;
  prefs.ruleScope = !prefs.ruleScope;
  persistPrefs();
}

function undo() {
  if (!canUndo.value) return;
  state.future.push(snapshot());
  const previous = state.history.pop();
  state.values = previous.values.slice();
  state.notes = previous.notes.slice();
  state.revealed = false;
  updateSolved(false);
  saveGame();
}

function redo() {
  if (!canRedo.value) return;
  state.history.push(snapshot());
  const next = state.future.pop();
  state.values = next.values.slice();
  state.notes = next.notes.slice();
  state.revealed = false;
  updateSolved(false);
  saveGame();
}

/* ------------------------------------------------------------
   Check, hint, answer
   ------------------------------------------------------------ */

function checkBoard() {
  if (!canInput.value || prefs.challengeMode) return;
  state.checked = true;
  const wrong = wrongSet.value.size;
  const conflicts = conflictSet.value.size;
  const remaining = Math.max(0, totalEditable.value - filledCount.value);
  if (wrong || conflicts) {
    const parts = [];
    if (wrong) parts.push(`${wrong} 个数字与答案不符`);
    if (conflicts) parts.push(`${conflicts} 个格子违反规则`);
    toast(`检查结果：${parts.join('，')}。`, 3600);
    return;
  }
  if (remaining === 0) {
    toast('全部正确，恭喜完成！', 2600);
  } else {
    toast(`目前填写全部正确，还剩 ${remaining} 格。`, 2800);
  }
}

function directHintTarget() {
  if (!state.hasGame) return -1;
  const selected = state.selected;
  if (selected >= 0 && state.puzzle[selected] === 0) {
    const value = state.values[selected];
    if (value === 0 || value !== state.solution[selected]) return selected;
  }
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (state.puzzle[index] === 0 && state.values[index] === 0) return index;
  }
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (state.puzzle[index] === 0 && state.values[index] !== state.solution[index]) return index;
  }
  return -1;
}

function computeHint() {
  hint.summary = '下一步逻辑';
  hint.technique = '技巧分析';
  hint.explanation = '';
  hint.placement = null;
  hint.applyLabel = '直接填入一个数字';
  hint.isWarning = false;
  const wrong = currentBoardProgress.value.wrong;
  if (wrong > 0) {
    hint.summary = '盘面提醒';
    hint.technique = '有错误填写';
    hint.explanation = `当前有 ${wrong} 个数字与唯一解不符，逻辑推导可能不可靠。建议先检查并修正，或直接填入一个数字。`;
    hint.isWarning = true;
  } else {
    let next = null;
    try {
      next = Game.findHintStep(state.values, state.rules, { maxLevel: 3 });
    } catch (error) {
      next = null;
    }
    if (next && next.contradiction) {
      hint.technique = '盘面冲突';
      hint.explanation = next.message || '当前盘面存在矛盾，请先修正。';
      hint.isWarning = true;
    } else if (next && next.solved) {
      hint.summary = '已完成';
      hint.technique = '已完成';
      hint.explanation = '题目已经完成。';
    } else if (next && next.step) {
      const step = next.step;
      hint.summary = `等级 ${step.level} · ${Game.LOGIC_LEVEL_LABELS[step.level]}`;
      hint.technique = step.name;
      hint.explanation = step.message;
      if (step.kind === 'placement' && step.placements && step.placements.length) {
        hint.placement = { ...step.placements[0] };
      }
    } else {
      let direct = null;
      if (hasVariantGame.value) {
        try {
          direct = Game.findDirectHint(state.values, state.puzzle, state.solution, state.rules);
        } catch (error) {
          direct = null;
        }
      }
      if (direct) {
        hint.summary = '进阶玩法';
        hint.technique = '直接提示';
        hint.explanation = `当前逻辑技巧无法继续推进。在当前玩法下，${Game.cellName(direct.index)} 可以确定为 ${direct.digit}。`;
        hint.placement = { ...direct };
      } else {
        hint.technique = '暂无可推进步骤';
        hint.explanation = next && next.message
          ? next.message
          : '目前这些技巧无法继续推进，可能需要更高级技巧或试探。';
      }
    }
  }
  if (hint.placement) {
    hint.applyLabel = `填入 ${Game.cellName(hint.placement.index)} = ${hint.placement.digit}`;
  }
}

function openHint() {
  if (hintDisabled.value) return;
  computeHint();
  closeSheets();
  sheets.hint = true;
}

function applyHint() {
  if (generating.value || !state.hasGame || state.revealed) return;
  const placement = hint.placement;
  sheets.hint = false;
  if (
    placement
    && state.puzzle[placement.index] === 0
    && state.values[placement.index] === 0
  ) {
    placeValue(placement.index, placement.digit, { hints: true, select: true });
    toast('已填入一个正确的数字。', 2000);
    return;
  }
  const target = directHintTarget();
  if (target < 0) {
    toast('当前没有可以填入的格子。', 2200);
    return;
  }
  placeValue(target, state.solution[target], { hints: true, select: true });
  toast('已直接填入一个正确的数字。', 2000);
}

function confirmReveal() {
  if (answerDisabled.value) return;
  try {
    uni.showModal({
      title: '揭晓答案',
      content: '会填入完整答案并结束本次作答。',
      confirmText: '揭晓答案',
      cancelText: '继续作答',
      success: (result) => {
        if (result.confirm) revealAnswer();
      },
    });
  } catch (error) {
    revealAnswer();
  }
}

function revealAnswer() {
  if (!state.hasGame || state.revealed || state.solved) return;
  state.values = state.solution.slice();
  state.notes = new Array(CELL_COUNT).fill(0);
  state.history = [];
  state.future = [];
  state.revealed = true;
  state.solved = false;
  state.checked = false;
  state.notesMode = false;
  state.winAnnounced = true;
  saveGame();
  toast('已显示完整答案。', 2200);
}

/* ------------------------------------------------------------
   Walkthrough
   ------------------------------------------------------------ */

function buildWalkthroughState(sourceMode) {
  if (!state.hasGame) return null;
  const current = currentWalkthroughSource.value;
  if (sourceMode === 'current' && !current.available) return null;
  const initial = sourceMode === 'current' ? state.values.slice() : state.puzzle.slice();
  let result;
  try {
    result = Game.buildWalkthrough(initial, state.rules, {
      maxLevel: 3,
      allowTrials: true,
      branchProofs: true,
    });
  } catch (error) {
    return null;
  }
  if (!result || !Array.isArray(result.steps)) return null;
  const finalValues = initial.slice();
  for (const step of result.steps) {
    for (const placement of step.placements || []) {
      finalValues[placement.index] = placement.digit;
    }
  }
  const fillCount = sourceMode === 'current' ? current.progress : 0;
  const startLabel = sourceMode === 'current'
    ? `从当前确认盘面开始${fillCount > 0 ? `（已填 ${fillCount} 格）` : '（尚未手动填写）'}`
    : '从系统标准解法（原始题面）开始';
  return {
    ...result,
    initial,
    givens: state.puzzle.slice(),
    finalValues,
    sourceMode,
    context: `${modeTitle.value} · ${difficultyLabel.value} · ${startLabel}${hasVariantGame.value ? ' · 专项逻辑推理' : ''}`,
  };
}

function openWalkthrough() {
  if (walkthroughDisabled.value) return;
  const source = currentWalkthroughSource.value;
  const sourceMode = source.available && source.progress > 0 ? 'current' : 'original';
  const built = buildWalkthroughState(sourceMode);
  if (!built) {
    toast('暂时无法生成逐步推理。', 2600);
    return;
  }
  closeSheets();
  walkthrough.value = built;
  walkthroughVisible.value = true;
}

function openWalkthroughFromHint() {
  sheets.hint = false;
  openWalkthrough();
}

function closeWalkthrough() {
  walkthroughVisible.value = false;
  walkthrough.value = null;
}

function changeWalkthroughSource(mode) {
  const built = buildWalkthroughState(mode);
  if (!built) {
    toast(mode === 'current' ? currentWalkthroughSource.value.reason : '无法生成这个模式的推理。', 2600);
    return;
  }
  walkthrough.value = built;
}

/* ------------------------------------------------------------
   Lifecycle
   ------------------------------------------------------------ */

watch(() => prefs.darkMode, applyWindowTheme);

onLoad(() => {
  loadPrefs();
  applyWindowTheme();
  if (loadGame()) {
    syncUiFromGame();
  } else {
    runGeneration(Game.normalizeRules({}), 'medium', { initial: true });
  }
});

onHide(() => {
  saveGame();
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--paper);
}

.page-inner {
  width: 100%;
  max-width: 520px;
  margin: 0 auto;
  padding: 24rpx 24rpx calc(56rpx + env(safe-area-inset-bottom));
}

.panel {
  border: 1rpx solid var(--line);
  border-radius: 28rpx;
  background: var(--panel);
  box-shadow: 0 8rpx 28rpx rgba(38, 29, 18, 0.06);
}

.board-panel {
  padding: 26rpx 26rpx 22rpx;
}

.hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.hero-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.eyebrow,
.play-eyebrow {
  color: var(--accent);
  font-size: 20rpx;
  font-weight: 800;
  letter-spacing: 3rpx;
  line-height: 1.4;
}

.mode-title {
  margin-top: 4rpx;
  color: var(--ink);
  font-size: 46rpx;
  font-weight: 800;
  line-height: 1.2;
}

.meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx 14rpx;
  margin-top: 10rpx;
}

.meta-badge {
  padding: 5rpx 14rpx;
  border-radius: 999rpx;
  color: #fffaf3;
  font-size: 20rpx;
  font-weight: 700;
  background: var(--ink);
}

.theme-dark .meta-badge {
  color: #1a2125;
}

.meta-text {
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.45;
}

.meta-status {
  color: var(--teal-deep);
  font-weight: 700;
}

.meta-challenge {
  color: var(--warning);
  font-weight: 700;
}

.hero-actions {
  display: flex;
  flex: none;
  gap: 8rpx;
}

.small-action {
  padding: 10rpx 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 999rpx;
  color: var(--ink-soft);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.2;
  background: var(--panel-strong);
}

.board-area {
  margin-top: 20rpx;
}

.board-footer {
  margin-top: 18rpx;
}

.progress-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.progress-label,
.progress-percent {
  color: var(--muted);
  font-size: 21rpx;
}

.progress-track {
  height: 8rpx;
  margin-top: 8rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: var(--line);
}

.progress-bar {
  height: 100%;
  border-radius: inherit;
  background: var(--teal);
}

.board-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
  margin-top: 16rpx;
}

.mini-action {
  padding: 10rpx 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  color: var(--ink-soft);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.2;
  background: var(--panel-strong);
}

.mini-action.is-active {
  border-color: rgba(91, 200, 183, 0.58);
  color: var(--teal-deep);
  background: rgba(91, 200, 183, 0.16);
}

.mini-action.is-disabled {
  opacity: 0.36;
}

.board-alert {
  margin-left: auto;
  color: var(--danger);
  font-size: 21rpx;
  font-weight: 700;
}

.play-panel {
  margin-top: 22rpx;
  padding: 26rpx;
}

.play-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}

.play-title {
  display: block;
  margin-top: 2rpx;
  font-size: 38rpx;
  font-weight: 800;
  line-height: 1.25;
}

.tool-row {
  display: flex;
  justify-content: space-between;
  gap: 10rpx;
  margin-top: 20rpx;
}

.tool-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 94rpx;
  flex: 1;
  padding: 8rpx 4rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  color: var(--ink-soft);
  font-size: 20rpx;
  font-weight: 700;
  background: var(--panel-strong);
}

.tool-button.is-active {
  border-color: rgba(91, 200, 183, 0.55);
  color: var(--teal-deep);
  background: var(--teal-soft);
}

.tool-button.is-disabled,
.action-button.is-disabled,
.number-button.is-disabled,
.primary-button.is-disabled {
  opacity: 0.36;
}

.tool-icon {
  margin-bottom: 4rpx;
  font-size: 32rpx;
  line-height: 1;
}

.numpad {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  margin-top: 20rpx;
}

.number-button {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: calc(33.333% - 6rpx);
  height: 94rpx;
  margin-bottom: 10rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  color: var(--ink);
  background: var(--panel-strong);
}

.numpad.is-notes .number-button {
  color: var(--teal-deep);
  background: var(--teal-soft);
}

.number-value {
  font-family: Cambria, "Songti SC", "SimSun", Georgia, serif;
  font-size: 44rpx;
  font-weight: 700;
  line-height: 1;
}

.number-count {
  position: absolute;
  right: 12rpx;
  bottom: 8rpx;
  color: var(--muted);
  font-size: 18rpx;
  line-height: 1;
}

.action-row {
  display: flex;
  justify-content: space-between;
  gap: 10rpx;
  margin-top: 8rpx;
}

.action-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 74rpx;
  flex: 1;
  padding: 0 4rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  color: var(--ink-2);
  font-size: 22rpx;
  font-weight: 700;
  background: var(--panel-strong);
}

.action-button.is-danger {
  color: var(--accent-deep);
}

.play-tip {
  margin-top: 18rpx;
  padding: 16rpx 18rpx;
  border-radius: 14rpx;
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.55;
  background: var(--panel-soft);
}

.sheet-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.target-copy {
  color: var(--muted);
  font-size: 22rpx;
  line-height: 1.5;
}

.primary-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 74rpx;
  padding: 0 30rpx;
  border: 0;
  border-radius: 16rpx;
  color: #fffaf3;
  font-size: 26rpx;
  font-weight: 800;
  background: var(--accent);
  box-shadow: 0 8rpx 18rpx rgba(173, 73, 52, 0.2);
}

.sheet-submit {
  min-width: 250rpx;
  min-height: 76rpx;
  font-size: 26rpx;
}

.ghost-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 74rpx;
  padding: 0 24rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  color: var(--ink-soft);
  font-size: 23rpx;
  font-weight: 700;
  background: var(--panel-strong);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 100rpx 30rpx 80rpx;
  text-align: center;
}

.empty-kicker {
  color: var(--accent);
  font-size: 20rpx;
  font-weight: 800;
  letter-spacing: 4rpx;
}

.empty-title {
  margin-top: 18rpx;
  color: var(--ink);
  font-size: 44rpx;
  font-weight: 800;
}

.empty-copy {
  margin-top: 14rpx;
  color: var(--muted);
  font-size: 24rpx;
  line-height: 1.6;
}

.empty-state .primary-button {
  margin-top: 30rpx;
}

.page-footer {
  display: block;
  margin-top: 30rpx;
  color: var(--muted-2);
  font-size: 19rpx;
  letter-spacing: 2rpx;
  text-align: center;
}

/* Selector sheet */

.selector-section {
  margin-bottom: 28rpx;
}

.selector-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 12rpx;
}

.selector-label {
  color: var(--ink);
  font-size: 25rpx;
  font-weight: 800;
}

.selector-hint {
  color: var(--muted);
  font-size: 20rpx;
}

.chip-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.chip {
  padding: 12rpx 24rpx;
  border: 1rpx solid var(--line);
  border-radius: 999rpx;
  color: var(--ink-soft);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.2;
  background: var(--panel-strong);
}

.chip.is-active {
  border-color: rgba(30, 114, 103, 0.45);
  color: var(--teal-deep);
  background: var(--teal-soft);
}

.difficulty-wrap .chip {
  flex: 1 1 28%;
  text-align: center;
}

.rule-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12rpx 0;
}

.rule-tile {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12rpx;
  width: calc(50% - 6rpx);
  min-height: 104rpx;
  padding: 14rpx;
  border: 1rpx solid var(--line);
  border-radius: 18rpx;
  background: var(--panel-strong);
}

.rule-tile.is-active {
  border-color: rgba(173, 73, 52, 0.48);
  background: var(--accent-tint);
}

.rule-tile.is-disabled {
  opacity: 0.38;
}

.rule-glyph {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 50rpx;
  height: 50rpx;
  flex: none;
  border-radius: 14rpx;
  color: var(--ink-2);
  background: var(--panel-soft);
  font-family: Cambria, "Songti SC", serif;
  font-size: 29rpx;
  font-weight: 700;
}

.rule-tile.is-active .rule-glyph {
  color: var(--accent-deep);
  background: var(--accent-soft);
}

.rule-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.rule-label {
  color: var(--ink);
  font-size: 23rpx;
  font-weight: 800;
  line-height: 1.3;
}

.rule-formula {
  margin-top: 3rpx;
  color: var(--muted);
  font-size: 18rpx;
  line-height: 1.35;
}

.rule-check {
  position: absolute;
  top: 8rpx;
  right: 10rpx;
  color: var(--accent);
  font-size: 22rpx;
  font-weight: 800;
}

.rule-note {
  display: block;
  margin-top: 12rpx;
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.5;
}

/* Settings */

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  padding: 22rpx 0;
  border-bottom: 1rpx solid var(--line);
}

.setting-row:last-of-type {
  border-bottom: 0;
}

.setting-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.setting-title {
  color: var(--ink);
  font-size: 25rpx;
  font-weight: 800;
}

.setting-note {
  margin-top: 5rpx;
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.5;
}

.setting-divider {
  height: 1rpx;
  margin: 8rpx 0 0;
  background: var(--line);
}

.link-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 26rpx 0 8rpx;
  color: var(--ink);
  font-size: 26rpx;
  font-weight: 700;
}

.link-arrow {
  color: var(--accent);
  font-size: 38rpx;
  line-height: 1;
}

.version-note {
  display: block;
  margin-top: 18rpx;
  color: var(--muted-2);
  font-size: 20rpx;
  text-align: center;
}

/* Hint */

.hint-card {
  padding: 24rpx;
  border: 1rpx solid var(--line);
  border-radius: 18rpx;
  background: linear-gradient(135deg, var(--panel), var(--panel-soft));
}

.hint-card.is-warning {
  border-color: rgba(173, 73, 52, 0.35);
  background: linear-gradient(135deg, var(--panel), var(--accent-tint));
}

.hint-card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
}

.hint-summary {
  padding: 5rpx 14rpx;
  border-radius: 999rpx;
  color: var(--accent-deep);
  font-size: 20rpx;
  font-weight: 700;
  background: var(--accent-soft);
}

.hint-technique {
  color: var(--ink);
  font-size: 26rpx;
  font-weight: 800;
}

.hint-explanation {
  display: block;
  margin-top: 16rpx;
  color: var(--ink-2);
  font-size: 25rpx;
  line-height: 1.65;
}

.hint-footnote {
  display: block;
  margin-top: 18rpx;
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.55;
}

/* Help */

.help-block {
  margin-bottom: 28rpx;
}

.help-title {
  display: block;
  color: var(--ink);
  font-size: 27rpx;
  font-weight: 800;
}

.help-text {
  display: block;
  margin-top: 8rpx;
  color: var(--ink-2);
  font-size: 23rpx;
  line-height: 1.65;
}

.help-rule {
  margin-top: 16rpx;
  padding: 16rpx 18rpx;
  border-radius: 14rpx;
  background: var(--panel-soft);
}

.help-rule-name {
  display: block;
  color: var(--ink);
  font-size: 23rpx;
  font-weight: 800;
}

.help-rule-desc {
  display: block;
  margin-top: 4rpx;
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.55;
}

/* Loading */

.loading-mask {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--paper);
}

.loading-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 78%;
  padding: 46rpx;
  border: 1rpx solid var(--line);
  border-radius: 26rpx;
  background: var(--panel);
  box-shadow: 0 18rpx 50rpx rgba(0, 0, 0, 0.1);
}

.spinner {
  width: 58rpx;
  height: 58rpx;
  border: 5rpx solid var(--teal-soft);
  border-top-color: var(--teal);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.loading-title {
  margin-top: 22rpx;
  color: var(--ink);
  font-size: 29rpx;
  font-weight: 800;
}

.loading-note {
  margin-top: 10rpx;
  color: var(--muted);
  font-size: 22rpx;
  line-height: 1.55;
  text-align: center;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
