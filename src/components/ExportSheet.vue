<template>
  <BottomSheet
    :visible="visible"
    title="导出题目"
    :subtitle="subtitle"
    kicker="EXPORT"
    footer
    @close="$emit('close')"
  >
    <view class="export-card">
      <view class="export-card-head">
        <text class="export-card-title">81 位题目串</text>
        <text class="export-card-hint">0 表示空格</text>
      </view>
      <text class="code-block code-block-compact">{{ puzzleText }}</text>
      <view class="secondary-button" hover-class="is-pressed" @tap="copy(puzzleText, '题目串')">复制题目串</view>
    </view>

    <view class="export-card">
      <view class="export-card-head">
        <text class="export-card-title">可读题面</text>
        <text class="export-card-hint">方便粘贴到笔记</text>
      </view>
      <text class="code-block code-block-lines">{{ readableText }}</text>
      <view class="secondary-button" hover-class="is-pressed" @tap="copy(readableText, '可读题面')">复制题面</view>
    </view>

    <view class="export-actions">
      <view class="secondary-button export-action" hover-class="is-pressed" @tap="downloadJson">下载 JSON</view>
      <view class="secondary-button export-action" hover-class="is-pressed" @tap="printCurrent">打印题目</view>
      <view class="secondary-button export-action" hover-class="is-pressed" @tap="copyShareLink">复制分享链接</view>
    </view>

    <view class="print-set">
      <view class="export-card-head">
        <text class="export-card-title">打印题目集</text>
        <text class="export-card-hint">按生成器当前玩法与难度</text>
      </view>
      <view class="print-set-row">
        <view class="print-count-field">
          <text class="print-count-label">题数</text>
          <input v-model="printCount" class="print-count-input" type="number" maxlength="2" />
        </view>
        <view class="print-answer-toggle">
          <text>附加答案页</text>
          <switch :checked="includeAnswers" :color="switchColor" @change="onAnswerToggle" />
        </view>
      </view>
      <view
        class="primary-button print-set-button"
        :class="{ 'is-disabled': printBusy }"
        hover-class="is-pressed"
        @tap="printSet"
      >{{ printBusy ? printStatus : '生成并打印题集' }}</view>
      <text class="export-note">{{ printSetNote }}</text>
      <text class="export-note">每页一题，可附答案页；打印会调用浏览器打印，生成过程需要几秒。</text>
      <text v-if="!canPrint" class="export-note">直接打印与题集打印目前只在 H5 版可用；App / 小程序可导出 JSON、复制题面或分享链接。</text>
    </view>

    <view class="export-card solution-card">
      <view class="export-card-head">
        <text class="export-card-title">答案</text>
        <view class="solution-toggle" hover-class="is-pressed" @tap="showSolution = !showSolution">
          {{ showSolution ? '收起' : '显示' }}
        </view>
      </view>
      <template v-if="showSolution">
        <text class="code-block code-block-compact">{{ solutionText }}</text>
        <view class="secondary-button" hover-class="is-pressed" @tap="copy(solutionText, '答案')">复制答案</view>
      </template>
      <text v-else class="export-card-hint">答案不会显示在题面上，也会随 JSON 一起导出。</text>
    </view>

    <template #footer>
      <view class="sheet-footer-row">
        <text class="footer-note">分享链接会打开同一道题。</text>
        <view class="primary-button finish-button" hover-class="is-pressed" @tap="$emit('close')">完成</view>
      </view>
    </template>
  </BottomSheet>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import BottomSheet from './BottomSheet.vue';
import * as Game from '../core/game-api.js';
import {
  buildExportJson,
  buildPrintableHtml,
  buildShareUrl,
  downloadTextFile,
  formatReadablePuzzle,
  printHtmlDocument,
  puzzleString,
} from '../core/transfer.js';

const props = defineProps({
  visible: Boolean,
  game: { type: Object, default: () => null },
  shareBaseUrl: { type: String, default: '' },
  generator: { type: Object, default: () => ({}) },
  canPrint: Boolean,
  switchColor: { type: String, default: '#1e7267' },
});

defineEmits(['close']);

const showSolution = ref(false);
const printCount = ref('4');
const includeAnswers = ref(true);
const printBusy = ref(false);
const printStatus = ref('');

const rules = computed(() => Game.normalizeRules((props.game && props.game.rules) || {}));
const modeTitle = computed(() => Game.getModeTitle(rules.value));
const difficultyMeta = computed(() => (
  props.game && Game.DIFFICULTIES[props.game.difficulty]
    ? Game.DIFFICULTIES[props.game.difficulty]
    : null
));
const difficultyLabel = computed(() => (difficultyMeta.value ? difficultyMeta.value.label : '自定义'));
const subtitle = computed(() => (
  props.game
    ? `${modeTitle.value} · ${difficultyLabel.value} · ${props.game.clues || 0} 个已知数`
    : '当前没有可导出的题目。'
));
const puzzleText = computed(() => (props.game ? puzzleString(props.game.puzzle) : ''));
const puzzleValues = computed(() => (props.game ? props.game.puzzle : []));
const readableText = computed(() => formatReadablePuzzle(puzzleValues.value));
const solutionText = computed(() => (props.game ? props.game.solution.join('') : ''));
const shareUrl = computed(() => (
  props.game ? buildShareUrl(props.game, props.shareBaseUrl) : ''
));

const generatorRules = computed(() => Game.normalizeRules(props.generator && props.generator.rules ? props.generator.rules : {}));
const generatorDifficulty = computed(() => {
  const key = props.generator && props.generator.difficulty;
  return Game.DIFFICULTIES[key] ? key : 'medium';
});
const generatorDifficultyLabel = computed(() => Game.DIFFICULTIES[generatorDifficulty.value].label);
const generatorModeTitle = computed(() => Game.getModeTitle(generatorRules.value));
const printSetNote = computed(() => {
  const custom = props.generator && props.generator.customClues && Number.isInteger(props.generator.targetClues)
    ? ` · 自定义 ${props.generator.targetClues} 个已知数`
    : '';
  return `当前生成器：${generatorModeTitle.value} · ${generatorDifficultyLabel.value}${custom}`;
});

watch(() => props.visible, (visible) => {
  if (!visible) return;
  showSolution.value = false;
  printBusy.value = false;
  printStatus.value = '';
});

function toast(title, duration = 2200) {
  try {
    uni.showToast({ title, icon: 'none', duration });
  } catch (error) {
    // Ignore UI failures on minimal runtimes.
  }
}

function copy(text, label) {
  if (!text) return;
  uni.setClipboardData({
    data: String(text),
    success: () => toast(`${label}已复制`),
    fail: () => toast('复制失败，请稍后再试。'),
  });
}

function copyShareLink() {
  if (!shareUrl.value) return;
  copy(shareUrl.value, '分享链接');
}

function downloadJson() {
  if (!props.game) return;
  const json = buildExportJson(props.game, {
    difficultyLabel: difficultyLabel.value,
  });
  const suffix = rules.value.variant
    ? rules.value.variant
    : (Game.activeRuleKeys(rules.value).join('-') || 'standard');
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const filename = `sudoku-${props.game.difficulty}-${suffix}-${stamp}.json`;
  if (downloadTextFile(filename, json, 'application/json')) {
    toast('JSON 已下载');
  } else {
    copy(json, 'JSON');
  }
}

function printCurrent() {
  if (!props.game) return;
  if (!props.canPrint) {
    if (shareUrl.value) {
      uni.setClipboardData({
        data: shareUrl.value,
        success: () => toast('当前平台不能直接打印，已复制分享链接；可在浏览器打开后打印。', 3200),
        fail: () => toast('直接打印目前仅在 H5 版可用。', 2600),
      });
    } else {
      toast('直接打印目前仅在 H5 版可用。', 2600);
    }
    return;
  }
  const html = buildPrintableHtml({ results: [props.game], includeAnswers: false });
  if (printHtmlDocument(html)) {
    toast('已打开打印窗口');
  } else {
    toast('打印窗口未能打开，请检查浏览器设置。');
  }
}

function onAnswerToggle(event) {
  includeAnswers.value = Boolean(event && event.detail && event.detail.value);
}

function yieldToUi() {
  return new Promise((resolve) => setTimeout(resolve, 30));
}

async function printSet() {
  if (printBusy.value) return;
  if (!props.canPrint) {
    toast('题集打印目前仅在 H5 版可用。', 2600);
    return;
  }
  const raw = Number(printCount.value);
  const count = Number.isFinite(raw) ? Math.min(10, Math.max(1, Math.round(raw))) : 4;
  printCount.value = String(count);
  printBusy.value = true;
  printStatus.value = '准备生成…';
  await yieldToUi();
  try {
    const results = [];
    for (let index = 0; index < count; index += 1) {
      printStatus.value = `生成中 ${index + 1}/${count}`;
      await yieldToUi();
      const options = {
        rules: generatorRules.value,
        difficulty: generatorDifficulty.value,
      };
      if (props.generator && props.generator.customClues && Number.isInteger(props.generator.targetClues)) {
        options.targetClues = props.generator.targetClues;
      }
      const result = Game.generatePuzzle(options);
      results.push(result);
      await yieldToUi();
    }
    const html = buildPrintableHtml({ results, includeAnswers: includeAnswers.value });
    if (printHtmlDocument(html)) {
      toast('题集已生成');
    } else {
      toast('当前平台请使用 H5 版打印。');
    }
  } catch (error) {
    toast((error && error.message) || '题集生成失败，请稍后重试。', 3200);
  } finally {
    printBusy.value = false;
    printStatus.value = '';
  }
}
</script>

<style scoped>
.export-card {
  padding: 22rpx;
  margin-bottom: 20rpx;
  border: 1rpx solid var(--line);
  border-radius: 18rpx;
  background: var(--panel-soft);
}

.export-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 14rpx;
}

.export-card-title {
  color: var(--ink);
  font-size: 25rpx;
  font-weight: 800;
}

.export-card-hint {
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.4;
}

.code-block {
  display: block;
  padding: 16rpx;
  border-radius: 12rpx;
  color: var(--ink-2);
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
  font-size: 21rpx;
  line-height: 1.6;
  word-break: break-all;
  background: var(--panel-strong);
}

.code-block-compact {
  white-space: pre-wrap;
}

.code-block-lines {
  white-space: pre;
  overflow-x: auto;
}

.secondary-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 68rpx;
  margin-top: 14rpx;
  padding: 0 20rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  color: var(--ink-soft);
  font-size: 22rpx;
  font-weight: 700;
  background: var(--panel-strong);
}

.export-actions {
  display: flex;
  gap: 12rpx;
  margin: 4rpx 0 22rpx;
}

.export-action {
  flex: 1;
  margin-top: 0;
  padding: 0 10rpx;
  text-align: center;
}

.print-set {
  padding: 22rpx;
  margin-bottom: 20rpx;
  border: 1rpx solid var(--line);
  border-radius: 18rpx;
  background: var(--panel-soft);
}

.print-set-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 18rpx;
}

.print-count-field {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.print-count-label {
  color: var(--muted);
  font-size: 22rpx;
}

.print-count-input {
  width: 110rpx;
  height: 62rpx;
  padding: 0 12rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  color: var(--ink);
  font-size: 24rpx;
  text-align: center;
  background: var(--panel-strong);
}

.print-answer-toggle {
  display: flex;
  align-items: center;
  gap: 10rpx;
  color: var(--ink-soft);
  font-size: 21rpx;
}

.primary-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 74rpx;
  padding: 0 26rpx;
  border-radius: 16rpx;
  color: #fffaf3;
  font-size: 25rpx;
  font-weight: 800;
  background: var(--accent);
}

.primary-button.is-disabled {
  opacity: 0.58;
}

.print-set-button {
  width: 100%;
}

.export-note {
  display: block;
  margin-top: 12rpx;
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.55;
}

.solution-card .export-card-hint {
  display: block;
}

.solution-toggle {
  color: var(--teal-deep);
  font-size: 22rpx;
  font-weight: 700;
}

.sheet-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.footer-note {
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.4;
}

.finish-button {
  min-width: 160rpx;
  min-height: 70rpx;
}
</style>
