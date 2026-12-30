<script setup>
import { ref, watch, nextTick, onMounted, onBeforeUnmount, computed } from 'vue';
import {
  ImagePlus,
  Star,
  CalendarDays,
  ChevronDown,
  X,
  ArrowLeft,
  ArrowRight,
  Check,
  CloudSun,
  CircleSlash,
  Type,
  Tags,
  Undo2,
  History,
} from 'lucide-vue-next';
import Photo from './Photo.vue';
import QuickDate from './components/QuickDate.vue';
import QuickPhotos from './components/QuickPhotos.vue';
import {
  background,
  weatherGlyph as glyph,
  weatherCodes,
  weekday,
  quick,
  prepare,
  weathers,
  errorText,
  invoke,
} from './common';
const props = defineProps({
  dark: Boolean,
  weatherMotion: Boolean,
  scene: String,
  initial: Object,
  first: Boolean,
  caret: Object,
});
const emit = defineEmits(['saved', 'finish', 'busy', 'photo', 'history', 'error']);
const clone = (x) => JSON.parse(JSON.stringify(x));
const e = ref(clone(props.initial));
import PhotoWeather from './components/PhotoWeather.vue';
const weatherBox = ref();

function showWeather(ev) {
  const rect = ev.currentTarget.getBoundingClientRect(),
    el = weatherBox.value;
  if (el.matches(':popover-open')) return el.hidePopover();
  el.showPopover();
  el.style.left = Math.min(innerWidth - el.offsetWidth - 10, Math.max(10, rect.left - 55)) + 'px';
  el.style.top = Math.max(8, Math.min(innerHeight - el.offsetHeight - 8, rect.bottom + 8)) + 'px';
  el.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
}
function moveWeather(ev) {
  const step = { ArrowUp: -4, ArrowDown: 4, ArrowLeft: -1, ArrowRight: 1 }[ev.key];
  if (!step) return;
  ev.preventDefault();
  const keys = Array.from(weatherBox.value.querySelectorAll('button'));
  const index = keys.indexOf(document.activeElement);
  keys[(index + keys.length + step) % keys.length].focus();
}
const snapshot = clone(props.initial);
let savedEntry = clone(snapshot);
const versions = ref(null);
const showTitle = ref(!!e.value.title),
  showTags = ref(!!e.value.tags);
const picker = ref(),
  area = ref(),
  state = ref(''),
  problem = ref(''),
  uploading = ref(false),
  caption = ref(-1);
const attached = ref({}),
  files = new Map();
let timer,
  firstChange = true,
  dirty = false,
  running = null,
  stamp = 0,
  replace = -1,
  uploadTask;
const filled = computed(() => !!(e.value.text.trim() || e.value.title.trim() || e.value.photos.length));
const modified = computed(() => [
  e.value.text,
  e.value.title,
  e.value.date,
  e.value.star,
  e.value.tags,
  e.value.weather,
  JSON.stringify(e.value.photos),
  JSON.stringify(e.value.later),
]);
watch(
  modified,
  () => {
    dirty = true;
    stamp++;
    problem.value = '';
    clearTimeout(timer);
    state.value = '正在保存…';
    schedule();
    fit();
  },
  { flush: 'sync' },
);
let limit;
function schedule() {
  timer = setTimeout(() => flush().catch(() => {}), 350);
  limit ??= setTimeout(() => flush().catch(() => {}), 2000);
}
function fit() {
  if (quick) return;
  nextTick(() => {
    const el = area.value;
    if (el) {
      el.style.height = 'auto';
      el.style.height = Math.max(90, el.scrollHeight) + 'px';
    }
  });
}
let ro;
onMounted(() => {
  fit();
  area.value?.focus();
  if (props.caret?.id === e.value.id)
    nextTick(() => {
      area.value?.setSelectionRange(props.caret.cursor, props.caret.cursor);
      if (area.value) area.value.parentElement.scrollTop = props.caret.scroll;
    });
  if (quick) return;
  ro = new ResizeObserver(fit);
  ro.observe(area.value.parentElement);
});
onBeforeUnmount(() => {
  ro?.disconnect();
  clearTimeout(timer);
  clearTimeout(limit);
  for (const u of Object.values(attached.value)) URL.revokeObjectURL(u);
});
async function flush() {
  clearTimeout(timer);
  clearTimeout(limit);
  limit = null;
  if (uploadTask) await uploadTask;
  if (running) await running;
  if (!dirty) return;
  if (!filled.value && !e.value.rev) {
    state.value = '';
    dirty = false;
    return;
  }
  if (!filled.value || !e.value.date) {
    problem.value = filled.value ? '请选择有效日期。' : '请保留正文或照片，或还原本次编辑。';
    state.value = '';
    throw Error(problem.value);
  }
  const seq = stamp,
    entry = clone(e.value);
  const upload = entry.photos.map((p) => files.get(p.id)).filter(Boolean);
  running = window.journal
    .invoke('save', { entry, files: upload, snapshot: firstChange })
    .then((result) => {
      for (const f of upload) files.delete(f.id);
      Object.assign(e.value, result);
      firstChange = false;
      dirty = seq !== stamp;
      savedEntry = { ...entry, ...result };
      emit('saved', savedEntry);
      if (!dirty) {
        state.value = '已存到本机';
        problem.value = '';
      }
    })
    .catch((err) => {
      problem.value = '还没保存。' + errorText(err);
      state.value = '';
      throw err;
    })
    .finally(() => (running = null));
  await running;
  if (dirty) await flush();
}
async function done() {
  try {
    await flush();
    emit('finish', clone(e.value));
  } catch {}
}
function choose(index = -1) {
  if (uploading.value) return;
  replace = index;
  picker.value.multiple = !quick || index < 0;
  picker.value.value = '';
  picker.value.click();
}
function add(input, at = -1) {
  if (uploading.value) return;
  const chosen = Array.from(input);
  if (!chosen.length) return;
  uploading.value = true;
  emit('busy', true);
  uploadTask = (async () => {
    let fails = [];
    for (const f of chosen)
      try {
        const p = await prepare(f);
        if (e.value.photos.some((x) => x.id === p.photo.id)) {
          URL.revokeObjectURL(p.preview);
          fails.push(f.name + ' 已在这篇里');
          continue;
        }
        const oldUrl = attached.value[p.photo.id];
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        files.set(p.photo.id, p.file);
        attached.value[p.photo.id] = p.preview;
        if (at >= 0) {
          e.value.photos.splice(at, 1, p.photo);
          at = -1;
        } else e.value.photos.push(p.photo);
      } catch (err) {
        fails.push(f.name + ' · ' + errorText(err));
      }
    if (fails.length) emit('error', fails.join(' / '));
  })().finally(() => {
    uploadTask = null;
    uploading.value = false;
    emit('busy', false);
  });
  return uploadTask;
}
function paste(ev) {
  if (ev.clipboardData.files.length && !ev.clipboardData.getData('text/plain')) {
    ev.preventDefault();
    add(ev.clipboardData.files);
  }
}
function swap(i, n) {
  const a = e.value.photos;
  [a[i], a[n]] = [a[n], a[i]];
  caption.value = n;
}
function restore(v) {
  firstChange = true;
  const before = e.value;
  e.value = { ...clone(v), rev: before.rev, lastHistory: before.lastHistory };
  showTitle.value = !!v.title;
  showTags.value = !!v.tags;
  versions.value = null;
}
async function history() {
  await flush();
  versions.value = await invoke('history', e.value.id);
}
function recover() {
  restore(savedEntry);
  dirty = false;
  problem.value = '';
  state.value = '已还原到上次保存';
}
function focus() {
  area.value?.focus();
}
function position() {
  return {
    id: e.value.id,
    cursor: area.value?.selectionStart,
    scroll: area.value?.parentElement.scrollTop,
  };
}
const sheet = ref('');
const photoIndex = ref(0);
const photoSheet = ref();
const tray = ref();
const dateButton = ref();
const canRemove = computed(
  () => e.value.photos.length > 1 || !!e.value.text.trim() || !!e.value.title.trim(),
);
const count = computed(() => Array.from(e.value.text.replace(/\s/g, '')).length);
function openPhoto(i) {
  photoIndex.value = i;
  sheet.value = 'photo';
}
function leaveSheet() {
  const previous = sheet.value;
  sheet.value = '';
  nextTick(() => {
    const target =
      previous === 'date'
        ? dateButton.value
        : tray.value?.querySelectorAll('.mini-photo')[photoIndex.value];
    (target || area.value)?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
}
function back() {
  if (!sheet.value) return false;
  if (photoSheet.value) photoSheet.value.back();
  else leaveSheet();
  return true;
}
function setDate(value) {
  e.value.date = value;
  sheet.value = '';
  nextTick(focus);
}
function movePhoto(index, delta) {
  const target = index + delta;
  if (!e.value.photos[target] || uploading.value) return;
  swap(index, target);
  photoIndex.value = target;
}
function removePhoto(index) {
  if (uploading.value || !canRemove.value) return;
  e.value.photos.splice(index, 1);
  photoIndex.value = Math.min(index, e.value.photos.length - 1);
  leaveSheet();
}
function trayKey(event, i) {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step) return;
  event.preventDefault();
  tray.value?.querySelectorAll('.mini-photo')[i + step]?.focus();
}
function quickSave(event) {
  if (
    !quick ||
    event.isComposing ||
    event.keyCode === 229 ||
    !event.ctrlKey ||
    event.key.toLowerCase() !== 's'
  )
    return;
  event.preventDefault();
  if (!event.repeat) flush().catch(() => {});
}
defineExpose({ flush, add, focus, done, position, back });
</script>
<template>
  <section
    class="editor"
    :class="{ initial: first, quick, illustrated: e.photos.length && !quick }"
    @paste="paste"
    @keydown="quickSave"
  >
    <QuickDate v-if="sheet === 'date'" :date="e.date" @back="leaveSheet" @select="setDate" />
    <QuickPhotos
      v-else-if="sheet === 'photo'"
      ref="photoSheet"
      :photos="e.photos"
      :urls="attached"
      :index="photoIndex"
      :busy="uploading"
      :can-remove="canRemove"
      @select="photoIndex = $event"
      @move="movePhoto"
      @remove="removePhoto"
      @replace="choose"
      @caption="e.photos[photoIndex].caption = $event"
      @back="leaveSheet"
    />
    <div v-show="!sheet" class="writecol">
      <div v-if="quick" class="quick-bar quick-meta">
        <button
          ref="dateButton"
          type="button"
          class="quick-date"
          aria-label="记录日期"
          @click="sheet = 'date'"
        >
          <CalendarDays /><time :datetime="e.date">{{ e.date.replaceAll('-', ' / ') }}</time>
          <span>{{ weekday(e.date) }}</span
          ><ChevronDown />
        </button>
        <span v-if="count" class="quick-count">{{ count }} 字</span>
        <button
          type="button"
          class="quick-flag"
          :aria-pressed="e.star"
          :title="e.star ? '取消星标' : '加星标'"
          @click="e.star = !e.star"
        >
          <Star :fill="e.star ? 'currentColor' : 'none'" />
        </button>
      </div>
      <div v-else class="datebar flex">
        <label class="datepick"
          ><b class="bigDate">{{ (e.date || snapshot.date).slice(8) }}</b
          ><span class="monthDate"
            >{{ (e.date || snapshot.date).slice(0, 4) }} 年
            {{ +(e.date || snapshot.date).slice(5, 7) }} 月<em>{{
              weekday(e.date || snapshot.date)
            }}</em></span
          ><ChevronDown /><input
            type="date"
            v-model="e.date"
            @click="$event.target.showPicker()"
            aria-label="记录日期"
        /></label>
        <div class="push"></div>
        <button @click="e.star = !e.star" :class="{ gold: e.star }" title="星标">
          <Star :fill="e.star ? 'currentColor' : 'none'" />
        </button>
      </div>
      <div class="subtools flex" v-if="!quick">
        <button
          @click="
            showTitle = true;
            $nextTick(() => $refs.heading.focus());
          "
        >
          <Type />{{ showTitle ? '标题' : '加标题' }}
        </button>
        <button
          class="weatherpick"
          aria-label="天气"
          popovertarget="dayweather"
          @click.prevent="showWeather"
        >
          <component :is="glyph[e.weather] || CloudSun" />{{ e.weather || '天气' }}<ChevronDown />
        </button>
        <div
          id="dayweather"
          popover="auto"
          ref="weatherBox"
          class="weatherGrid"
          aria-label="选择天气"
          role="group"
          @keydown="moveWeather"
        >
          <button
            v-for="v in [...weathers, '']"
            :aria-pressed="e.weather === v"
            @click="
              e.weather = v;
              weatherBox.hidePopover();
              focus();
            "
          >
            <component :is="glyph[v] || CircleSlash" />{{ v || '不填' }}
          </button>
        </div>
        <button @click="showTags = !showTags" :class="{ active: showTags }"><Tags />标签</button>
      </div>
      <input
        v-if="showTitle"
        class="writeheading"
        v-model="e.title"
        placeholder="标题（可选）"
        maxlength="200"
        ref="heading"
      />
      <input
        v-if="showTags"
        class="tagline"
        v-model="e.tags"
        placeholder="写下标签，用空格分隔"
        maxlength="250"
      />
      <textarea
        ref="area"
        class="bodyfield"
        v-model="e.text"
        :placeholder="first ? '写下第一篇…' : quick ? '现在想到的，随手记下来…' : '写下今天想记住的事…'"
        @keydown.ctrl.enter.prevent="!$event.isComposing && done()"
        aria-label="正文"
      ></textarea>
    </div>
    <div v-if="quick && e.photos.length" v-show="!sheet" class="quick-attachments">
      <div class="photo-strip" ref="tray" role="group" aria-label="随手记照片">
        <button
          v-for="(photo, i) in e.photos"
          class="mini-photo"
          :key="photo.id"
          type="button"
          :title="photo.caption || photo.name"
          :aria-label="'编辑第 ' + (i + 1) + ' 张照片'"
          @click="openPhoto(i)"
          @keydown="trayKey($event, i)"
        >
          <img :src="attached[photo.id]" alt="" draggable="false" />
          <span v-if="photo.caption" aria-hidden="true"></span>
        </button>
      </div>
      <button type="button" class="manage-photos" @click="openPhoto(0)">
        共 {{ e.photos.length }} 张<ChevronDown />
      </button>
    </div>
    <div v-else-if="e.photos.length" class="arrange">
      <div
        class="arranged"
        :class="{ solo: e.photos.length === 1 }"
        v-for="(p, i) in e.photos"
        :key="p.id"
      >
        <img v-if="attached[p.id]" :src="attached[p.id]" :alt="p.name" /><Photo v-else :photo="p" />
        <div class="flex phototools">
          <button v-if="i" @click="swap(i, i - 1)" title="前移"><ArrowLeft /></button
          ><button v-if="i < e.photos.length - 1" @click="swap(i, i + 1)" title="后移">
            <ArrowRight />
          </button>
          <button @click="caption = caption === i ? -1 : i">题记</button
          ><button @click="choose(i)">替换</button
          ><button @click="e.photos.splice(i, 1)" title="从本篇移除"><X /></button>
        </div>
        <input
          v-if="caption === i || p.caption"
          v-model="p.caption"
          placeholder="给照片写一句话"
          maxlength="500"
        />
      </div>
    </div>
    <button v-else-if="!quick" class="photoLeaf" @click="choose()" title="选择照片">
      <img
        v-if="scene !== 'paper'"
        :src="background(+(e.date || snapshot.date).slice(5, 7), dark, scene)"
        alt=""
      />
      <PhotoWeather
        v-if="weatherMotion && weatherCodes[e.weather]"
        :code="weatherCodes[e.weather]"
        :day="1"
        :focus="1"
      />
      <span class="addPlate"><ImagePlus /> 选一张照片，或拖到这里</span>
    </button>
    <footer v-show="!sheet" class="edfoot">
      <p class="error" v-if="problem">
        {{ problem }} <button @click="flush().catch(() => {})">重试</button
        ><button v-if="e.rev" @click="recover">还原已存</button
        ><button @click="invoke('fallback', e.title + '\n' + e.text)">另存文字</button>
      </p>
      <div class="flex">
        <input
          ref="picker"
          type="file"
          hidden
          accept="image/jpeg,image/png,image/webp"
          multiple
          @change="add($event.target.files, replace)"
        />
        <button class="addPicture" @click="choose()" :disabled="uploading">
          <ImagePlus />{{ uploading ? '正在放入…' : '放照片' }}
        </button>
        <button v-if="!quick && e.rev" @click="history" title="历史版本"><History /></button>
        <button v-if="!quick && snapshot.rev" @click="restore(snapshot)" title="还原本次修改">
          <Undo2 />
        </button>
        <span class="push saved" role="status">{{ state }}</span>
        <button
          class="primary"
          :title="quick ? 'Ctrl + Enter 保存并收起' : undefined"
          @click="done"
          :disabled="uploading"
        >
          <Check />{{ quick ? (filled && state !== '已存到本机' ? '保存并收起' : '收起') : '完成' }}
        </button>
      </div>
    </footer>
    <div class="veil" v-if="versions" @click.self="versions = null">
      <div class="panel">
        <div class="flex">
          <h2>历史版本</h2>
          <button class="push" @click="versions = null"><X /></button>
        </div>
        <p v-if="!versions.length">还没有较早的版本。</p>
        <div class="version" v-for="v in versions">
          <small>{{ new Date(v.at).toLocaleString() }} · {{ v.entry.photos.length }} 张照片</small>
          <h3>{{ v.entry.title }}</h3>
          <p>{{ v.entry.text }}</p>
          <button class="outline" @click="restore(v.entry)">恢复这一版</button>
        </div>
      </div>
    </div>
  </section>
</template>
