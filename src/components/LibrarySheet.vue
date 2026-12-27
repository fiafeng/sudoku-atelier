<template>
  <BottomSheet
    :visible="visible"
    title="我的题库"
    subtitle="解题进度会自动保存到这里，也可以收藏、命名或导入新题面。"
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
    </view>

    <text class="library-summary">{{ summary }}</text>

    <view v-if="entries.length" class="library-list">
      <view
        v-for="entry in entries"
        :key="entry.id"
        class="library-item"
        :class="{ 'is-current': entry.current }"
      >
        <view class="library-item-head">
          <view class="library-title-wrap">
            <text class="library-star">{{ entry.favorite ? '★' : '☆' }}</text>
            <text class="library-name">{{ entry.name }}</text>
            <text v-if="entry.current" class="library-current">当前</text>
          </view>
          <text class="library-time">{{ entry.updatedLabel }}</text>
        </view>
        <text class="library-meta">{{ entry.meta }}</text>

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
        <view v-else class="library-actions">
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
      <text class="empty-title">题库还是空的</text>
      <text class="empty-copy">开始解题后会自动保存；也可以导入一个自定义题面。</text>
    </view>
  </BottomSheet>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import BottomSheet from './BottomSheet.vue';

const props = defineProps({
  visible: Boolean,
  entries: { type: Array, default: () => [] },
  hasGame: Boolean,
  saveLabel: { type: String, default: '保存当前题目' },
});

const emit = defineEmits(['close', 'save-current', 'import', 'open', 'favorite', 'rename', 'remove']);
const editingId = ref(null);
const editingName = ref('');

const summary = computed(() => {
  const total = props.entries.length;
  const favorites = props.entries.filter((entry) => entry.favorite).length;
  return total === 0 ? '题库还是空的。' : `共 ${total} 局 · 已收藏 ${favorites} 局`;
});

watch(() => props.visible, (visible) => {
  if (!visible) {
    editingId.value = null;
    editingName.value = '';
  }
});

function startRename(entry) {
  editingId.value = entry.id;
  editingName.value = entry.name;
}

function cancelRename() {
  editingId.value = null;
  editingName.value = '';
}

function confirmRename(entry) {
  const name = String(editingName.value || '').trim();
  if (!name) {
    try {
      uni.showToast({ title: '名称不能为空。', icon: 'none' });
    } catch (error) {
      // Ignore toast failures.
    }
    return;
  }
  const id = entry.id;
  editingId.value = null;
  editingName.value = '';
  emit('rename', id, name.slice(0, 80));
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
</script>

<style scoped>
.library-toolbar {
  display: flex;
  gap: 12rpx;
  margin-bottom: 16rpx;
}

.library-toolbar-button {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 70rpx;
  padding: 0 12rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  color: var(--ink-soft);
  font-size: 22rpx;
  font-weight: 700;
  background: var(--panel-strong);
}

.library-toolbar-button.is-disabled {
  opacity: 0.36;
}

.library-summary {
  display: block;
  margin-bottom: 16rpx;
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.5;
}

.library-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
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

.library-item-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14rpx;
}

.library-title-wrap {
  display: flex;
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
</style>
