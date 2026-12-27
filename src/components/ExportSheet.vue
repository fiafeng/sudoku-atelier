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

    <view v-if="shareUrl" class="export-card share-card">
      <view class="export-card-head">
        <text class="export-card-title">二维码与题面图片</text>
        <text class="export-card-hint">分享当前题目</text>
      </view>
      <view class="share-card-body">
        <image
          v-if="shareCardImageUrl"
          class="share-card-image"
          :src="shareCardImageUrl"
          mode="widthFix"
          :show-menu-by-longpress="true"
        />
        <view v-else class="share-card-placeholder">
          <text>{{ shareImageBusy ? '生成图片中…' : '暂未生成图片' }}</text>
        </view>
        <view class="share-card-side">
          <image v-if="qrDataUrl" class="share-card-qr" :src="qrDataUrl" mode="aspectFit" />
          <text v-if="qrDataUrl" class="share-card-caption">扫码打开同一题</text>
          <view
            class="secondary-button share-card-action"
            :class="{ 'is-disabled': shareImageBusy }"
            hover-class="is-pressed"
            @tap="saveShareImage"
          >{{ shareImageBusy ? '生成图片中…' : shareImageLabel }}</view>
          <!-- #ifndef MP-WEIXIN -->
          <view class="secondary-button share-card-action" hover-class="is-pressed" @tap="shareNative">系统分享</view>
          <!-- #endif -->
          <!-- #ifdef MP-WEIXIN -->
          <button class="secondary-button share-card-action native-share-button" open-type="share">分享给微信好友</button>
          <!-- #endif -->
        </view>
      </view>
      <text class="export-note">图片包含题面和规则，不包含答案；H5 可保存 PNG/SVG，App / 小程序可预览或使用系统分享。</text>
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
      <view
        v-if="canPrint"
        class="secondary-button print-pdf-button"
        :class="{ 'is-disabled': printBusy }"
        hover-class="is-pressed"
        @tap="exportPdfSet"
      >{{ printBusy ? printStatus : '保存 PDF 题集' }}</view>
      <text class="export-note">{{ printSetNote }}</text>
      <text class="export-note">每页一题，可附答案页；打印会调用浏览器打印，PDF 会在浏览器本地生成，生成过程需要几秒。</text>
      <text v-if="!canPrint" class="export-note">直接打印、PDF 与题集打印目前只在 H5 版可用；App / 小程序可导出 JSON、复制题面或分享链接。</text>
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
import { buildQrDataUrl, buildShareCardSvg, SHARE_CARD_SIZE } from '../core/share-card.js';
import { buildWorksheetSvgPages } from '../core/pdf-pages.js';
import { generatePuzzleWithRequirements } from '../core/logic-generator.js';
import { downloadPdfFromSvgs } from '../platform/pdf-export.js';
import {
  downloadDataUrl,
  shareImageCanSave,
  svgDataUrl,
  svgToPngDataUrl,
} from '../platform/share-image.js';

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
const shareCardImageUrl = ref('');
const shareImageBusy = ref(false);
let shareImageSequence = 0;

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
const shareTitle = computed(() => `${modeTitle.value} · ${difficultyLabel.value} · 数独工坊`);
const qrDataUrl = computed(() => (shareUrl.value ? buildQrDataUrl(shareUrl.value) : ''));
const shareCardSvg = computed(() => (
  props.game && shareUrl.value ? buildShareCardSvg(props.game, shareUrl.value) : ''
));
const shareImageLabel = computed(() => (shareImageCanSave ? '保存题面图片' : '预览题面图片'));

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
  const logic = props.generator && props.generator.noGuess ? ' · 纯逻辑' : '';
  return `当前生成器：${generatorModeTitle.value} · ${generatorDifficultyLabel.value}${custom}${logic}`;
});

watch(() => props.visible, (visible) => {
  if (!visible) {
    shareImageSequence += 1;
    shareCardImageUrl.value = '';
    return;
  }
  showSolution.value = false;
  printBusy.value = false;
  printStatus.value = '';
  refreshShareCardImage();
});

watch(shareCardSvg, () => {
  if (props.visible) refreshShareCardImage();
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

async function refreshShareCardImage() {
  const svg = shareCardSvg.value;
  const sequence = shareImageSequence + 1;
  shareImageSequence = sequence;
  if (!svg) {
    shareCardImageUrl.value = '';
    shareImageBusy.value = false;
    return;
  }
  if (!shareImageCanSave) {
    shareCardImageUrl.value = svgDataUrl(svg);
    shareImageBusy.value = false;
    return;
  }
  shareImageBusy.value = true;
  try {
    const png = await svgToPngDataUrl(svg, SHARE_CARD_SIZE.width, SHARE_CARD_SIZE.height);
    if (sequence === shareImageSequence) {
      shareCardImageUrl.value = png || svgDataUrl(svg);
    }
  } catch (error) {
    if (sequence === shareImageSequence) shareCardImageUrl.value = svgDataUrl(svg);
  } finally {
    if (sequence === shareImageSequence) shareImageBusy.value = false;
  }
}

async function saveShareImage() {
  if (!shareCardImageUrl.value || (shareImageCanSave && !shareCardImageUrl.value.startsWith('data:image/png'))) {
    await refreshShareCardImage();
  }
  const image = shareCardImageUrl.value;
  if (!image) {
    toast('题面图片还没有生成。');
    return;
  }
  // #ifdef H5
  const isPng = image.startsWith('data:image/png');
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const filename = `sudoku-atelier-${stamp}.${isPng ? 'png' : 'svg'}`;
  if (downloadDataUrl(filename, image)) {
    toast('题面图片已保存。');
    return;
  }
  // #endif
  try {
    uni.previewImage({
      urls: [image],
      current: image,
      fail: () => toast('请长按题面图片保存。'),
    });
  } catch (error) {
    toast('请长按题面图片保存。');
  }
}

function shareNative() {
  if (!shareUrl.value) return;
  // #ifdef H5
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    navigator.share({
      title: shareTitle.value,
      text: '数独工坊：来挑战这道数独',
      url: shareUrl.value,
    }).catch((error) => {
      if (!error || error.name !== 'AbortError') copyShareLink();
    });
    return;
  }
  // #endif
  // #ifdef APP-PLUS
  try {
    uni.shareWithSystem({
      type: 'text',
      summary: `${shareTitle.value} ${shareUrl.value}`,
      href: shareUrl.value,
      success: () => toast('已打开系统分享。'),
      fail: () => copyShareLink(),
    });
    return;
  } catch (error) {
    // Fall through to copying the link.
  }
  // #endif
  copyShareLink();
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

function requestedPrintCount() {
  const raw = Number(printCount.value);
  const count = Number.isFinite(raw) ? Math.min(10, Math.max(1, Math.round(raw))) : 4;
  printCount.value = String(count);
  return count;
}

async function generateSetResults(count) {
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
    if (props.generator && props.generator.noGuess) options.noGuess = true;
    const result = generatePuzzleWithRequirements(options);
    results.push(result);
    await yieldToUi();
  }
  return results;
}

async function printSet() {
  if (printBusy.value) return;
  if (!props.canPrint) {
    toast('题集打印目前仅在 H5 版可用。', 2600);
    return;
  }
  const count = requestedPrintCount();
  printBusy.value = true;
  printStatus.value = '准备生成…';
  await yieldToUi();
  try {
    const results = await generateSetResults(count);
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

async function exportPdfSet() {
  if (printBusy.value) return;
  if (!props.canPrint) {
    toast('PDF 题集目前仅在 H5 版可用。', 2600);
    return;
  }
  const count = requestedPrintCount();
  printBusy.value = true;
  printStatus.value = '准备生成 PDF…';
  await yieldToUi();
  try {
    const results = await generateSetResults(count);
    printStatus.value = '正在排版 PDF…';
    const pages = buildWorksheetSvgPages(results, includeAnswers.value);
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    await downloadPdfFromSvgs(pages, `sudoku-atelier-set-${stamp}.pdf`);
    toast('PDF 题集已保存。');
  } catch (error) {
    toast((error && error.message) || 'PDF 文件生成失败，请稍后重试。', 3600);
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

.share-card-body {
  display: flex;
  align-items: flex-start;
  gap: 16rpx;
}

.share-card-image {
  width: 56%;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  background: #fffdf8;
}

.share-card-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56%;
  min-height: 260rpx;
  padding: 16rpx;
  border: 1rpx dashed var(--line-strong);
  border-radius: 12rpx;
  color: var(--muted);
  font-size: 19rpx;
  text-align: center;
  background: var(--panel-strong);
}

.share-card-side {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8rpx;
  min-width: 0;
}

.share-card-qr {
  width: 100%;
  height: 210rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  background: #fffdf8;
}

.share-card-caption {
  color: var(--muted);
  font-size: 18rpx;
  line-height: 1.35;
  text-align: center;
}

.share-card-action {
  min-height: 60rpx;
  margin-top: 0;
  padding: 0 8rpx;
  font-size: 20rpx;
}

button.native-share-button {
  width: 100%;
  margin: 0;
  line-height: 1.2;
}

button.native-share-button::after {
  border: 0;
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
