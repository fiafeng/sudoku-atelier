<template>
  <view class="page" :class="{ 'theme-dark': prefs.darkMode, 'theme-colorblind': prefs.colorBlind, 'reduce-motion': prefs.reduceMotion }">
    <view
      v-if="pwaUpdateReady"
      class="update-banner"
      role="button"
      tabindex="0"
      hover-class="is-pressed"
      @tap="applyPwaUpdate"
      @keydown.enter.stop.prevent="applyPwaUpdate"
    >
      <text class="update-banner-title">发现新版本</text>
      <text class="update-banner-action">点击刷新</text>
    </view>
    <view class="page-inner">
      <template v-if="state.hasGame">
        <view class="game-layout">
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
                <text v-if="state.dailyDate" class="meta-text meta-daily">每日一题</text>
                <text v-if="state.noGuess" class="meta-text meta-logic">纯逻辑</text>
                <text v-if="prefs.challengeMode" class="meta-text meta-challenge">挑战模式</text>
              </view>
            </view>
            <view class="hero-side">
              <view class="hero-actions">
                <view class="small-action" hover-class="is-pressed" @tap="openGenerator">新题</view>
                <view class="small-action" hover-class="is-pressed" @tap="openSettings">设置</view>
              </view>
              <view class="hero-timer">
                <view class="timer-display">
                  <text class="timer-value">{{ timerText }}</text>
                </view>
                <view
                  class="mini-action timer-pause"
                  :class="{ 'is-active': state.paused, 'is-disabled': !canPause }"
                  hover-class="is-pressed"
                  @tap="togglePause"
                >{{ state.paused ? '继续' : '暂停' }}</view>
              </view>
            </view>
          </view>

          <view class="board-area">
            <SudokuBoard
              :values="state.values"
              :display-masks="displayMasks"
              :cell-classes="cellClasses"
              :overlay="overlay"
              :disabled="boardDisabled"
              :active="state.selected"
              @cell="selectCell"
            />
            <view v-if="pauseVisible" class="pause-overlay">
              <text class="pause-symbol">Ⅱ</text>
              <text class="pause-title">已暂停</text>
              <text class="pause-copy">计时已停止，棋盘暂时锁定。</text>
              <view class="primary-button pause-resume" hover-class="is-pressed" @tap="togglePause">继续解题</view>
            </view>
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
                :class="{ 'is-active': ruleScopeActive, 'is-disabled': !ruleScopeAvailable || state.multiSelect }"
                hover-class="is-pressed"
                @tap="toggleRuleScope"
              >规则范围</view>
              <text v-if="conflictCount || wrongCount" class="board-alert">
                {{ conflictCount ? `冲突 ${conflictCount}` : '' }}{{ conflictCount && wrongCount ? ' · ' : '' }}{{ wrongCount ? `错误 ${wrongCount}` : '' }}
              </text>
            </view>
            <view class="feature-nav">
              <view class="feature-button" :class="{ 'is-active': state.dailyDate === todayDate }" hover-class="is-pressed" @tap="startDaily">
                <text class="feature-name">每日一题</text>
              </view>
              <view class="feature-button" hover-class="is-pressed" @tap="openLibrary">
                <text class="feature-name">题库</text>
              </view>
              <view class="feature-button" hover-class="is-pressed" @tap="openStats">
                <text class="feature-name">战绩</text>
              </view>
              <view class="feature-button" hover-class="is-pressed" @tap="openImport">
                <text class="feature-name">导入</text>
              </view>
              <view class="feature-button" hover-class="is-pressed" @tap="openExport">
                <text class="feature-name">导出</text>
              </view>
              <view class="feature-button" :class="{ 'is-active': sheets.rule }" hover-class="is-pressed" @tap="openRuleGuide">
                <text class="feature-name">规则</text>
              </view>
            </view>
          </view>
        </view>

        <view class="panel play-panel">
          <view class="play-head">
            <text class="play-title">填写与推理</text>
            <view class="play-head-actions">
              <view
                v-if="canUseH5Keyboard"
                class="small-action desktop-keyboard-button"
                hover-class="is-pressed"
                @tap="openShortcuts"
              >快捷键</view>
              <view class="small-action" hover-class="is-pressed" @tap="quickNewGame">换一题</view>
            </view>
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
            <view
              class="tool-button"
              :class="{ 'is-active': state.multiSelect, 'is-disabled': !canUseMulti }"
              hover-class="is-pressed"
              @tap="toggleMultiSelect"
            >
              <text class="tool-icon">▣</text>
              <text>{{ multiSelectLabel }}</text>
            </view>
          </view>

          <view v-if="state.multiSelect" class="selection-actions">
            <view class="mini-action" :class="{ 'is-disabled': state.selected < 0 }" hover-class="is-pressed" @tap="selectUnit('row')">整行</view>
            <view class="mini-action" :class="{ 'is-disabled': state.selected < 0 }" hover-class="is-pressed" @tap="selectUnit('column')">整列</view>
            <view class="mini-action" :class="{ 'is-disabled': state.selected < 0 }" hover-class="is-pressed" @tap="selectUnit('box')">整宫</view>
            <view class="mini-action" :class="{ 'is-disabled': state.selectedCells.size === 0 }" hover-class="is-pressed" @tap="clearMultiSelection">清空</view>
            <text class="selection-count">已选 {{ multiSelectedCount }} 格</text>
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
            <text>{{ playTipText }}</text>
          </view>

          <view class="desktop-candidate-wrap">
            <DesktopCandidatePanel
              :rules="state.rules"
              :values="state.values"
              :selected="state.selected"
            />
          </view>
        </view>
        </view>
      </template>

      <view v-else-if="!generating" class="empty-state">
        <text class="empty-kicker">SUDOKU ATELIER</text>
        <text class="empty-title">准备一道数独</text>
        <text class="empty-copy">{{ generationError || '选择规则和难度，开始一局新的数独。' }}</text>
        <view class="primary-button" hover-class="is-pressed" @tap="openGenerator">选择题目</view>
      </view>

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

      <view class="selector-section">
        <view class="selector-head">
          <text class="selector-label">逻辑要求</text>
          <text class="selector-hint">{{ ui.noGuess ? '可能增加已知数' : '跟随难度' }}</text>
        </view>
        <view class="chip-wrap">
          <view
            class="chip"
            :class="{ 'is-active': !ui.noGuess }"
            hover-class="is-pressed"
            @tap="ui.noGuess = false"
          >不限</view>
          <view
            class="chip"
            :class="{ 'is-active': ui.noGuess }"
            hover-class="is-pressed"
            @tap="ui.noGuess = true"
          >不用试探</view>
        </view>
        <text class="rule-note">“不用试探”会从唯一解补入必要已知数，直到可用纯逻辑完成；实际已知数可能高于目标。</text>
      </view>

      <view class="selector-section">
        <view class="selector-head">
          <text class="selector-label">已知数数量</text>
          <text class="selector-hint">{{ ui.customClues ? '自定义' : '跟随难度' }}</text>
        </view>
        <view class="custom-clue-row">
          <view class="custom-clue-copy">
            <text class="setting-title">自定义已知数</text>
            <text class="setting-note">关闭时使用当前难度与规则的标准目标。</text>
          </view>
          <switch :checked="ui.customClues" :color="switchColor" @change="onCustomCluesChange" />
        </view>
        <view v-if="ui.customClues" class="clue-control">
          <view class="clue-stepper">
            <view
              class="clue-step-button"
              :class="{ 'is-disabled': !canDecreaseClues }"
              hover-class="is-pressed"
              @tap="changeCustomClues(-1)"
            >−</view>
            <text class="clue-number">{{ uiTargetClues }}</text>
            <view
              class="clue-step-button"
              :class="{ 'is-disabled': !canIncreaseClues }"
              hover-class="is-pressed"
              @tap="changeCustomClues(1)"
            >＋</view>
          </view>
          <slider
            class="clue-slider"
            :min="uiMinClues"
            :max="uiMaxClues"
            :value="uiTargetClues"
            :active-color="switchColor"
            :background-color="sliderBackground"
            :block-color="switchColor"
            @change="onClueSlider"
          />
          <text class="rule-note">可设 {{ uiMinClues }}–{{ uiMaxClues }} 个已知数；下限会随规则与变体调整，以尽量保证唯一解。</text>
        </view>
      </view>
      <template #footer>
        <view class="sheet-footer-row">
          <text class="target-copy">{{ targetLabel }}</text>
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
          <text class="setting-title">色弱友好配色</text>
          <text class="setting-note">用蓝色与橙色区分状态，并为错误格增加纹理标记。</text>
        </view>
        <switch :checked="prefs.colorBlind" :color="switchColor" @change="onSettingChange('colorBlind', $event)" />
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
      <view v-if="canUseH5Keyboard" class="setting-row">
        <view class="setting-copy">
          <text class="setting-title">大字号</text>
          <text class="setting-note">放大 H5 页面的文字和间距，适合阅读吃力时使用。</text>
        </view>
        <switch :checked="prefs.largeText" :color="switchColor" @change="onSettingChange('largeText', $event)" />
      </view>
      <view class="setting-row">
        <view class="setting-copy">
          <text class="setting-title">减少动效</text>
          <text class="setting-note">关闭过渡动画；系统级的减少动效偏好也会自动生效。</text>
        </view>
        <switch :checked="prefs.reduceMotion" :color="switchColor" @change="onSettingChange('reduceMotion', $event)" />
      </view>
      <view class="setting-divider"></view>
      <view v-if="pwaInstallAvailable" class="link-row" hover-class="is-pressed" @tap="installPwa">
        <text>安装到桌面</text>
        <text class="link-arrow">↓</text>
      </view>
      <view class="link-row" hover-class="is-pressed" @tap="openBackup">
        <text>数据备份与恢复</text>
        <text class="link-arrow">›</text>
      </view>
      <view class="link-row" hover-class="is-pressed" @tap="openHelp">
        <text>玩法说明</text>
        <text class="link-arrow">›</text>
      </view>
      <text class="version-note">uni-app 版本 {{ appVersion }}</text>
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
      subtitle="标准数独、特殊规则与六种专项变体。"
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
        <text class="help-title">计时、题库与每日一题</text>
        <text class="help-text">标题右侧显示用时；点“暂停”会停止计时并锁定棋盘，点棋盘上的“继续解题”恢复。</text>
        <text class="help-text">有进度的对局会自动保存到题库，可收藏、重命名、删除或重新打开；每日一题每天按日期生成同一道题，完成后会延续连击记录。</text>
      </view>
      <view class="help-block">
        <text class="help-title">导入、导出与打印</text>
        <text class="help-text">导入支持 81 位题面、分享链接和本应用导出的 JSON，并按规则校验唯一解；导出可复制题目串、可读题面、JSON 或分享链接。直接打印和题集打印在 H5 版可用，App / 小程序可复制分享链接到浏览器打印。</text>
      </view>
      <view class="help-block">
        <text class="help-title">多选与色弱主题</text>
        <text class="help-text">多选模式可以一次给多个格子填入数字、切换笔记或擦除；用“整行 / 整列 / 整宫”快速选择区域。</text>
        <text class="help-text">设置中的“色弱友好配色”会用蓝橙配色和纹理区分错误、冲突与选中状态。</text>
      </view>
      <view class="help-block">
        <text class="help-title">逐步推理与手动填写</text>
        <text class="help-text">“系统标准解法”从原始题面开始；“当前确认盘面”使用当前已填且校验正确的数字继续推理。逻辑无法推进时会进入反证试探，并可以展开分支验证路径。推理中手动填写的数字会在标题下方列出，并在棋盘上标记。</text>
      </view>
      <view class="help-block">
        <text class="help-title">规则解释、备份与 H5 桌面</text>
        <text class="help-text">棋盘下方的“规则”会列出当前玩法的规则，并解释选中空格中每个候选数为什么能被排除。规则面板只展开直接约束；杀手笼等组合约束由求解器传播。</text>
        <text class="help-text">设置中的“数据备份与恢复”可导出题库、战绩、每日进度、偏好和当前对局。H5 可下载 JSON 或复制；其他平台可复制备份后粘贴恢复。恢复会覆盖当前数据。</text>
        <text class="help-text">H5 宽屏支持键盘：方向键选格、1–9 填数、N 切换笔记、Backspace/Delete 擦除、Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z 或 Y 重做。H5 还可以从浏览器安装为应用，并在首次在线加载后离线使用。</text>
      </view>
    </BottomSheet>

    <StatsSheet
      :visible="sheets.stats"
      :stats="stats"
      :today="todayDate"
      :daily-button-label="dailyButtonLabel"
      :daily-disabled="generating"
      @close="sheets.stats = false"
      @daily="startDaily"
    />

    <LibrarySheet
      :visible="sheets.library"
      :entries="libraryRows"
      :has-game="state.hasGame"
      :save-label="saveCurrentLabel"
      @close="sheets.library = false"
      @save-current="saveCurrentToLibrary"
      @import="openImport"
      @open="openLibraryEntry"
      @favorite="toggleLibraryFavorite"
      @rename="renameLibraryEntry"
      @remove="removeLibraryEntry"
      @remove-many="removeLibraryEntries"
      @tags="updateLibraryTags"
    />

    <ImportSheet
      :visible="sheets.import"
      :initial-rules="uiNormalizedRules"
      @close="sheets.import = false"
      @imported="handleImported"
    />

    <ExportSheet
      :visible="sheets.export"
      :game="exportGame"
      :share-base-url="SHARE_BASE_URL"
      :generator="exportGenerator"
      :can-print="canUseH5Print"
      :switch-color="switchColor"
      @close="sheets.export = false"
    />

    <RuleGuideSheet
      :visible="sheets.rule"
      :rules="state.rules"
      :values="state.values"
      :selected="state.selected"
      @close="sheets.rule = false"
    />

    <BackupSheet
      :visible="sheets.backup"
      :summary="backupSummary"
      :safety="safetyInfo"
      @close="sheets.backup = false"
      @export="exportBackup"
      @restore="restoreBackup"
      @restore-safety="restoreSafetyBackup"
    />

    <ShortcutSheet
      :visible="sheets.shortcuts"
      @close="sheets.shortcuts = false"
    />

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
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app';
// #ifdef MP-WEIXIN
import { onShareAppMessage } from '@dcloudio/uni-app';
// #endif
import * as Game from '../../core/game-api.js';
import { buildVariantOverlay } from '../../core/overlay.js';
import {
  createEmptyStats,
  dailyConfigForDate,
  formatTime,
  formatTimestamp,
  localDateString,
  normalizeStats,
  recordSolveStats,
  ruleKeyForRules,
} from '../../core/stats.js';
import { sanitizeLibraryTags } from '../../core/library.js';
import { buildShareUrl, parseShareUrl } from '../../core/transfer.js';
import { generatePuzzleWithRequirements } from '../../core/logic-generator.js';
import { validateSavedGame, createGameSavePayload } from '../../core/saved-game.js';
import {
  buildBackupDocument,
  parseBackupText,
  backupDownloadName,
  encodeBackupArchive,
  decodeBackupArchive,
  summarizeBackup,
  BACKUP_SCOPES,
} from '../../core/backup.js';
import { saveBackupFileText } from '../../platform/file-transfer.js';
import { SHARE_BASE_URL, APP_VERSION } from '../../config.js';
import { useH5Keyboard } from '../../composables/useH5Keyboard.js';
import { useH5Pwa } from '../../composables/useH5Pwa.js';
import { useH5TextScale } from '../../composables/useH5TextScale.js';
import { useBoardHistory } from '../../composables/useBoardHistory.js';
import { useBoardInput } from '../../composables/useBoardInput.js';
import { useGameLoading } from '../../composables/useGameLoading.js';
import { useGameTimer } from '../../composables/useGameTimer.js';
// #ifdef H5
import { generatePuzzleAsync } from '../../core/generate-client.js';
// #endif
import SudokuBoard from '../../components/SudokuBoard.vue';
import BottomSheet from '../../components/BottomSheet.vue';
import StatsSheet from '../../components/StatsSheet.vue';
import LibrarySheet from '../../components/LibrarySheet.vue';
import ImportSheet from '../../components/ImportSheet.vue';
import ExportSheet from '../../components/ExportSheet.vue';
import RuleGuideSheet from '../../components/RuleGuideSheet.vue';
import BackupSheet from '../../components/BackupSheet.vue';
import ShortcutSheet from '../../components/ShortcutSheet.vue';
import DesktopCandidatePanel from '../../components/DesktopCandidatePanel.vue';
import WalkthroughPanel from '../../components/WalkthroughPanel.vue';

const STORAGE_GAME = 'sudoku-uniapp:game:v1';
const STORAGE_PREFS = 'sudoku-uniapp:prefs:v1';
const STORAGE_STATS = 'sudoku-uniapp:stats:v1';
const STORAGE_LIBRARY = 'sudoku-uniapp:library:v1';
const STORAGE_DAILY = 'sudoku-uniapp:daily:v1';
const STORAGE_SAFETY = 'sudoku-uniapp:safety:v1';
const MAX_LIBRARY_ENTRIES = 200;
let canUseH5Print = false;
let canUseH5Keyboard = false;
// #ifdef H5
canUseH5Print = true;
canUseH5Keyboard = true;
// #endif
const CELL_COUNT = 81;
const appVersion = APP_VERSION;
const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const emptyMasks = () => new Array(CELL_COUNT).fill(0);

const VARIANT_SHORT = {
  windoku: '窗口',
  jigsaw: '锯齿',
  consecutive: '连续',
  killer: '杀手',
  thermo: '温度计',
  hyper: '超数独',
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
  colorBlind: false,
  autoCandidates: false,
  autoClean: true,
  autoCheck: false,
  challengeMode: false,
  ruleScope: false,
  largeText: false,
  reduceMotion: false,
});

function emptyGameState() {
  return {
    hasGame: false,
    puzzle: new Array(CELL_COUNT).fill(0),
    solution: new Array(CELL_COUNT).fill(0),
    rules: Game.normalizeRules({}),
    difficulty: 'medium',
    clues: 0,
    targetClues: 0,
    customClues: false,
    noGuess: false,
    dailyDate: null,
    libraryId: null,
    values: new Array(CELL_COUNT).fill(0),
    notes: new Array(CELL_COUNT).fill(0),
    selected: -1,
    selectedCells: new Set(),
    multiSelect: false,
    history: [],
    future: [],
    revealed: false,
    solved: false,
    paused: false,
    elapsed: 0,
    mistakes: 0,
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
  customClues: false,
  targetClues: null,
  noGuess: false,
});
const sheets = reactive({
  generator: false,
  settings: false,
  hint: false,
  help: false,
  stats: false,
  library: false,
  import: false,
  export: false,
  rule: false,
  backup: false,
  shortcuts: false,
});
const { generating, generationError, beginGeneration, endGeneration } = useGameLoading();
const safetyInfo = ref(null);
const {
  installAvailable: pwaInstallAvailable,
  updateReady: pwaUpdateReady,
  install: installPwa,
  applyUpdate: applyPwaUpdate,
} = useH5Pwa();
useH5TextScale(() => prefs.largeText);
const switchColor = computed(() => {
  if (prefs.colorBlind) return prefs.darkMode ? '#7fbfff' : '#1f6b9a';
  return prefs.darkMode ? '#5bc8b7' : '#1e7267';
});
const sliderBackground = computed(() => (prefs.darkMode ? '#3b464e' : '#dcd3c4'));
const stats = reactive(createEmptyStats());
const library = ref([]);
const todayDate = ref(localDateString());
let restoringBackup = false;

const timer = useGameTimer({
  state,
  generating,
  onTick: () => saveGame({ syncLibrary: false }),
});
const {
  advanceClock,
  startTimer,
  stopTimer,
  markSaved: markTimerSaved,
  resetClock: resetTimerClock,
  setPageVisible: setTimerPageVisible,
} = timer;

const history = useBoardHistory(state, {
  max: 80,
  afterChange: () => {
    updateSolved(false);
    saveGame();
  },
});
const { addHistory } = history;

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
const difficultyLabel = computed(() => {
  if (state.difficulty === 'custom') return '自定义';
  return Game.difficultyMeta(state.difficulty).label;
});
const logicShort = computed(() => Game.LOGIC_SHORT_LABELS[state.logicRating] || '基础');
const statusLabel = computed(() => {
  if (state.revealed) return '答案已揭晓';
  if (state.solved) return '已完成';
  return '唯一解';
});
const timerText = computed(() => formatTime(state.elapsed));
const hasVariantGame = computed(() => Boolean(state.rules.variant));
const hasRuleConditions = computed(() => Boolean(
  state.rules.variant || Game.activeRuleKeys(state.rules).length > 0,
));
const ruleScopeAvailable = computed(() => state.hasGame && hasRuleConditions.value);
const ruleScopeActive = computed(() => Boolean(prefs.ruleScope && ruleScopeAvailable.value && !state.multiSelect));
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
  if (!state.hasGame || state.selected < 0 || state.multiSelect) return related;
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
  if (!state.hasGame || state.selected < 0 || !ruleScopeActive.value || state.multiSelect) return peers;
  try {
    for (const peer of Game.getRulePeers(state.selected, state.rules)) peers.add(peer);
  } catch (error) {
    // Keep the rest of the board usable if a custom rule combination rejects a peer query.
  }
  return peers;
});

const sameDigitSet = computed(() => {
  const same = new Set();
  if (!state.hasGame || state.selected < 0 || selectedValue.value === 0 || state.multiSelect) return same;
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
    if (state.multiSelect) {
      if (state.selectedCells.has(index)) parts.push('is-multi');
    } else if (index === state.selected) {
      parts.push('is-selected');
    } else {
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

const selectionIndexes = computed(() => {
  if (!state.hasGame) return [];
  if (state.multiSelect) return Array.from(state.selectedCells);
  return state.selected >= 0 ? [state.selected] : [];
});
const editableSelection = computed(() => selectionIndexes.value.filter((index) => state.puzzle[index] === 0));
const canInput = computed(() => (
  state.hasGame
  && !generating.value
  && !state.paused
  && !state.revealed
  && !state.solved
));
const selectedEditable = computed(() => canInput.value && editableSelection.value.length > 0);
const multiSelectedCount = computed(() => state.selectedCells.size);
const canUseMulti = computed(() => canInput.value);
const multiSelectLabel = computed(() => (
  state.multiSelect ? `多选 ${multiSelectedCount.value}` : '多选'
));
const canUndo = computed(() => canInput.value && state.history.length > 0);
const canRedo = computed(() => canInput.value && state.future.length > 0);
const canToggleNotes = computed(() => canInput.value);
const canErase = computed(() => (
  canInput.value
  && editableSelection.value.some((index) => state.values[index] !== 0 || state.notes[index] !== 0)
));

const { inputDigit, eraseSelected, toggleNotesMode } = useBoardInput({
  state,
  prefs,
  canInput,
  editableSelection,
  canErase,
  addHistory,
  updateSolved,
  saveGame,
  persistPrefs,
  toast,
});
const hintDisabled = computed(() => !canInput.value || prefs.challengeMode || state.multiSelect);
const checkDisabled = computed(() => !canInput.value || prefs.challengeMode);
const walkthroughDisabled = computed(() => !state.hasGame || generating.value || prefs.challengeMode);
const answerDisabled = computed(() => !canInput.value || prefs.challengeMode);
const hintApplyDisabled = computed(() => !state.hasGame || state.revealed || state.paused);
const canPause = computed(() => (
  state.hasGame && !generating.value && !state.solved && !state.revealed
));
const pauseVisible = computed(() => (
  state.hasGame && state.paused && !generating.value && !state.solved && !state.revealed
));
const boardDisabled = computed(() => !state.hasGame || generating.value || state.paused);

const playTipText = computed(() => {
  if (!state.hasGame) {
    return generating.value ? '正在准备你的谜题…' : '生成题目后即可开始作答。';
  }
  if (generating.value) return '正在生成新题，完成前会保留当前题目。';
  if (state.paused) return '计时已暂停，点击棋盘上的“继续解题”恢复。';
  if (state.revealed) return '已显示答案，点击“换一题”或“生成新题”继续挑战。';
  if (state.solved) return '恭喜完成！点击“换一题”继续挑战。';
  if (state.multiSelect) {
    const count = state.selectedCells.size;
    if (count === 0) return '多选模式：点击格子加入选择，也可以用整行、整列、整宫快速选择。';
    if (state.notesMode) return `多选 + 笔记：已选 ${count} 格，数字会同时切换这些格子的候选数。`;
    return `多选模式：已选 ${count} 格，数字会同时写入所选可编辑格，擦除会清空所选格。`;
  }
  if (prefs.autoCandidates && state.selected >= 0 && state.puzzle[state.selected] === 0) {
    return '自动候选已开启：棋盘显示所有空格的可填候选数；关闭后可手动编辑笔记。';
  }
  if (state.notesMode) {
    return state.selected >= 0 && state.values[state.selected] !== 0
      ? '笔记模式：当前格已有数字，请选择一个空格。'
      : '笔记模式：点击数字记录候选，再次点击同一个数字可以取消。';
  }
  if (state.selected >= 0 && state.puzzle[state.selected] !== 0) {
    return '这是题目给出的已知数字，不能修改；请选择一个空格。';
  }
  if (state.selected >= 0) return '选择格子后，点击数字输入。';
  return '点击棋盘选择格子，然后输入数字。';
});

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

const dailyButtonLabel = computed(() => {
  const date = todayDate.value;
  if (state.hasGame && state.dailyDate === date && !state.solved && !state.revealed) {
    return '继续今日一题';
  }
  if (stats.daily.completed[date]) return '重玩今日一题';
  return '开始今日一题';
});
const saveCurrentLabel = computed(() => (state.libraryId ? '已保存到题库' : '保存当前题目'));
const libraryRows = computed(() => library.value
  .slice()
  .sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)) || b.updatedAt - a.updatedAt)
  .map((entry) => {
    const game = entry.game || {};
    const rules = Game.normalizeRules(game.rules || {});
    const difficultyKey = Game.DIFFICULTIES[game.difficulty] ? game.difficulty : (game.difficulty === 'custom' ? 'custom' : 'medium');
    const difficulty = difficultyKey === 'custom'
      ? '自定义'
      : Game.difficultyMeta(difficultyKey).label;
    const mode = Game.getModeTitle(rules);
    const ruleKey = ruleKeyForRules(rules);
    const logicValue = Number.isInteger(game.logicRating) ? game.logicRating : 1;
    const logicKey = String(logicValue);
    const logicLabel = Game.LOGIC_SHORT_LABELS[logicValue] || '基础';
    let status = '进行中';
    let statusKey = 'active';
    if (game.revealed) {
      status = '答案已揭晓';
      statusKey = 'revealed';
    } else if (game.solved) {
      status = '已完成';
      statusKey = 'solved';
    } else if (game.paused) {
      status = '已暂停';
      statusKey = 'paused';
    }
    return {
      id: entry.id,
      name: entry.name,
      favorite: Boolean(entry.favorite),
      tags: sanitizeLibraryTags(entry.tags),
      updatedLabel: formatTimestamp(entry.updatedAt || entry.createdAt || Date.now()),
      meta: `${difficulty} · ${mode} · ${game.clues || 0} 个已知数 · 逻辑：${logicLabel}${game.noGuess ? '（纯逻辑）' : ''} · ${status}`,
      current: Boolean(state.hasGame && entry.id === state.libraryId),
      difficultyKey,
      difficultyLabel: difficulty,
      ruleKey,
      ruleLabel: mode,
      logicKey,
      logicLabel,
      noGuess: Boolean(game.noGuess),
      statusKey,
      done: Boolean(game.solved || game.revealed),
    };
  }));
const exportGame = computed(() => {
  if (!state.hasGame) return null;
  return {
    puzzle: state.puzzle.slice(),
    solution: state.solution.slice(),
    rules: state.rules,
    difficulty: state.difficulty,
    clues: state.clues,
    targetClues: state.targetClues,
    customClues: state.customClues,
  };
});
const exportGenerator = computed(() => ({
  rules: uiNormalizedRules.value,
  difficulty: ui.difficulty,
  customClues: ui.customClues,
  targetClues: ui.customClues ? uiTargetClues.value : null,
  noGuess: ui.noGuess,
}));
const backupSummary = computed(() => [
  {
    label: '当前对局',
    value: state.hasGame ? `${modeTitle.value} · ${difficultyLabel.value}` : '无',
  },
  { label: '题库', value: `${library.value.length} 局` },
  { label: '战绩', value: `完成 ${stats.totalSolved} 局` },
  { label: '每日一题', value: `已完成 ${Object.keys(stats.daily.completed).length} 天` },
]);

/* ------------------------------------------------------------
   UI selection helpers
   ------------------------------------------------------------ */

const uiNormalizedRules = computed(() => {
  if (ui.variant) return Game.normalizeRules({ variant: ui.variant });
  return Game.normalizeRules(ui.rules);
});
const uiDefaultTargetClues = computed(() => Game.targetCluesFor(ui.difficulty, uiNormalizedRules.value));
const uiMinClues = computed(() => {
  const rules = uiNormalizedRules.value;
  if (!rules.variant && Game.activeRuleKeys(rules).length === 0) return 17;
  return Game.targetCluesFor('extreme', rules) || 17;
});
const uiMaxClues = computed(() => 60);
const uiTargetClues = computed(() => {
  const fallback = uiDefaultTargetClues.value;
  if (!ui.customClues) return fallback;
  const raw = Number.isInteger(ui.targetClues) ? ui.targetClues : fallback;
  return Math.min(uiMaxClues.value, Math.max(uiMinClues.value, raw));
});
const targetLabel = computed(() => `${ui.customClues ? '自定义' : '目标'} ${uiTargetClues.value} 个已知数`);
const canDecreaseClues = computed(() => ui.customClues && uiTargetClues.value > uiMinClues.value);
const canIncreaseClues = computed(() => ui.customClues && uiTargetClues.value < uiMaxClues.value);

function clampCustomClues(value) {
  if (!Number.isFinite(Number(value))) return uiDefaultTargetClues.value;
  return Math.min(uiMaxClues.value, Math.max(uiMinClues.value, Math.round(Number(value))));
}

function onCustomCluesChange(event) {
  const checked = Boolean(event && event.detail && event.detail.value);
  ui.customClues = checked;
  if (checked) {
    ui.targetClues = Number.isInteger(ui.targetClues)
      ? clampCustomClues(ui.targetClues)
      : uiDefaultTargetClues.value;
  }
}

function changeCustomClues(delta) {
  if (!ui.customClues) return;
  ui.targetClues = clampCustomClues(uiTargetClues.value + delta);
}

function onClueSlider(event) {
  const value = Number(event && event.detail && event.detail.value);
  if (Number.isFinite(value)) ui.targetClues = clampCustomClues(value);
}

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
  if (Game.DIFFICULTIES[state.difficulty]) ui.difficulty = state.difficulty;
  ui.customClues = Boolean(state.customClues);
  ui.noGuess = Boolean(state.noGuess);
  if (ui.customClues && Number.isInteger(state.targetClues)) ui.targetClues = state.targetClues;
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
  if (restoringBackup) return;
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

function isArrayOfLength(value, length) {
  return Array.isArray(value) && value.length === length;
}

function isIntegerArray(value, length, min, max) {
  return isArrayOfLength(value, length)
    && value.every((item) => Number.isInteger(item) && item >= min && item <= max);
}

function buildGameSavePayload() {
  return createGameSavePayload(state);
}

function saveGame(options) {
  if (restoringBackup) return;
  if (!state.hasGame) {
    try {
      uni.removeStorageSync(STORAGE_GAME);
    } catch (error) {
      // Ignore storage failures.
    }
    return;
  }
  const opts = options || {};
  let payload = null;
  if (opts.syncLibrary !== false) {
    try {
      const synced = syncLibraryForCurrent();
      if (synced) payload = synced.payload;
    } catch (error) {
      // A library update must not block saving the current game.
    }
  }
  try {
    uni.setStorageSync(STORAGE_GAME, payload || buildGameSavePayload());
    markTimerSaved();
  } catch (error) {
    // Ignore storage failures.
  }
}

function applySavedGameData(data, options) {
  const opts = options || {};
  if (!validateSavedGame(data, { skipUniqueness: true })) return false;
  const rules = Game.normalizeRules(data.rules || {});
  const revealed = Boolean(data.revealed);
  const values = revealed
    ? data.solution.slice()
    : data.values.map((value) => Number(value) || 0);
  const notes = revealed
    ? new Array(CELL_COUNT).fill(0)
    : (isArrayOfLength(data.notes, CELL_COUNT) ? data.notes.map((value) => Number(value) || 0) : new Array(CELL_COUNT).fill(0));
  const difficulty = data.difficulty === 'custom' || Game.DIFFICULTIES[data.difficulty]
    ? data.difficulty
    : 'medium';
  const solved = !revealed && Game.isSolved(values, rules);
  const clues = data.puzzle.filter((value) => value !== 0).length;
  const libraryId = opts.libraryId || data.libraryId || null;
  state.hasGame = true;
  state.puzzle = data.puzzle.map((value) => Number(value) || 0);
  state.solution = data.solution.map((value) => Number(value) || 0);
  state.rules = rules;
  state.difficulty = difficulty;
  state.clues = clues;
  state.targetClues = Number.isInteger(data.targetClues) ? data.targetClues : clues;
  state.customClues = Boolean(data.customClues);
  state.noGuess = Boolean(data.noGuess);
  state.dailyDate = typeof data.dailyDate === 'string' ? data.dailyDate : null;
  state.libraryId = libraryId;
  state.values = values;
  state.notes = notes;
  state.selected = -1;
  state.selectedCells = new Set();
  state.multiSelect = false;
  state.history = [];
  state.future = [];
  state.revealed = revealed;
  state.solved = solved;
  state.paused = !solved && !revealed && Boolean(data.paused);
  state.elapsed = Number.isFinite(data.elapsed) && data.elapsed >= 0 ? data.elapsed : 0;
  state.mistakes = Number.isInteger(data.mistakes) && data.mistakes >= 0 ? data.mistakes : 0;
  state.checked = false;
  state.notesMode = false;
  state.hints = Number.isInteger(data.hints) && data.hints >= 0 ? data.hints : 0;
  state.logicRating = Number.isInteger(data.logicRating)
    ? data.logicRating
    : Game.rateLogic(state.puzzle, rules);
  state.winAnnounced = solved;
  syncUiFromGame();
  resetTimerClock();
  return true;
}

function loadGame() {
  let saved;
  try {
    saved = uni.getStorageSync(STORAGE_GAME);
  } catch (error) {
    return false;
  }
  if (!saved) return false;
  return applySavedGameData(saved);
}

function activateGameData(data, options) {
  const opts = options || {};
  if (!applySavedGameData(data, { libraryId: opts.libraryId })) return false;
  if (opts.libraryName) {
    if (!state.libraryId) state.libraryId = createLibraryId();
    syncLibraryForCurrent({ force: true, name: opts.libraryName });
  }
  saveGame();
  resetTimerClock();
  return true;
}


/* ------------------------------------------------------------
   Statistics and daily
   ------------------------------------------------------------ */

function loadStats() {
  try {
    const saved = uni.getStorageSync(STORAGE_STATS);
    Object.assign(stats, normalizeStats(saved));
  } catch (error) {
    Object.assign(stats, createEmptyStats());
  }
}

function saveStats() {
  if (restoringBackup) return;
  try {
    uni.setStorageSync(STORAGE_STATS, { ...stats });
  } catch (error) {
    // Ignore storage failures.
  }
}

function readDailyCache(dateString) {
  try {
    const saved = uni.getStorageSync(STORAGE_DAILY);
    if (!saved || saved.version !== 1 || saved.date !== dateString) return null;
    const result = saved.result;
    if (!result || !isIntegerArray(result.puzzle, CELL_COUNT, 0, 9)) return null;
    if (!isIntegerArray(result.solution, CELL_COUNT, 1, 9)) return null;
    const rules = Game.normalizeRules(result.rules || {});
    if (!Game.isRuleCombinationValid(rules)) return null;
    if (Game.countSolutions(result.puzzle, rules, 2) !== 1) return null;
    if (!Game.isSolved(result.solution, rules)) return null;
    return { ...result, rules };
  } catch (error) {
    return null;
  }
}

function saveDailyCache(dateString, result) {
  try {
    uni.setStorageSync(STORAGE_DAILY, {
      version: 1,
      date: dateString,
      result,
    });
  } catch (error) {
    // Ignore storage failures.
  }
}

/* ------------------------------------------------------------
   Library
   ------------------------------------------------------------ */

function createLibraryId() {
  return `game-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeLibraryName(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  return (text || '未命名题目').slice(0, 80);
}

function hasGameProgress() {
  if (!state || !state.hasGame) return false;
  if (state.dailyDate || state.difficulty === 'custom' || state.solved || state.revealed) return true;
  if (state.hints > 0) return true;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (state.puzzle[index] !== 0) continue;
    if (state.values[index] !== 0 || state.notes[index] !== 0) return true;
  }
  return false;
}

function defaultLibraryName() {
  if (state.dailyDate) return sanitizeLibraryName(`每日一题 ${state.dailyDate}`);
  if (state.difficulty === 'custom') return '自定义题面';
  return sanitizeLibraryName(`${difficultyLabel.value} · ${modeTitle.value}`);
}

function loadLibrary() {
  try {
    const saved = uni.getStorageSync(STORAGE_LIBRARY);
    if (!saved || saved.version !== 1 || !Array.isArray(saved.entries)) {
      library.value = [];
      return;
    }
    const entries = [];
    const seen = new Set();
    for (const rawEntry of saved.entries) {
      if (!rawEntry || typeof rawEntry !== 'object') continue;
      if (typeof rawEntry.id !== 'string' || seen.has(rawEntry.id)) continue;
      if (!rawEntry.game || typeof rawEntry.game !== 'object') continue;
      if (!validateSavedGame(rawEntry.game, { skipUniqueness: true })) continue;
      const createdAt = Number.isFinite(rawEntry.createdAt) ? rawEntry.createdAt : Date.now();
      const updatedAt = Number.isFinite(rawEntry.updatedAt) ? rawEntry.updatedAt : createdAt;
      entries.push({
        id: rawEntry.id,
        name: sanitizeLibraryName(rawEntry.name),
        favorite: Boolean(rawEntry.favorite),
        tags: sanitizeLibraryTags(rawEntry.tags),
        createdAt,
        updatedAt,
        game: { ...rawEntry.game, libraryId: rawEntry.id },
      });
      seen.add(rawEntry.id);
    }
    library.value = entries;
  } catch (error) {
    library.value = [];
  }
}

function saveLibrary() {
  if (restoringBackup) return;
  try {
    uni.setStorageSync(STORAGE_LIBRARY, {
      version: 1,
      entries: library.value,
    });
  } catch (error) {
    // Ignore quota failures.
  }
}

function pruneLibraryEntries(currentId) {
  while (library.value.length > MAX_LIBRARY_ENTRIES) {
    let removeIndex = -1;
    let oldest = Infinity;
    for (let index = 0; index < library.value.length; index += 1) {
      const entry = library.value[index];
      if (entry.id === currentId || entry.favorite) continue;
      if (entry.updatedAt < oldest) {
        oldest = entry.updatedAt;
        removeIndex = index;
      }
    }
    if (removeIndex < 0) break;
    library.value.splice(removeIndex, 1);
  }
}

function syncLibraryForCurrent(options) {
  if (!state || !state.hasGame) return null;
  const opts = options || {};
  const now = Date.now();
  let entry = state.libraryId
    ? library.value.find((item) => item.id === state.libraryId)
    : null;
  if (!entry) {
    if (!state.libraryId && !opts.force && !hasGameProgress()) return null;
    if (!state.libraryId) state.libraryId = createLibraryId();
    entry = {
      id: state.libraryId,
      name: sanitizeLibraryName(opts.name || defaultLibraryName()),
      favorite: false,
      tags: [],
      createdAt: now,
      updatedAt: now,
      game: null,
    };
    library.value.unshift(entry);
  } else if (typeof opts.name === 'string' && opts.name.trim()) {
    entry.name = sanitizeLibraryName(opts.name);
  }
  const payload = buildGameSavePayload();
  entry.game = payload;
  entry.updatedAt = now;
  pruneLibraryEntries(state.libraryId);
  saveLibrary();
  return { entry, payload };
}

function updateSolved(announce) {
  if (!state.hasGame || state.revealed) {
    state.solved = false;
    return;
  }
  const solved = Game.isSolved(state.values, state.rules);
  state.solved = solved;
  if (solved && !state.winAnnounced) {
    advanceClock();
    state.winAnnounced = true;
    state.paused = false;
    state.notesMode = false;
    state.multiSelect = false;
    state.selectedCells = state.selected >= 0 ? new Set([state.selected]) : new Set();
    recordSolveStats(stats, state, { challenge: prefs.challengeMode });
    saveStats();
    if (announce !== false) {
      setTimeout(showWinDialog, 220);
    }
  }
}

function showWinDialog() {
  const summary = `你用 ${formatTime(state.elapsed)} 完成了这道题，使用提示 ${state.hints} 次。`;
  try {
    uni.showModal({
      title: '数独完成',
      content: `${summary}要再来一题吗？`,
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
  sheets.stats = false;
  sheets.library = false;
  sheets.import = false;
  sheets.export = false;
  sheets.rule = false;
  sheets.backup = false;
  sheets.shortcuts = false;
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

function openRuleGuide() {
  if (generating.value) return;
  closeSheets();
  sheets.rule = true;
}

function openShortcuts() {
  if (!canUseH5Keyboard) return;
  closeSheets();
  sheets.shortcuts = true;
}

function openBackup() {
  closeSheets();
  refreshSafetyInfo();
  sheets.backup = true;
}

function togglePause() {
  if (!canPause.value) return;
  advanceClock();
  state.paused = !state.paused;
  if (!state.paused) resetTimerClock();
  saveGame();
}

function openStats() {
  if (generating.value) return;
  todayDate.value = localDateString();
  closeSheets();
  sheets.stats = true;
}

function openLibrary() {
  if (generating.value) return;
  if (state.hasGame) saveGame();
  closeSheets();
  sheets.library = true;
}

function openImport() {
  if (generating.value) return;
  closeSheets();
  sheets.import = true;
}

function openExport() {
  if (generating.value || !state.hasGame) {
    if (!state.hasGame) toast('先生成一道题目。');
    return;
  }
  closeSheets();
  sheets.export = true;
}

function readStorageValue(key) {
  try {
    return uni.getStorageSync(key);
  } catch (error) {
    return null;
  }
}

function buildCurrentBackup() {
  if (state.hasGame) saveGame();
  persistPrefs();
  saveStats();
  saveLibrary();
  return buildBackupDocument({
    game: readStorageValue(STORAGE_GAME) || (state.hasGame ? buildGameSavePayload() : null),
    prefs: readStorageValue(STORAGE_PREFS) || { ...prefs },
    stats: readStorageValue(STORAGE_STATS) || { ...stats },
    library: readStorageValue(STORAGE_LIBRARY) || { version: 1, entries: library.value },
    daily: readStorageValue(STORAGE_DAILY) || null,
  }, { appVersion: APP_VERSION });
}

function parseStoredSafety() {
  const encoded = readStorageValue(STORAGE_SAFETY);
  if (!encoded) return null;
  const parsed = decodeBackupArchive(encoded);
  return parsed && !parsed.error ? parsed : null;
}

function safetyViewFromParsed(parsed) {
  const exportedAt = parsed.backup && parsed.backup.exportedAt;
  const timestamp = exportedAt ? Date.parse(exportedAt) : NaN;
  return {
    exportedLabel: Number.isFinite(timestamp)
      ? formatTimestamp(timestamp)
      : (exportedAt || '时间未知'),
    summary: parsed.summary,
  };
}

function refreshSafetyInfo() {
  const parsed = parseStoredSafety();
  safetyInfo.value = parsed ? safetyViewFromParsed(parsed) : null;
}

function captureSafetySnapshot() {
  try {
    const document = buildCurrentBackup();
    uni.setStorageSync(STORAGE_SAFETY, encodeBackupArchive(document));
    safetyInfo.value = {
      exportedLabel: formatTimestamp(Date.now()),
      summary: summarizeBackup(document.data),
    };
    return true;
  } catch (error) {
    return false;
  }
}

function copyBackupJson(text) {
  try {
    uni.setClipboardData({
      data: text,
      success: () => toast('完整备份已复制到剪贴板。'),
      fail: () => toast('备份复制失败。', 2600),
    });
  } catch (error) {
    toast('备份复制失败。', 2600);
  }
}

function exportBackup(mode) {
  try {
    const document = buildCurrentBackup();
    const text = JSON.stringify(document, null, 2);
    if (mode === 'file') {
      const filename = backupDownloadName();
      saveBackupFileText(filename, text).then((result) => {
        if (result && result.mode === 'failed') {
          toast(result.label || '备份文件导出失败，已改为复制。', 3000);
          copyBackupJson(text);
          return;
        }
        toast((result && result.label) || '备份文件已导出。');
      }).catch((error) => {
        if (error && error.cancelled) return;
        toast((error && error.message) || '导出备份文件失败。', 3000);
      });
      return;
    }
    copyBackupJson(text);
  } catch (error) {
    toast('生成备份失败，请检查存储空间。', 2800);
  }
}

function applyBackupToStorage(backup, scope) {
  const data = backup.data || {};
  const targetScope = BACKUP_SCOPES.includes(scope) ? scope : 'all';
  if (targetScope === 'library') {
    uni.setStorageSync(STORAGE_LIBRARY, data.library || { version: 1, entries: [] });
    return;
  }
  if (targetScope === 'stats') {
    uni.setStorageSync(STORAGE_STATS, data.stats || createEmptyStats());
    if (data.daily) uni.setStorageSync(STORAGE_DAILY, data.daily);
    else uni.removeStorageSync(STORAGE_DAILY);
    return;
  }
  if (data.game) uni.setStorageSync(STORAGE_GAME, data.game);
  else uni.removeStorageSync(STORAGE_GAME);
  uni.setStorageSync(STORAGE_PREFS, data.prefs || {});
  uni.setStorageSync(STORAGE_STATS, data.stats || createEmptyStats());
  uni.setStorageSync(STORAGE_LIBRARY, data.library || { version: 1, entries: [] });
  if (data.daily) uni.setStorageSync(STORAGE_DAILY, data.daily);
  else uni.removeStorageSync(STORAGE_DAILY);
}

function reloadAfterRestore() {
  setTimeout(() => {
    // #ifdef H5
    window.location.reload();
    // #endif
    // #ifndef H5
    uni.reLaunch({
      url: '/pages/index/index',
      fail: () => {
        restoringBackup = false;
        toast('备份已恢复，请手动重新进入应用以载入数据。', 2800);
      },
    });
    // #endif
  }, 120);
}

function beginRestore(backup, scope) {
  if (!captureSafetySnapshot()) {
    toast('无法保存恢复前安全快照，本次恢复已取消。', 3200);
    return;
  }
  restoringBackup = true;
  try {
    applyBackupToStorage(backup, scope);
    sheets.backup = false;
    toast('备份已恢复，正在重新载入数据。', 1800);
    reloadAfterRestore();
  } catch (error) {
    restoringBackup = false;
    toast('恢复备份失败，请检查存储空间。', 3000);
  }
}

function restoreConfirmContent(parsed, scope) {
  const summary = parsed.summary || {};
  const safety = '恢复前会自动保存一份当前安全快照。';
  if (scope === 'library') {
    return `将用备份覆盖当前题库（备份中有 ${summary.libraryCount || 0} 局）。当前对局、战绩和偏好保持不变。${safety}`;
  }
  if (scope === 'stats') {
    return `将用备份覆盖当前战绩与每日进度（完成 ${summary.solved || 0} 局、每日 ${summary.dailyCount || 0} 天）。当前对局、题库和偏好保持不变。${safety}`;
  }
  return `将覆盖当前全部数据。备份包含：题库 ${summary.libraryCount || 0} 局、完成 ${summary.solved || 0} 局、每日 ${summary.dailyCount || 0} 天、当前${summary.hasGame ? '有' : '无'}对局。${safety}`;
}

function restoreBackup(payload) {
  const text = payload && typeof payload.text === 'string' ? payload.text : '';
  const scope = payload && BACKUP_SCOPES.includes(payload.scope) ? payload.scope : 'all';
  const parsed = parseBackupText(text);
  if (parsed.error) {
    toast(parsed.error, 3000);
    return;
  }
  const titles = {
    all: '恢复完整备份',
    library: '恢复题库',
    stats: '恢复战绩与每日进度',
  };
  try {
    uni.showModal({
      title: titles[scope] || titles.all,
      content: restoreConfirmContent(parsed, scope),
      confirmText: '覆盖恢复',
      cancelText: '取消',
      success: (result) => {
        if (result.confirm) beginRestore(parsed.backup, scope);
      },
    });
  } catch (error) {
    toast('无法打开恢复确认窗口。', 3000);
  }
}

function restoreSafetyBackup() {
  const parsed = parseStoredSafety();
  if (!parsed) {
    refreshSafetyInfo();
    toast('没有可用的安全快照。', 2600);
    return;
  }
  const view = safetyViewFromParsed(parsed);
  const summary = parsed.summary || {};
  const content = `将恢复到 ${view.exportedLabel} 的安全快照，并覆盖当前全部数据。备份包含：题库 ${summary.libraryCount || 0} 局、完成 ${summary.solved || 0} 局、每日 ${summary.dailyCount || 0} 天。恢复前会把当前数据保存为新的安全快照。`;
  try {
    uni.showModal({
      title: '恢复安全快照',
      content,
      confirmText: '恢复快照',
      cancelText: '取消',
      success: (result) => {
        if (result.confirm) beginRestore(parsed.backup, 'all');
      },
    });
  } catch (error) {
    toast('无法打开恢复确认窗口。', 3000);
  }
}

function saveCurrentToLibrary() {
  if (generating.value || !state.hasGame) return;
  const existing = state.libraryId
    ? library.value.find((entry) => entry.id === state.libraryId)
    : null;
  if (existing) {
    toast('当前题目已经保存在题库中。');
    return;
  }
  if (!state.libraryId) state.libraryId = createLibraryId();
  syncLibraryForCurrent({ force: true, name: defaultLibraryName() });
  saveGame();
  toast('已保存到题库。');
}

function openLibraryEntry(id) {
  if (generating.value) return;
  const entry = library.value.find((item) => item.id === id);
  if (!entry) return;
  if (entry.id === state.libraryId && state.hasGame) {
    toast('这是当前正在做的题目。');
    return;
  }
  advanceClock();
  if (state.hasGame) saveGame();
  if (!applySavedGameData(entry.game, { libraryId: entry.id })) {
    toast('这份存档已损坏，无法打开。', 2600);
    return;
  }
  saveGame();
  closeSheets();
  toast(`已打开存档：${entry.name}`);
}

function toggleLibraryFavorite(id) {
  const entry = library.value.find((item) => item.id === id);
  if (!entry) return;
  entry.favorite = !entry.favorite;
  saveLibrary();
}

function renameLibraryEntry(id, name) {
  const entry = library.value.find((item) => item.id === id);
  if (!entry) return;
  entry.name = sanitizeLibraryName(name);
  saveLibrary();
}

function removeLibraryEntry(id) {
  if (state.libraryId === id && state.hasGame) {
    toast('当前题目不能从题库删除。');
    return;
  }
  library.value = library.value.filter((entry) => entry.id !== id);
  saveLibrary();
  toast('已删除存档。');
}

function removeLibraryEntries(ids) {
  const idSet = new Set(Array.isArray(ids) ? ids : []);
  if (!idSet.size) return;
  let removed = 0;
  library.value = library.value.filter((entry) => {
    if (entry.id === state.libraryId && state.hasGame) return true;
    if (!idSet.has(entry.id)) return true;
    removed += 1;
    return false;
  });
  if (removed) {
    saveLibrary();
    toast(`已删除 ${removed} 局存档。`);
  }
}

function updateLibraryTags(id, tags) {
  const entry = library.value.find((item) => item.id === id);
  if (!entry) return;
  entry.tags = sanitizeLibraryTags(tags);
  entry.updatedAt = Date.now();
  saveLibrary();
  toast('标签已更新。');
}

function handleImported(payload) {
  if (generating.value || !payload || !payload.game) return;
  const name = sanitizeLibraryName(payload.name || '自定义题面');
  advanceClock();
  if (state.hasGame) saveGame();
  if (!activateGameData(payload.game, { libraryName: name })) {
    toast('导入失败，请稍后重试。', 2600);
    return;
  }
  closeSheets();
  toast('题面校验通过，已导入题库并开始作答。', 2600);
}

function startDaily() {
  if (generating.value) return;
  const date = localDateString();
  todayDate.value = date;
  if (state.hasGame && state.dailyDate === date && !state.solved && !state.revealed) {
    closeSheets();
    toast('正在做今日一题。');
    return;
  }
  const config = dailyConfigForDate(date);
  const cached = readDailyCache(date);
  closeSheets();
  if (cached) {
    applyResult(cached, {
      dailyDate: date,
      customClues: false,
      daily: true,
    });
    toast(`每日一题已就绪 · ${difficultyLabel.value} · ${state.clues} 个已知数`, 2400);
    return;
  }
  runGeneration(config.rules, config.difficulty, {
    dailyDate: date,
    rngSeed: config.seed,
    deterministic: true,
    daily: true,
    customClues: false,
  });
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

function applyResult(result, options) {
  const opts = options || {};
  const rules = Game.normalizeRules(result.rules || {});
  const difficultyKey = Game.DIFFICULTIES[result.difficulty] ? result.difficulty : 'medium';
  const clues = Number.isInteger(result.clues)
    ? result.clues
    : result.puzzle.filter((value) => value !== 0).length;
  const targetClues = Number.isInteger(result.targetClues)
    ? result.targetClues
    : (Number.isInteger(opts.targetClues)
      ? opts.targetClues
      : Game.targetCluesFor(difficultyKey, rules));
  state.hasGame = true;
  state.puzzle = result.puzzle.slice();
  state.solution = result.solution.slice();
  state.rules = rules;
  state.difficulty = difficultyKey;
  state.clues = clues;
  state.targetClues = targetClues;
  state.customClues = Boolean(opts.customClues);
  state.noGuess = Boolean(result.noGuess || opts.noGuess);
  state.dailyDate = typeof opts.dailyDate === 'string' ? opts.dailyDate : null;
  state.libraryId = null;
  state.values = result.puzzle.slice();
  state.notes = new Array(CELL_COUNT).fill(0);
  state.selected = -1;
  state.selectedCells = new Set();
  state.multiSelect = false;
  state.history = [];
  state.future = [];
  state.revealed = false;
  state.solved = false;
  state.paused = false;
  state.elapsed = 0;
  state.mistakes = 0;
  state.checked = false;
  state.notesMode = false;
  state.hints = 0;
  state.logicRating = Game.rateLogic(state.puzzle, state.rules);
  state.winAnnounced = false;
  ui.variant = rules.variant || '';
  for (const key of Game.RULE_KEYS) ui.rules[key] = Boolean(rules[key]);
  ui.difficulty = difficultyKey;
  ui.customClues = Boolean(opts.customClues);
  ui.noGuess = Boolean(state.noGuess);
  if (ui.customClues) ui.targetClues = targetClues;
  generationError.value = '';
  resetTimerClock();
  if (state.dailyDate) saveDailyCache(state.dailyDate, result);
  saveGame();
  persistPrefs();
}

function generateRequest(request) {
  // #ifdef H5
  return generatePuzzleAsync(request);
  // #endif
  // #ifndef H5
  return Promise.resolve().then(() => generatePuzzleWithRequirements(request));
  // #endif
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
  beginGeneration();
  nextTick(() => {
    setTimeout(() => {
      const request = {
        rules: normalizedRules,
        difficulty,
      };
      if (Number.isInteger(opts.targetClues)) request.targetClues = opts.targetClues;
      if (Number.isInteger(opts.rngSeed)) request.rngSeed = opts.rngSeed;
      if (opts.deterministic) request.deterministic = true;
      if (opts.noGuess) request.noGuess = true;
      generateRequest(request).then((result) => {
        if (!result) throw new Error('生成结果为空。');
        try {
          applyResult(result, opts);
        } catch (caught) {
          endGeneration();
          generationError.value = '题目载入失败，请重试。';
          toast(generationError.value, 3200);
          return;
        }
        endGeneration();
        if (opts.daily) {
          toast(`每日一题已就绪 · ${Game.difficultyMeta(result.difficulty).label} · ${result.clues} 个已知数`, 2400);
        } else if (!opts.initial) {
          toast(`新题已生成 · ${Game.difficultyMeta(result.difficulty).label} · ${result.clues} 个已知数`);
        }
      }).catch((caught) => {
        endGeneration();
        generationError.value = `生成失败：${(caught && caught.message) || '请稍后重试。'}`;
        if (!opts.initial) toast(generationError.value, 3200);
      });
    }, 70);
  });
}

function generateFromUi() {
  if (generating.value) return;
  const rules = buildUiRules();
  runGeneration(rules, ui.difficulty, {
    customClues: ui.customClues,
    targetClues: ui.customClues ? uiTargetClues.value : undefined,
    noGuess: ui.noGuess,
  });
}

function quickNewGame() {
  if (generating.value) return;
  if (!state.hasGame) {
    openGenerator();
    return;
  }
  const difficulty = Game.DIFFICULTIES[state.difficulty] ? state.difficulty : ui.difficulty;
  runGeneration(state.rules, difficulty, {
    customClues: state.customClues,
    targetClues: state.customClues ? state.targetClues : undefined,
    noGuess: state.noGuess,
  });
}

/* ------------------------------------------------------------
   Board interaction
   ------------------------------------------------------------ */

function selectCell(index) {
  if (!state.hasGame || generating.value || state.paused) return;
  if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) return;
  if (state.multiSelect) {
    state.selected = index;
    if (state.selectedCells.has(index)) state.selectedCells.delete(index);
    else state.selectedCells.add(index);
    return;
  }
  state.selected = index;
}

function toggleMultiSelect() {
  if (!canInput.value) return;
  if (state.multiSelect) {
    state.multiSelect = false;
    state.selectedCells = state.selected >= 0 ? new Set([state.selected]) : new Set();
    return;
  }
  state.multiSelect = true;
  state.selectedCells = state.selected >= 0 ? new Set([state.selected]) : new Set();
}

function selectUnit(kind) {
  if (!canInput.value || state.selected < 0) return;
  const reference = state.selected;
  const cells = [];
  if (kind === 'row') {
    const row = Math.floor(reference / 9);
    for (let col = 0; col < 9; col += 1) cells.push(row * 9 + col);
  } else if (kind === 'column') {
    const col = reference % 9;
    for (let row = 0; row < 9; row += 1) cells.push(row * 9 + col);
  } else if (kind === 'box') {
    const boxRow = Math.floor(Math.floor(reference / 9) / 3) * 3;
    const boxCol = Math.floor((reference % 9) / 3) * 3;
    for (let row = boxRow; row < boxRow + 3; row += 1) {
      for (let col = boxCol; col < boxCol + 3; col += 1) cells.push(row * 9 + col);
    }
  } else {
    return;
  }
  state.multiSelect = true;
  state.selectedCells = new Set(cells);
}

function clearMultiSelection() {
  if (!canInput.value || !state.multiSelect) return;
  state.selectedCells = new Set();
}

function placeValue(index, digit, options) {
  if (!state.hasGame || state.revealed) return;
  const opts = options || {};
  addHistory();
  state.values[index] = digit;
  state.notes[index] = 0;
  if (!opts.hints && digit !== state.solution[index]) state.mistakes += 1;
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

function toggleAutoCandidates() {
  if (!state.hasGame || generating.value) return;
  prefs.autoCandidates = !prefs.autoCandidates;
  if (prefs.autoCandidates) state.notesMode = false;
  persistPrefs();
}

function toggleRuleScope() {
  if (!ruleScopeAvailable.value || state.multiSelect) return;
  prefs.ruleScope = !prefs.ruleScope;
  persistPrefs();
}

function undo() {
  if (!canUndo.value) return;
  history.undo();
}

function redo() {
  if (!canRedo.value) return;
  history.redo();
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
  advanceClock();
  state.values = state.solution.slice();
  state.notes = new Array(CELL_COUNT).fill(0);
  state.history = [];
  state.future = [];
  state.revealed = true;
  state.solved = false;
  state.paused = false;
  state.checked = false;
  state.notesMode = false;
  state.multiSelect = false;
  state.selectedCells = state.selected >= 0 ? new Set([state.selected]) : new Set();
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

function readSharedGameFromUrl() {
  let shared = null;
  // #ifdef H5
  try {
    if (typeof window !== 'undefined' && window.location.search.includes('p=')) {
      const parsed = parseShareUrl(window.location.href);
      if (parsed && parsed.game) {
        shared = parsed.game;
      }
    }
  } catch (error) {
    shared = null;
  }
  if (shared) {
    try {
      window.history.replaceState(null, '', window.location.pathname + (window.location.hash || ''));
    } catch (error) {
      // Keep the original URL if history is unavailable.
    }
  }
  // #endif
  return shared;
}

function readSharedGameFromOptions(options) {
  // #ifdef MP-WEIXIN
  if (!options || typeof options !== 'object') return null;
  const keys = ['v', 'p', 's', 'd', 'r', 'va', 'm'];
  const encodedParts = [];
  const rawParts = [];
  for (const key of keys) {
    const value = options[key];
    if (value === undefined || value === null || value === '') continue;
    const text = String(value);
    encodedParts.push(`${key}=${encodeURIComponent(text)}`);
    rawParts.push(`${key}=${text}`);
  }
  for (const parts of [encodedParts, rawParts]) {
    if (!parts.length) continue;
    try {
      const parsed = parseShareUrl(`https://share.local/?${parts.join('&')}`);
      if (parsed && parsed.game) return parsed.game;
    } catch (error) {
      // Try the next query representation.
    }
  }
  // #endif
  return null;
}

function shareQueryForCurrentGame() {
  if (!state.hasGame) return '';
  try {
    const url = buildShareUrl({
      puzzle: state.puzzle,
      rules: state.rules,
      difficulty: state.difficulty,
    }, SHARE_BASE_URL);
    const queryIndex = url.indexOf('?');
    return queryIndex >= 0 ? url.slice(queryIndex + 1) : '';
  } catch (error) {
    return '';
  }
}

watch(() => prefs.darkMode, applyWindowTheme);

onLoad((options) => {
  loadPrefs();
  loadStats();
  loadLibrary();
  applyWindowTheme();
  todayDate.value = localDateString();
  startTimer();
  const shared = readSharedGameFromUrl() || readSharedGameFromOptions(options);
  if (shared && activateGameData(shared)) {
    toast('已打开分享的题面。');
  } else if (loadGame()) {
    // The saved state is loaded, including elapsed time and pause state.
  } else {
    runGeneration(Game.normalizeRules({}), 'medium', { initial: true });
  }
});

onShow(() => {
  setTimerPageVisible(true);
  todayDate.value = localDateString();
  startTimer();
});

onHide(() => {
  advanceClock();
  saveGame();
  setTimerPageVisible(false);
});

onUnload(() => {
  advanceClock();
  saveGame();
  setTimerPageVisible(false);
  stopTimer();
});

function focusBoardCell(index) {
  selectCell(index);
  // #ifdef H5
  nextTick(() => {
    const cells = document.querySelectorAll('.page-inner .board .cell');
    const target = cells[index];
    if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
  });
  // #endif
}

// #ifdef MP-WEIXIN
onShareAppMessage(() => {
  if (!state.hasGame) {
    return { title: '数独工坊', path: '/pages/index/index' };
  }
  const query = shareQueryForCurrentGame();
  const path = query && query.length <= 850
    ? `/pages/index/index?${query}`
    : '/pages/index/index';
  return {
    title: `${modeTitle.value} · ${difficultyLabel.value} · 数独工坊`,
    path,
  };
});
// #endif

useH5Keyboard({
  isBlocked: () => Boolean(
    !state.hasGame
    || generating.value
    || walkthroughVisible.value
    || state.paused
    || Object.values(sheets).some(Boolean),
  ),
  getSelected: () => state.selected,
  onSelect: focusBoardCell,
  onDigit: inputDigit,
  onErase: eraseSelected,
  onUndo: undo,
  onRedo: redo,
  onToggleNotes: toggleNotesMode,
  onShortcuts: openShortcuts,
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--paper);
}

.page-inner {
  box-sizing: border-box;
  width: 100%;
  max-width: 520px;
  margin: 0 auto;
  padding: 16rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
}

.panel {
  border: 1rpx solid var(--line);
  border-radius: 28rpx;
  background: var(--panel);
  box-shadow: 0 8rpx 28rpx rgba(38, 29, 18, 0.06);
}

.board-panel {
  padding: 20rpx 26rpx 18rpx;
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

.eyebrow {
  color: var(--accent);
  font-size: 19rpx;
  font-weight: 800;
  letter-spacing: 3rpx;
  line-height: 1.35;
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
  gap: 6rpx 12rpx;
  margin-top: 8rpx;
}

.meta-badge {
  padding: 4rpx 12rpx;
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
  font-size: 20rpx;
  line-height: 1.4;
}

.meta-status {
  color: var(--teal-deep);
  font-weight: 700;
}

.meta-challenge {
  color: var(--warning);
  font-weight: 700;
}

.meta-logic {
  color: var(--teal-deep);
  font-weight: 700;
}

.meta-daily {
  color: var(--accent-deep);
  font-weight: 700;
}

.hero-side {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: flex-end;
  gap: 8rpx;
}

.hero-timer {
  display: flex;
  align-items: center;
  gap: 4rpx;
  padding: 3rpx 8rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  background: var(--panel-soft);
}

.timer-display {
  display: flex;
  align-items: baseline;
  gap: 4rpx;
}

.timer-value {
  color: var(--ink);
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
  font-size: 26rpx;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.hero-timer .timer-pause {
  min-height: 56rpx;
  padding: 6rpx 12rpx;
  border-radius: 10rpx;
  font-size: 17rpx;
}

.timer-pause {
  flex: none;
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
  position: relative;
  margin-top: 20rpx;
}

.pause-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 30rpx;
  border-radius: 12rpx;
  color: var(--ink);
  text-align: center;
  background: rgba(243, 238, 227, 0.94);
  backdrop-filter: blur(4px);
}

.theme-dark .pause-overlay {
  background: rgba(20, 24, 27, 0.94);
}

.pause-symbol {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 84rpx;
  height: 84rpx;
  border: 3rpx solid var(--teal);
  border-radius: 50%;
  color: var(--teal-deep);
  font-size: 38rpx;
  font-weight: 800;
  line-height: 1;
}

.pause-title {
  margin-top: 16rpx;
  font-size: 34rpx;
  font-weight: 800;
}

.pause-copy {
  margin-top: 8rpx;
  color: var(--muted);
  font-size: 22rpx;
  line-height: 1.5;
}

.pause-resume {
  margin-top: 22rpx;
  min-height: 68rpx;
  padding: 0 28rpx;
  font-size: 24rpx;
}

.board-footer {
  margin-top: 12rpx;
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
  height: 6rpx;
  margin-top: 6rpx;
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
  margin-top: 10rpx;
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

.feature-nav {
  display: flex;
  gap: 6rpx;
  margin-top: 8rpx;
}

.feature-button {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-width: 0;
  min-height: 60rpx;
  padding: 8rpx 2rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  background: var(--panel-strong);
}

.feature-button.is-active {
  border-color: rgba(30, 114, 103, 0.45);
  background: var(--teal-soft);
}

.feature-name {
  color: var(--ink-2);
  font-size: 20rpx;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
}

.feature-button.is-active .feature-name {
  color: var(--teal-deep);
}

.play-panel {
  margin-top: 14rpx;
  padding: 18rpx;
}

.play-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.play-title {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  line-height: 1.25;
}

.tool-row {
  display: flex;
  justify-content: space-between;
  gap: 10rpx;
  margin-top: 12rpx;
}

.tool-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 84rpx;
  flex: 1;
  padding: 6rpx 4rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  color: var(--ink-soft);
  font-size: 19rpx;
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
  margin-bottom: 2rpx;
  font-size: 30rpx;
  line-height: 1;
}

.selection-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
  margin-top: 12rpx;
}

.selection-count {
  margin-left: auto;
  color: var(--muted);
  font-size: 20rpx;
  font-weight: 700;
}

.numpad {
  display: flex;
  flex-wrap: nowrap;
  gap: 4rpx;
  margin-top: 12rpx;
}

.number-button {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 0;
  min-width: 0;
  height: 84rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  color: var(--ink);
  background: var(--panel-strong);
}

.numpad.is-notes .number-button {
  color: var(--teal-deep);
  background: var(--teal-soft);
}

.number-value {
  font-family: Cambria, "Songti SC", "SimSun", Georgia, serif;
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1;
}

.number-count {
  position: absolute;
  right: 4rpx;
  bottom: 4rpx;
  color: var(--muted);
  font-size: 15rpx;
  line-height: 1;
}

.action-row {
  display: flex;
  justify-content: space-between;
  gap: 10rpx;
  margin-top: 6rpx;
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
  margin-top: 10rpx;
  padding: 10rpx 14rpx;
  border-radius: 12rpx;
  color: var(--muted);
  font-size: 19rpx;
  line-height: 1.45;
  background: var(--panel-soft);
}

@media (max-width: 340px) {
  .play-tip {
    display: none;
  }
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

.custom-clue-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  padding: 18rpx 20rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  background: var(--panel-soft);
}

.custom-clue-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.clue-control {
  margin-top: 14rpx;
  padding: 18rpx 20rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  background: var(--panel-soft);
}

.clue-stepper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24rpx;
}

.clue-step-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64rpx;
  height: 64rpx;
  border: 1rpx solid var(--line);
  border-radius: 50%;
  color: var(--ink);
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1;
  background: var(--panel-strong);
}

.clue-step-button.is-disabled {
  opacity: 0.3;
}

.clue-number {
  min-width: 100rpx;
  color: var(--ink);
  font-family: Cambria, "Songti SC", "SimSun", Georgia, serif;
  font-size: 44rpx;
  font-weight: 800;
  line-height: 1;
  text-align: center;
}

.clue-slider {
  margin: 12rpx 8rpx 0;
}

.clue-control .rule-note {
  margin-bottom: 0;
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

.update-banner {
  position: fixed;
  bottom: calc(18px + env(safe-area-inset-bottom));
  left: 50%;
  z-index: 850;
  display: flex;
  align-items: center;
  gap: 14rpx;
  padding: 12rpx 22rpx;
  border-radius: 999rpx;
  color: var(--panel);
  background: var(--ink);
  box-shadow: 0 12rpx 36rpx rgba(0, 0, 0, 0.22);
  transform: translateX(-50%);
}

.update-banner-title {
  font-size: 21rpx;
  font-weight: 800;
}

.update-banner-action {
  color: var(--gold);
  font-size: 21rpx;
  font-weight: 800;
}

.play-head-actions {
  display: flex;
  align-items: center;
  gap: 10rpx;
}

.desktop-keyboard-button,
.desktop-candidate-wrap {
  display: none;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (min-width: 1024px) {
  .page-inner {
    max-width: 1000px;
    padding: 24px 24px 40px;
  }

  .game-layout {
    display: grid;
    grid-template-columns: 560px 360px;
    justify-content: center;
    align-items: start;
    gap: 20px;
  }

  .board-panel {
    width: 560px;
  }

  .play-panel {
    position: sticky;
    top: 20px;
    margin-top: 0;
  }

  .desktop-keyboard-button {
    display: flex;
  }

  .desktop-candidate-wrap {
    display: block;
  }
}
</style>
