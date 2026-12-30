<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { YearHighlight } from '@/shared/types/entities';
import { Star, ArrowUp, ArrowDown, Check } from '@element-plus/icons-vue';
import AppDialog from '@/shared/components/AppDialog.vue';
import ResourceState from '@/shared/components/ResourceState.vue';
import AppImage from '@/shared/components/AppImage.vue';
import { mediaThumbnailUrl } from '@/shared/utils/media';
import { fetchYearHighlightCandidates } from '../../api/yearProfile.api';

const props = defineProps<{ year: number; disabled: boolean }>();
const selected = defineModel<YearHighlight[]>({ required: true });
const labels = { diary: '日记', event: '事件', photo: '照片' };
const type = ref<YearHighlight['type']>('diary');
const open = ref(false);
const page = ref(1);
const pageSize = 12;
const rows = ref<YearHighlight[]>([]);
const total = ref(0);
const loading = ref(false);
const error = ref<string>();
let requestId = 0;
const selection = computed(() => new Set(selected.value.map((item) => `${item.type}:${item.id}`)));
const canAdd = computed(() => selected.value.length < 20);

async function load() {
  const id = ++requestId;
  loading.value = true;
  error.value = undefined;
  try {
    const result = await fetchYearHighlightCandidates(props.year, type.value, page.value, pageSize);
    if (id !== requestId) return;
    rows.value = result.records;
    total.value = result.total;
  } catch (cause) {
    if (id === requestId)
      error.value = cause instanceof Error ? cause.message : '暂时无法读取可选记录。';
  } finally {
    if (id === requestId) loading.value = false;
  }
}

function pickType(next: YearHighlight['type']) {
  type.value = next;
  page.value = 1;
  void load();
}

function choosePage(next: number) {
  page.value = next;
  void load();
}

function add(item: YearHighlight) {
  if (canAdd.value && !selection.value.has(`${item.type}:${item.id}`))
    selected.value = [...selected.value, item];
}

function reorder(index: number, target: number) {
  const next = [...selected.value];
  const [item] = next.splice(index, 1);
  if (!item) return;
  next.splice(target, 0, item);
  selected.value = next;
}

watch(
  () => props.year,
  () => {
    if (open.value) pickType(type.value);
  },
);
</script>

<template>
  <button
    type="button"
    class="pick-moments"
    aria-haspopup="dialog"
    :disabled="disabled"
    @click="
      open = true;
      load();
    "
  >
    <Star />年度精选{{ selected.length ? ' · ' + selected.length : '' }}
  </button>
  <AppDialog
    v-if="open"
    :visible="open"
    :title="year + ' 年 · 年度精选'"
    :icon="Star"
    width="920px"
    @close="open = false"
  >
    <div class="highlight-editor">
      <div class="chosen">
        <h2 role="status">
          已选 {{ selected.length }} / 20 <small v-if="selected.length">按此顺序展示</small>
        </h2>
        <ol v-if="selected.length" class="selected-highlights">
          <li v-for="(item, index) in selected" :key="`${item.type}:${item.id}`">
            <span class="number">{{ index + 1 }}</span>
            <span class="item-name" :title="item.title || labels[item.type]">
              <small>{{ labels[item.type] }}{{ item.date ? ' · ' + item.date : '' }}</small>
              <span>{{ item.title || labels[item.type] }}</span>
            </span>
            <button
              type="button"
              class="quiet-button"
              :disabled="disabled || index === 0"
              title="上移"
              :aria-label="'上移第 ' + (index + 1) + ' 项'"
              @click="reorder(index, index - 1)"
            >
              <ArrowUp />
            </button>
            <button
              type="button"
              class="quiet-button"
              :disabled="disabled || index === selected.length - 1"
              title="下移"
              :aria-label="'下移第 ' + (index + 1) + ' 项'"
              @click="reorder(index, index + 1)"
            >
              <ArrowDown />
            </button>
            <button
              type="button"
              class="quiet-button"
              :disabled="disabled"
              :aria-label="'移除第 ' + (index + 1) + ' 项'"
              @click="selected = selected.filter((_, position) => position !== index)"
            >
              移除
            </button>
          </li>
        </ol>
        <p v-else class="picked-empty"><Star aria-hidden="true" />从当年日记、事件或全相册中挑选。</p>
      </div>
      <div class="highlight-picker">
        <div class="picker-actions" role="group" aria-label="可选记录类型">
          <button
            v-for="(label, key) in labels"
            :key="key"
            type="button"
            class="quiet-button"
            :aria-pressed="type === key"
            :title="key === 'photo' ? '全部相册照片（含未标日期）' : year + ' 年的' + label"
            :disabled="disabled"
            @click="pickType(key)"
          >
            {{ label }}
          </button>
        </div>
        <ResourceState :loading="loading" :error="error" @retry="load">
          <p v-if="!rows.length">这一页没有可选记录。</p>
          <ul v-else class="candidate-highlights">
            <li v-for="item in rows" :key="item.id">
              <AppImage
                v-if="item.type === 'photo'"
                class="candidate-photo"
                :src="mediaThumbnailUrl(item.id)"
                alt=""
              />
              <span class="item-name" :title="item.title || labels[item.type]">
                <small v-if="item.date">{{ item.date }}</small>
                <span>{{ item.title || labels[item.type] }}</span>
              </span>
              <button
                type="button"
                class="quiet-button"
                :disabled="disabled || !canAdd || selection.has(`${item.type}:${item.id}`)"
                @click="add(item)"
              >
                <template v-if="selection.has(`${item.type}:${item.id}`)"
                  ><Check aria-hidden="true" />已选</template
                >
                <template v-else>添加</template>
              </button>
            </li>
          </ul>
        </ResourceState>
      </div>
    </div>
    <template #footer>
      <div v-if="total > pageSize" class="highlight-pages" :inert="loading || disabled">
        <button
          type="button"
          class="quiet-button"
          :disabled="disabled || page === 1"
          @click="choosePage(page - 1)"
        >
          上一页
        </button>
        <span>{{ page }} / {{ Math.ceil(total / pageSize) }}</span>
        <button
          type="button"
          class="quiet-button"
          :disabled="disabled || page * pageSize >= total"
          @click="choosePage(page + 1)"
        >
          下一页
        </button>
      </div>
      <span v-if="!canAdd" role="status">已选满 20 项</span>
      <button class="primary-link" type="button" @click="open = false">完成挑选</button>
    </template>
  </AppDialog>
</template>

<style scoped>
.pick-moments {
  display: flex;
  align-items: center;
  gap: 6px;
  background: none;
  color: var(--accent-deep);
  border: none;
  font: var(--type-meta);
}
.pick-moments:hover {
  text-decoration: underline;
}
.pick-moments svg {
  width: 17px;
}
.highlight-editor {
  display: grid;
  grid-template-columns: 1fr 1fr;
  height: clamp(228px, calc(var(--page-height) - 228px), 418px);
  gap: 18px;
}
.chosen,
.highlight-picker {
  display: flex;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  gap: 10px;
}
.chosen {
  order: 1;
  border-left: 1px solid var(--line);
  padding-left: 18px;
}
.chosen h2 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0;
  min-height: 42px;
  color: var(--warm);
  font: 600 15px/1.5 var(--font-sans);
}
.chosen h2 small {
  color: var(--muted);
  font: var(--type-meta);
}
.picked-empty {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  flex: 1;
  gap: 14px;
  color: var(--muted);
  border: 1px dashed var(--line-strong);
  border-radius: 14px;
  font: var(--type-meta);
  text-align: center;
  padding: 12px;
  margin: 0;
}
.picked-empty svg {
  width: 32px;
  color: var(--warm);
}
.picker-actions,
.highlight-pages {
  display: flex;
  align-items: center;
  gap: 6px;
}
.picker-actions {
  padding: 4px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.picker-actions .quiet-button {
  flex: 1;
  border: 0;
  min-height: 32px;
  background: none;
  padding: 4px;
  border-radius: 8px;
}
.picker-actions .quiet-button:hover {
  background: var(--accent-soft);
}
.picker-actions .quiet-button[aria-pressed='true'] {
  color: var(--on-accent);
  background: var(--accent);
}
.selected-highlights,
.candidate-highlights {
  overflow: auto;
  overscroll-behavior: contain;
  min-height: 0;
  padding: 0 8px 0 0;
  list-style: none;
  margin: 0;
}
.highlight-editor li {
  display: flex;
  gap: 6px;
  align-items: center;
  min-height: 60px;
  padding: 7px 2px;
  border-bottom: 1px solid var(--line);
}
.highlight-editor li:last-child {
  border: 0;
}
.number {
  color: var(--warm);
  min-width: 20px;
  text-align: center;
  font: 600 16px/1 var(--font-numeral);
}
.item-name {
  flex: 1;
  min-width: 0;
  color: var(--ink);
  font: 500 14px/1.6 var(--font-sans);
}
.item-name > * {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.item-name small {
  color: var(--muted);
  font: 400 12px/1.6 var(--font-sans);
  font-variant-numeric: tabular-nums;
}
.highlight-editor li .quiet-button {
  padding: 0 9px;
  min-height: 32px;
  font-size: 13px;
  border-radius: 9px;
}
.highlight-editor li .quiet-button svg {
  width: 15px;
}
.selected-highlights li button[title] {
  width: 30px;
  padding: 0;
}
.selected-highlights li button:last-child:hover {
  color: var(--danger);
  border-color: currentColor;
}
.candidate-highlights li .quiet-button {
  white-space: nowrap;
  flex: none;
  min-width: 64px;
  color: var(--accent-deep);
  gap: 4px;
}
.candidate-highlights li .quiet-button:has(svg) {
  background: var(--accent-soft);
  opacity: 1;
  border-color: transparent;
}
.candidate-photo {
  width: 58px;
  flex: none;
  border-radius: 7px;
}
.highlight-pages {
  gap: 14px;
  margin-right: auto;
  color: var(--ink-2);
  font: var(--type-meta);
  font-variant-numeric: tabular-nums;
}
@media (max-width: 800px) {
  .highlight-editor {
    gap: 12px;
    grid-template-columns: 0.92fr 1.08fr;
  }
  .chosen {
    padding-left: 12px;
  }
  .highlight-editor li {
    gap: 4px;
  }
  .candidate-photo {
    width: 45px;
  }
  .highlight-editor li .quiet-button {
    padding: 0 6px;
  }
  .candidate-highlights li .quiet-button {
    min-width: 60px;
  }
  .selected-highlights li button[title] {
    width: 26px;
  }
}
</style>
