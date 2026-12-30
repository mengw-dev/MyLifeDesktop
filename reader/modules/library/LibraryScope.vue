<script setup lang="ts">
import { computed, ref } from 'vue';
import { Calendar } from '@element-plus/icons-vue';
import AppDialog from '@/shared/components/AppDialog.vue';
import { stages } from '@/local/catalog';
import { vaultStatus } from '@/local/session';
import { useRoute, useRouter } from 'vue-router';
import { validDateKey } from '@/shared/utils/date';
import SearchDateRange from '@/modules/search/components/SearchDateRange.vue';
import LifeStageSelect from '@/modules/life-stage/components/LifeStageSelect.vue';
import type { SearchScope } from '@/modules/search/scope';

const props = defineProps<{ scope?: SearchScope }>();
const emit = defineEmits<{ apply: [scope: SearchScope] }>();
const open = ref(false);
const from = ref('');
const to = ref('');
const stageId = ref('');
const invalid = computed(
  () =>
    (from.value && !validDateKey(from.value)) ||
    (to.value && !validDateKey(to.value)) ||
    (from.value && to.value && from.value > to.value),
);
const route = useRoute(),
  router = useRouter();
function createStage() {
  if (invalid.value) return;
  const back = router.resolve({
    name: 'library',
    query: {
      ...route.query,
      from: from.value || undefined,
      to: to.value || undefined,
      stageId: undefined,
      item: undefined,
      focusDate: undefined,
      page: undefined,
      chapter: undefined,
      cursor: undefined,
      at: undefined,
      until: undefined,
    },
  });
  void router.push({
    name: 'manage-stages',
    query: { fromCatalog: back.fullPath },
    state: { createStage: true },
  });
}
function show() {
  from.value = props.scope?.from ?? '';
  to.value = props.scope?.to ?? '';
  stageId.value = props.scope?.stageId ?? '';
  open.value = true;
}
function apply(clear = false) {
  if (!clear && invalid.value) return;
  open.value = false;
  emit(
    'apply',
    clear
      ? {}
      : {
          from: from.value || undefined,
          to: to.value || undefined,
          stageId: stageId.value || undefined,
        },
  );
}
</script>

<template>
  <button
    type="button"
    class="scope-trigger"
    aria-label="日期与阶段"
    aria-haspopup="dialog"
    :class="{ active: scope }"
    @click="show"
  >
    <template v-if="scope">已筛选</template>
    <template v-else
      ><span class="full-label">日期与阶段</span><span class="short-label">筛选</span></template
    >
  </button>
  <AppDialog :visible="open" :icon="Calendar" title="日期与阶段" width="780px" @close="open = false">
    <form v-if="open" id="library-scope" @submit.prevent="apply()">
      <SearchDateRange v-model:from="from" v-model:to="to">
        <p v-if="!stages().length" class="no-stage">
          还没有创建人生阶段
          <button
            v-if="!vaultStatus().guest"
            type="button"
            class="quiet-button"
            :disabled="!!invalid"
            @click="createStage"
          >
            新建阶段
          </button>
        </p>
        <LifeStageSelect v-else v-model="stageId" empty-label="全部阶段" />
      </SearchDateRange>
    </form>
    <template #footer>
      <button
        type="button"
        class="quiet-button clear-scope"
        :disabled="!scope && !from && !to && !stageId"
        @click="apply(true)"
      >
        清除筛选
      </button>
      <button class="primary-link" type="submit" form="library-scope" :disabled="!!invalid">
        应用筛选
      </button>
    </template>
  </AppDialog>
</template>

<style scoped>
.short-label {
  display: none;
}
@container (max-width:289px) {
  .full-label {
    display: none;
  }
  .short-label {
    display: inline;
  }
}
.no-stage {
  display: flex;
  align-items: center;
  gap: 8px;
}
.no-stage {
  margin: 0;
  justify-content: space-between;
  color: var(--muted);
  font-size: 13px;
}
.no-stage button {
  min-height: 36px;
}
.clear-scope {
  margin-right: auto;
}
.scope-trigger {
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--accent-deep);
  padding: 6px;
  min-height: 36px;
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
}
@media (pointer: coarse) {
  .scope-trigger {
    min-height: 44px;
  }
}
.scope-trigger:is(:hover, .active) {
  color: var(--accent-deep);
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}
</style>
