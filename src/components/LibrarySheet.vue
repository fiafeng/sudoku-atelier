<template>
  <BottomSheet
    :visible="visible"
    title="我的题库"
    subtitle="解题进度会自动保存到这里，也可以收藏、命名、添加标签或导入新题面。"
    kicker="LIBRARY"
    @close="$emit('close')"
  >
    <view class="library-toolbar">
      <view
        class="secondary-button library-toolbar-button"
        :class="{ 'is-disabled': !hasGame }"
        hover-class="is-pressed"
        @tap="$emit('save-current')"
      >{{ saveLabel }}</view>
      <view class="secondary-button library-toolbar-button" hover-class="is-pressed" @tap="$emit('import')">导入题面</view>
      <view
        class="secondary-button library-toolbar-button"
        :class="{ 'is-active': batchMode }"
        hover-class="is-pressed"
        @tap="toggleBatch"
      >{{ batchMode ? '退出批量' : '批量管理' }}</view>
    </view>

    <text class="library-summary">{{ summary }}</text>

    <view class="library-search-row">
      <text class="library-search-icon">⌕</text>
      <input
        v-model="searchText"
        class="library-search-input"
        confirm-type="search"
        placeholder="搜索题目、规则、难度或标签"
      />
      <view v-if="searchText" class="library-search-clear" hover-class="is-pressed" @tap="searchText = ''">×</view>
    </view>

    <view class="library-filter-bar">
      <view class="library-filter-toggle" hover-class="is-pressed" @tap="filtersOpen = !filtersOpen">
        <text>筛选</text>
        <text v-if="activeFilterCount" class="filter-count">{{ activeFilterCount }}</text>
        <text class="filter-caret">{{ filtersOpen ? '收起' : '展开' }}</text>
      </view>
      <view v-if="hasActiveFilters" class="library-filter-clear" hover-class="is-pressed" @tap="clearAllFilters">清除筛选</view>
    </view>

    <view v-if="filtersOpen" class="filter-panel">
      <view class="filter-group">
        <text class="filter-group-label">状态</text>
        <view class="filter-chips">
          <view
            v-for="item in statusOptions"
            :key="item.key"
            class="filter-chip"
            :class="{ 'is-active': filterStatus === item.key }"
            hover-class="is-pressed"
            @tap="filterStatus = item.key"
          >{{ item.label }}</view>
        </view>
      </view>
      <view v-if="difficultyOptions.length" class="filter-group">
        <text class="filter-group-label">难度</text>
        <view class="filter-chips">
          <view
            class="filter-chip"
            :class="{ 'is-active': filterDifficulty === '' }"
            hover-class="is-pressed"
            @tap="filterDifficulty = ''"
          >全部</view>
          <view
            v-for="item in difficultyOptions"
            :key="item.key"
            class="filter-chip"
            :class="{ 'is-active': filterDifficulty === item.key }"
            hover-class="is-pressed"
            @tap="filterDifficulty = item.key"
          >{{ item.label }}</view>
        </view>
      </view>
      <view v-if="ruleOptions.length" class="filter-group">
        <text class="filter-group-label">玩法</text>
        <view class="filter-chips">
          <view
            class="filter-chip"
            :class="{ 'is-active': filterRule === '' }"
            hover-class="is-pressed"
            @tap="filterRule = ''"
          >全部</view>
          <view
            v-for="item in ruleOptions"
            :key="item.key"
            class="filter-chip"
            :class="{ 'is-active': filterRule === item.key }"
            hover-class="is-pressed"
            @tap="filterRule = item.key"
          >{{ item.label }}</view>
        </view>
      </view>
      <view v-if="logicOptions.length" class="filter-group">
        <text class="filter-group-label">逻辑</text>
        <view class="filter-chips">
          <view
            class="filter-chip"
            :class="{ 'is-active': filterLogic === '' }"
            hover-class="is-pressed"
            @tap="filterLogic = ''"
          >全部</view>
          <view
            v-for="item in logicOptions"
            :key="item.key"
            class="filter-chip"
            :class="{ 'is-active': filterLogic === item.key }"
            hover-class="is-pressed"
            @tap="filterLogic = item.key"
          >{{ item.label }}</view>
        </view>
      </view>
      <view v-if="tagOptions.length" class="filter-group">
        <text class="filter-group-label">标签</text>
        <view class="filter-chips">
          <view
            class="filter-chip"
            :class="{ 'is-active': filterTag === '' }"
            hover-class="is-pressed"
            @tap="filterTag = ''"
          >全部</view>
          <view
            v-for="tag in tagOptions"
            :key="tag"
            class="filter-chip"
            :class="{ 'is-active': filterTag === tag }"
            hover-class="is-pressed"
            @tap="filterTag = tag"
          >#{{ tag }}</view>
        </view>
      </view>
    </view>

    <view v-if="batchMode" class="batch-bar">
      <text class="batch-count">已选 {{ selectedIds.length }} 局</text>
      <view class="batch-action" hover-class="is-pressed" @tap="selectAllVisible">{{ allVisibleSelected ? '取消全选' : '全选' }}</view>
      <view class="batch-action" hover-class="is-pressed" @tap="clearSelection">清空</view>
      <view
        class="batch-action is-danger"
        :class="{ 'is-disabled': selectedIds.length === 0 }"
        hover-class="is-pressed"
        @tap="confirmBatchDelete"
      >删除所选</view>
    </view>

    <view v-if="filteredEntries.length" class="library-list">
      <view
        v-for="entry in filteredEntries"
        :key="entry.id"
        class="library-item"
        :class="{
          'is-current': entry.current,
          'is-selected': batchMode && selectedIdSet.has(entry.id),
          'is-batch': batchMode,
        }"
        @tap="handleItemTap(entry)"
      >
        <view class="library-item-head">
          <view v-if="batchMode" class="batch-check" :class="{ 'is-disabled': entry.current }">
            <text v-if="selectedIdSet.has(entry.id)">✓</text>
          </view>
          <view class="library-title-wrap">
            <text class="library-star">{{ entry.favorite ? '★' : '☆' }}</text>
            <text class="library-name">{{ entry.name }}</text>
            <text v-if="entry.current" class="library-current">当前</text>
          </view>
          <text class="library-time">{{ entry.updatedLabel }}</text>
        </view>
        <text class="library-meta">{{ entry.meta }}</text>

        <view v-if="entry.tags && entry.tags.length" class="library-tags">
          <text
            v-for="tag in entry.tags"
            :key="tag"
            class="library-tag"
            :class="{ 'is-active': filterTag === tag }"
            hover-class="is-pressed"
            @tap.stop="filterByTag(tag)"
          >#{{ tag }}</text>
        </view>

        <view v-if="editingId === entry.id" class="rename-row">
          <input
            v-model="editingName"
            class="rename-input"
            :maxlength="80"
            placeholder="输入新的名称"
          />
          <view class="rename-button is-primary" hover-class="is-pressed" @tap="confirmRename(entry)">保存</view>
          <view class="rename-button" hover-class="is-pressed" @tap="cancelRename">取消</view>
        </view>
        <view v-else-if="taggingId === entry.id" class="rename-row">
          <input
            v-model="taggingValue"
            class="rename-input"
            :maxlength="120"
            placeholder="用逗号分隔，最多 5 个"
          />
          <view class="rename-button is-primary" hover-class="is-pressed" @tap="confirmTags(entry)">保存</view>
          <view class="rename-button" hover-class="is-pressed" @tap="cancelTags">取消</view>
        </view>
        <view v-else-if="!batchMode" class="library-actions">
          <view
            v-if="!entry.current"
            class="item-action"
            hover-class="is-pressed"
            @tap="$emit('open', entry.id)"
          >打开</view>
          <view class="item-action" hover-class="is-pressed" @tap="$emit('favorite', entry.id)">
            {{ entry.favorite ? '取消收藏' : '收藏' }}
          </view>
          <view class="item-action" hover-class="is-pressed" @tap="startRename(entry)">重命名</view>
          <view class="item-action" hover-class="is-pressed" @tap="startTags(entry)">标签</view>
          <view
            v-if="!entry.current"
            class="item-action is-danger"
            hover-class="is-pressed"
            @tap="confirmDelete(entry)"
          >删除</view>
        </view>
      </view>
    </view>
    <view v-else class="library-empty">
      <text class="empty-title">{{ entries.length ? '没有符合条件的题目' : '题库还是空的' }}</text>
      <text class="empty-copy">{{ entries.length ? '可以调整搜索词或清除筛选，再试一次。' : '开始解题后会自动保存；也可以导入一个自定义题面。' }}</text>
      <view v-if="entries.length" class="empty-clear-button" hover-class="is-pressed" @tap="clearAllFilters">清除筛选</view>
    </view>
  </BottomSheet>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import BottomSheet from './BottomSheet.vue';
import { filterLibraryEntries, parseLibraryTagInput, sanitizeLibraryTags } from '../core/library.js';

const props = defineProps({
  visible: Boolean,
  entries: { type: Array, default: () => [] },
  hasGame: Boolean,
  saveLabel: { type: String, default: '保存当前题目' },
});

const emit = defineEmits([
  'close',
  'save-current',
  'import',
  'open',
  'favorite',
  'rename',
  'remove',
  'remove-many',
  'tags',
]);
const editingId = ref(null);
const editingName = ref('');
const taggingId = ref(null);
const taggingValue = ref('');
const searchText = ref('');
const filtersOpen = ref(false);
const filterStatus = ref('all');
const filterDifficulty = ref('');
const filterRule = ref('');
const filterLogic = ref('');
const filterTag = ref('');
const batchMode = ref(false);
const selectedIds = ref([]);

const statusOptions = [
  { key: 'all', label: '全部' },
  { key: 'favorite', label: '收藏' },
  { key: 'active', label: '进行中' },
  { key: 'done', label: '已完成' },
];

const filteredEntries = computed(() => filterLibraryEntries(props.entries, {
  search: searchText.value,
  status: filterStatus.value,
  difficulty: filterDifficulty.value,
  rule: filterRule.value,
  logic: filterLogic.value,
  tag: filterTag.value,
}));
const selectedIdSet = computed(() => new Set(selectedIds.value));

const difficultyOptions = computed(() => {
  const seen = new Map();
  for (const entry of props.entries) {
    if (entry.difficultyKey && entry.difficultyLabel) seen.set(entry.difficultyKey, entry.difficultyLabel);
  }
  return Array.from(seen.entries()).map(([key, label]) => ({ key, label }));
});

const ruleOptions = computed(() => {
  const seen = new Map();
  for (const entry of props.entries) {
    if (entry.ruleKey && entry.ruleLabel) seen.set(entry.ruleKey, entry.ruleLabel);
  }
  return Array.from(seen.entries()).map(([key, label]) => ({ key, label }));
});

const tagOptions = computed(() => {
  const tags = [];
  for (const entry of props.entries) {
    for (const tag of entry.tags || []) {
      if (!tags.includes(tag)) tags.push(tag);
    }
  }
  return tags;
});

const logicOptions = computed(() => {
  const seen = new Map();
  for (const entry of props.entries) {
    if (entry.logicKey && entry.logicLabel) seen.set(entry.logicKey, entry.logicLabel);
  }
  return Array.from(seen.entries()).map(([key, label]) => ({ key, label }));
});

const activeFilterCount = computed(() => {
  let count = 0;
  if (filterStatus.value !== 'all') count += 1;
  if (filterDifficulty.value) count += 1;
  if (filterRule.value) count += 1;
  if (filterLogic.value) count += 1;
  if (filterTag.value) count += 1;
  return count;
});
const hasActiveFilters = computed(() => activeFilterCount.value > 0 || Boolean(searchText.value.trim()));
const allVisibleSelected = computed(() => {
  const selectable = filteredEntries.value.filter((entry) => !entry.current);
  return selectable.length > 0 && selectable.every((entry) => selectedIdSet.value.has(entry.id));
});

const summary = computed(() => {
  const total = props.entries.length;
  if (total === 0) return '题库还是空的。';
  const favorites = props.entries.filter((entry) => entry.favorite).length;
  if (hasActiveFilters.value) {
    return `共 ${total} 局 · 已收藏 ${favorites} 局 · 当前显示 ${filteredEntries.value.length} 局`;
  }
  return `共 ${total} 局 · 已收藏 ${favorites} 局`;
});

watch(() => props.visible, (visible) => {
  if (!visible) resetLocalState();
});

watch([searchText, filterStatus, filterDifficulty, filterRule, filterLogic, filterTag], () => {
  if (batchMode.value) selectedIds.value = [];
});

function resetLocalState() {
  editingId.value = null;
  editingName.value = '';
  taggingId.value = null;
  taggingValue.value = '';
  searchText.value = '';
  filtersOpen.value = false;
  filterStatus.value = 'all';
  filterDifficulty.value = '';
  filterRule.value = '';
  filterLogic.value = '';
  filterTag.value = '';
  batchMode.value = false;
  selectedIds.value = [];
}

function clearAllFilters() {
  searchText.value = '';
  filterStatus.value = 'all';
  filterDifficulty.value = '';
  filterRule.value = '';
  filterLogic.value = '';
  filterTag.value = '';
}

function toggleBatch() {
  batchMode.value = !batchMode.value;
  selectedIds.value = [];
  editingId.value = null;
  taggingId.value = null;
}

function clearSelection() {
  selectedIds.value = [];
}

function toggleSelected(entry) {
  if (!batchMode.value || entry.current) return;
  if (selectedIdSet.value.has(entry.id)) selectedIds.value = selectedIds.value.filter((id) => id !== entry.id);
  else selectedIds.value = [...selectedIds.value, entry.id];
}

function handleItemTap(entry) {
  if (batchMode.value) toggleSelected(entry);
}

function selectAllVisible() {
  if (!batchMode.value) return;
  if (allVisibleSelected.value) {
    selectedIds.value = [];
    return;
  }
  selectedIds.value = filteredEntries.value.filter((entry) => !entry.current).map((entry) => entry.id);
}

function confirmBatchDelete() {
  if (!selectedIds.value.length) return;
  const ids = selectedIds.value.slice();
  try {
    uni.showModal({
      title: '批量删除存档',
      content: `确定删除选中的 ${ids.length} 局吗？当前对局不会被删除。`,
      confirmText: '删除',
      cancelText: '取消',
      success: (result) => {
        if (!result.confirm) return;
        selectedIds.value = [];
        emit('remove-many', ids);
      },
    });
  } catch (error) {
    selectedIds.value = [];
    emit('remove-many', ids);
  }
}

function filterByTag(tag) {
  filterTag.value = tag;
  filtersOpen.value = true;
}

function startRename(entry) {
  editingId.value = entry.id;
  editingName.value = entry.name;
  taggingId.value = null;
}

function cancelRename() {
  editingId.value = null;
  editingName.value = '';
}

function confirmRename(entry) {
  const name = String(editingName.value || '').trim();
  if (!name) {
    showToast('名称不能为空。');
    return;
  }
  const id = entry.id;
  editingId.value = null;
  editingName.value = '';
  emit('rename', id, name.slice(0, 80));
}

function startTags(entry) {
  taggingId.value = entry.id;
  taggingValue.value = (entry.tags || []).join(', ');
  editingId.value = null;
}

function cancelTags() {
  taggingId.value = null;
  taggingValue.value = '';
}

function confirmTags(entry) {
  const tags = sanitizeLibraryTags(parseLibraryTagInput(taggingValue.value));
  const id = entry.id;
  taggingId.value = null;
  taggingValue.value = '';
  emit('tags', id, tags);
}

function confirmDelete(entry) {
  if (entry.current) return;
  try {
    uni.showModal({
      title: '删除存档',
      content: `确定删除“${entry.name}”吗？`,
      confirmText: '删除',
      cancelText: '取消',
      success: (result) => {
        if (result.confirm) emit('remove', entry.id);
      },
    });
  } catch (error) {
    emit('remove', entry.id);
  }
}

function showToast(title) {
  try {
    uni.showToast({ title, icon: 'none' });
  } catch (error) {
    // Ignore toast failures.
  }
}
</script>

<style scoped>
.library-toolbar {
  display: flex;
  gap: 10rpx;
  margin-bottom: 16rpx;
}

.library-toolbar-button {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 70rpx;
  padding: 0 8rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  color: var(--ink-soft);
  font-size: 20rpx;
  font-weight: 700;
  background: var(--panel-strong);
}

.library-toolbar-button.is-disabled {
  opacity: 0.36;
}

.library-toolbar-button.is-active {
  border-color: transparent;
  color: #fffaf3;
  background: var(--teal);
}

.library-summary {
  display: block;
  margin-bottom: 14rpx;
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.5;
}

.library-search-row {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 0 16rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  background: var(--panel-strong);
}

.library-search-icon {
  color: var(--muted);
  font-size: 30rpx;
  line-height: 1;
}

.library-search-input {
  flex: 1;
  height: 70rpx;
  color: var(--ink);
  font-size: 22rpx;
}

.library-search-clear {
  padding: 8rpx;
  color: var(--muted);
  font-size: 28rpx;
  line-height: 1;
}

.library-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  margin-top: 12rpx;
}

.library-filter-toggle {
  display: flex;
  align-items: center;
  gap: 8rpx;
  color: var(--teal-deep);
  font-size: 21rpx;
  font-weight: 700;
}

.filter-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 30rpx;
  height: 30rpx;
  padding: 0 6rpx;
  border-radius: 999rpx;
  color: #fffaf3;
  font-size: 18rpx;
  background: var(--teal);
}

.filter-caret {
  color: var(--muted);
  font-size: 19rpx;
  font-weight: 400;
}

.library-filter-clear {
  color: var(--accent-deep);
  font-size: 20rpx;
}

.filter-panel {
  margin-top: 12rpx;
  padding: 14rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  background: var(--panel-soft);
}

.filter-group + .filter-group {
  margin-top: 12rpx;
}

.filter-group-label {
  display: block;
  margin-bottom: 6rpx;
  color: var(--muted);
  font-size: 18rpx;
  font-weight: 700;
}

.filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.filter-chip {
  padding: 7rpx 14rpx;
  border: 1rpx solid var(--line);
  border-radius: 999rpx;
  color: var(--ink-soft);
  font-size: 19rpx;
  line-height: 1.3;
  background: var(--panel-strong);
}

.filter-chip.is-active {
  border-color: transparent;
  color: #fffaf3;
  background: var(--teal);
}

.batch-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 12rpx;
  padding: 12rpx 14rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  background: var(--panel-soft);
}

.batch-count {
  margin-right: auto;
  color: var(--ink-soft);
  font-size: 20rpx;
  font-weight: 700;
}

.batch-action {
  padding: 7rpx 14rpx;
  border: 1rpx solid var(--line);
  border-radius: 999rpx;
  color: var(--teal-deep);
  font-size: 19rpx;
  font-weight: 700;
  background: var(--panel-strong);
}

.batch-action.is-danger {
  color: var(--accent-deep);
}

.batch-action.is-disabled {
  opacity: 0.36;
}

.library-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  margin-top: 14rpx;
}

.library-item {
  padding: 20rpx;
  border: 1rpx solid var(--line);
  border-radius: 18rpx;
  background: var(--panel-soft);
}

.library-item.is-current {
  border-color: rgba(30, 114, 103, 0.45);
  background: var(--teal-tint);
}

.library-item.is-selected {
  border-color: var(--teal);
  box-shadow: 0 0 0 2rpx rgba(30, 114, 103, 0.2);
}

.library-item.is-batch {
  cursor: pointer;
}

.library-item-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12rpx;
}

.batch-check {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 38rpx;
  height: 38rpx;
  border: 2rpx solid var(--line-strong);
  border-radius: 10rpx;
  color: #fffaf3;
  font-size: 23rpx;
  line-height: 1;
}

.library-item.is-selected .batch-check {
  border-color: transparent;
  background: var(--teal);
}

.batch-check.is-disabled {
  opacity: 0.3;
}

.library-title-wrap {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx;
  min-width: 0;
}

.library-star {
  color: var(--gold);
  font-size: 28rpx;
  line-height: 1.1;
}

.library-name {
  color: var(--ink);
  font-size: 24rpx;
  font-weight: 800;
  line-height: 1.4;
  word-break: break-all;
}

.library-current {
  padding: 2rpx 10rpx;
  border-radius: 999rpx;
  color: var(--teal-deep);
  font-size: 18rpx;
  font-weight: 700;
  background: var(--teal-soft);
}

.library-time {
  flex: none;
  color: var(--muted-2);
  font-size: 18rpx;
  line-height: 1.5;
}

.library-meta {
  display: block;
  margin-top: 6rpx;
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.55;
}

.library-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 10rpx;
}

.library-tag {
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  color: var(--teal-deep);
  font-size: 18rpx;
  font-weight: 700;
  background: var(--teal-soft);
}

.library-tag.is-active {
  color: #fffaf3;
  background: var(--teal);
}

.library-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 14rpx;
}

.item-action {
  padding: 7rpx 16rpx;
  border: 1rpx solid var(--line);
  border-radius: 999rpx;
  color: var(--teal-deep);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.3;
  background: var(--panel-strong);
}

.item-action.is-danger {
  color: var(--accent-deep);
}

.rename-row {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 14rpx;
}

.rename-input {
  flex: 1;
  min-width: 0;
  height: 64rpx;
  padding: 0 14rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  color: var(--ink);
  font-size: 22rpx;
  background: var(--panel-strong);
}

.rename-button {
  flex: none;
  padding: 12rpx 16rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  color: var(--ink-soft);
  font-size: 20rpx;
  font-weight: 700;
  background: var(--panel-strong);
}

.rename-button.is-primary {
  border-color: transparent;
  color: #fffaf3;
  background: var(--teal);
}

.library-empty {
  display: flex;
  flex-direction: column;
  padding: 48rpx 24rpx;
  border: 1rpx dashed var(--line-strong);
  border-radius: 18rpx;
  text-align: center;
  background: var(--panel-soft);
}

.empty-title {
  color: var(--ink);
  font-size: 28rpx;
  font-weight: 800;
}

.empty-copy {
  margin-top: 10rpx;
  color: var(--muted);
  font-size: 22rpx;
  line-height: 1.55;
}

.empty-clear-button {
  align-self: center;
  margin-top: 18rpx;
  padding: 10rpx 20rpx;
  border-radius: 999rpx;
  color: #fffaf3;
  font-size: 20rpx;
  font-weight: 700;
  background: var(--teal);
}
</style>
