<script setup lang="ts">
import {computed,ref} from 'vue'
import { ChevronRight, FolderOpen, LockKeyhole, Monitor } from 'lucide-vue-next'
import '@/styles/workspace.css'
import {desktop} from '@/local/session'
import AppearanceFields from '@/shared/components/AppearanceFields.vue'
import { readingLight, readingLights, setReadingLight } from '@/shared/composables/useReadingLight'
import { useTheme } from '@/shared/composables/useTheme'
import TimelineScenePicker from '@/modules/timeline/components/TimelineScenePicker.vue'
import RecordKind from '@/shared/components/RecordKind.vue'
import samplePhoto from '@/assets/reading-sample.webp'
import CoverSettings from '@/modules/yearbook/components/CoverSettings.vue'
import ReadingModes from '../components/ReadingModes.vue'
import ReadingPreferences from '../components/ReadingPreferences.vue'
const localSections = [
  { name:'隐私', icon:LockKeyhole, caption:'管理登录与编辑密码' },
  { name:'资料', icon:FolderOpen, caption:'整本备份、恢复、导出与原图核对' },
  { name:'桌面', icon:Monitor, caption:'随手记快捷键与托盘' },
]
const chapter = ref('appearance')
const preference = ref<'paper' | 'reading' | 'opening'>('paper')
const preferenceGroups = { paper: '纸张与色调', reading: '阅读', opening: '开卷' } as const
const sections = computed(() => [
  { id: 'appearance', title: '装帧与阅读' },
  { id: 'scene', title: '长卷风景' },
  {id:'local',title:'本机资料与隐私'}
])
const papers = { grain: '书纸', plain: '平滑', linen: '亚麻', velvet: '丝绒', xuan: '宣纸' } as const
const { isDark, night, setNight, paper, setPaper } = useTheme()
const nightOptions = [
  { value: 'plum', label: '墨紫' },
  { value: 'warm', label: '暖棕' },
  { value: 'neutral', label: '中性' },
] as const
</script>

<template>
  <section class="app-page account-page scroll-page">
    <header class="workspace-heading">
      <h1>装帧与设置</h1>
      <nav aria-label="设置栏目">
        <button v-for="section in sections" :key="section.id" type="button" :aria-pressed="chapter === section.id"
          @click="chapter = section.id">{{ section.title }}</button>
      </nav>
    </header>
    <div class="settings-layout scroll-content" :key="chapter" :class="{ single: chapter !== 'appearance' }" role="region" tabindex="0" aria-label="设置内容">
      <aside v-if="chapter === 'appearance'" class="preview-rail" aria-label="当前外观样张">
        <div class="preview-page book-paper" :data-light="readingLight">
          <p class="preview-eyebrow">阅读样张</p>
          <h2>校门外还有一段路</h2>
          <p class="preview-body">交完钥匙和校园卡，柜门还是开着。我又上楼去关了一下。周航下午还要去学院，说以后回来再吃二食堂。</p>
          <img class="preview-scene" :src="samplePhoto" alt="">
          <p class="preview-meta">2026 年 6 月 24 日　<RecordKind type="diary" /></p>
        </div>
      </aside>
      <div class="settings-chapters">
        <section v-show="chapter === 'appearance'" class="settings-panel" aria-label="装帧与阅读">
          <div class="chapter-body preferences">
            <div class="preference-tabs" role="group" aria-label="阅读设置分组">
              <button v-for="(label, key) in preferenceGroups" :key="key" type="button"
                :aria-pressed="preference === key" @click="preference = key">{{ label }}</button>
            </div>
            <div v-show="preference === 'paper'">
              <AppearanceFields show-theme-label part="theme" />
              <p class="appearance-note">登录页和年鉴共用主题。点击湖面上方的日月也能切换昼夜。</p>
              <div class="pref-row">
                <h3>书页质感</h3>
                <fieldset class="night-options materials" aria-label="书页质感">
                  <label v-for="(label, key) in papers" :key="key">
                    <input type="radio" name="paper-feel" :value="key" :checked="paper === key" @change="setPaper(key)">
                    <span><i class="texture-sample" :class="key" aria-hidden="true" />{{ label }}</span>
                  </label>
                </fieldset>
              </div>
              <div v-if="isDark" class="pref-row">
                <h3>深色色调</h3>
                <fieldset class="night-options" aria-label="深色色调">
                  <label v-for="option in nightOptions" :key="option.value">
                    <input type="radio" name="night-tint" :value="option.value" :checked="night === option.value" @change="setNight(option.value)">
                    <span>{{ option.label }}</span>
                  </label>
                </fieldset>
              </div>
            </div>
            <ReadingModes v-show="preference === 'reading'" />
            <ReadingPreferences v-show="preference !== 'paper'" :opening="preference === 'opening'" />
            <div v-show="preference === 'reading'">
              <div class="pref-row">
                <h3>页边光影</h3>
                <fieldset class="night-options" aria-label="页边光影">
                  <label v-for="(label, key) in readingLights" :key="key">
                    <input type="radio" name="reading-light" :checked="readingLight === key" @change="setReadingLight(key)">
                    <span>{{ label }}</span>
                  </label>
                </fieldset>
              </div>
              <AppearanceFields part="motion" />
              <p class="appearance-note">减少登录页、长卷和书页的动画，保留阅读与翻页功能。</p>
            </div>
            <div v-show="preference === 'opening'"><CoverSettings /></div>
          </div>
        </section>
        <section v-show="chapter === 'scene'" class="settings-panel" aria-label="长卷风景">
          <div class="chapter-body">
            <TimelineScenePicker v-if="chapter === 'scene'" />
          </div>
        </section>
        <section v-if="chapter === 'local'" class="settings-panel local-sections">
          <div v-for="item in localSections" :key="item.name" class="security-row">
            <span class="local-icon"><component :is="item.icon" :size="21" aria-hidden="true" /></span>
            <div><h3>{{ item.name }}</h3><p>{{ item.caption }}</p></div>
            <button type="button" class="local-open" aria-haspopup="dialog" @click="desktop('settings', item.name)">
              打开{{ item.name }}设置<ChevronRight :size="16" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  </section>
</template>

<style scoped>
.local-sections { padding-block:6px; }
.local-icon, .local-open { display:inline-flex; align-items:center; justify-content:center; color:var(--accent-deep); }
.local-icon { width:44px; height:44px; border-radius:13px; background:var(--bg); }
.local-open { gap:6px; min-height:40px; border:1px solid var(--line); padding:6px 12px 6px 16px; border-radius:12px; font:var(--type-meta); background:var(--bg); }
.local-open:hover { border-color:var(--accent); background:var(--accent-soft); }
.local-sections .security-row h3 { color:var(--ink); font-size:16px; font-weight:600; }
.preference-tabs { display:flex; gap:4px; padding:4px; background:var(--bg); border-radius:14px; margin-bottom:24px; }
.preference-tabs button { flex:1; padding:6px; font:var(--type-meta); border:0; border-radius:10px; background:none; color:var(--ink-2); min-height:44px; }
.preference-tabs button[aria-pressed=true] { background:var(--accent); color:var(--on-accent); font-weight:600; }
.preference-tabs button[aria-pressed=false]:hover { background:var(--surface); }
.preferences .preference-tabs { margin-bottom:16px; }
.preferences .night-options :checked + span { background:color-mix(in srgb,var(--accent) 18%,var(--surface)); box-shadow:inset 0 0 0 1px var(--accent); color:var(--ink); }
.preferences .pref-row { display:grid; grid-template-columns:minmax(0,1fr); justify-items:stretch; gap:12px; padding-block:18px 4px; margin-top:18px; }
.preferences .pref-row .night-options { display:grid; grid-template-columns:repeat(auto-fit,minmax(66px,1fr)); min-width:0; background:none; width:100%; border:0; gap:6px; padding:0; flex-wrap:wrap; }
.preferences .pref-row .night-options.materials { grid-template-columns:repeat(5,minmax(0,1fr)); }
.preferences .night-options label { min-width:0; }
.preferences .night-options span { padding-inline:4px; min-height:44px; justify-content:center; border:1px solid var(--line); border-radius:10px; }
.preferences .night-options :checked + span { border-color:var(--accent); }
.preferences .materials span { padding:10px 4px; }
.preferences .texture-sample { height:38px; width:82%; }
@media(min-width:901px) {
  .settings-layout:not(.single) .preview-rail { grid-area:1 / 2; top:0; }
  .settings-layout:not(.single) .settings-chapters { grid-area:1 / 1; }
  .preview-rail .preview-page { display:flex; flex-direction:column; padding-inline:10%; }
  .preview-page .preview-scene { margin:18px auto 0; width:auto; max-width:100%; object-fit:contain; height:auto; max-height:22dvh; }
  .preview-page .preview-meta { order:-1; margin:0 0 8px; }
  .preview-page .preview-eyebrow { order:2; align-self:center; margin:20px 0 0; }
  .preview-page h2 { border-bottom:1px solid var(--line); padding-bottom:12px; }
}
.preview-page[data-light=lamp] { --glow:radial-gradient(ellipse at 98% 0, rgb(245 178 88 / 15%), transparent 65%); }
.preview-page[data-light=window] { --glow:linear-gradient(120deg, rgb(180 215 255 / 17%),transparent 48%); }
.account-page { width:100%; max-width:1100px; margin-inline:auto; }
.workspace-heading { margin-bottom:18px; }
.workspace-heading h1 { font:600 clamp(27px,3vw,34px)/1.35 var(--font-serif); }

.settings-layout { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1.15fr); gap:26px; align-items:start; scrollbar-gutter:auto; }
.preview-rail { position:sticky; top:12px; display:flex; flex-direction:column; gap:10px; }
.preview-page { padding:clamp(18px,2.5vw,32px); border:1px solid var(--line); border-radius:var(--radius-card); background:var(--glow, linear-gradient(transparent,transparent)),var(--paper-background); box-shadow:var(--paper-shadow),var(--shadow-card); }
.preview-scene { position:relative; display:block; width:100%; height:clamp(130px,23vh,205px); object-fit:cover; margin-bottom:24px; border-radius:10px; overflow:hidden; background:var(--bg-soft); }
.preview-eyebrow { margin:0 0 6px; color:var(--warm); font:600 9px/1.5 var(--font-sans); letter-spacing:.17em; }
.preview-page h2 { margin:0 0 8px; font:600 20px/1.35 var(--font-serif); letter-spacing:-.02em; }
.preview-body { margin:0; color:var(--ink-2); font:400 var(--reading-font-size)/1.85 var(--font-sans); }
.preview-meta { margin:10px 0 0; color:var(--muted); font:400 12px/1.5 var(--font-sans); }
.preview-hint { margin:0; color:var(--muted); font:400 12px/1.6 var(--font-sans); }
.settings-chapters { display:flex; flex-direction:column; gap:14px; min-width:0; }
.settings-panel { padding:clamp(16px,2vw,24px); border:1px solid var(--line); border-radius:16px; background:var(--sheet); }
.appearance-note {font:var(--type-meta);color:var(--muted);margin:5px 0 10px}
.background-motion { margin-bottom: 10px; }
.panel-hint { margin:0 0 16px; color:var(--muted); font:400 13px/1.6 var(--font-sans); }
@media (max-width: 900px) {
  .settings-layout:not(.single) { grid-template-columns:minmax(350px,1.2fr) minmax(0,1fr); gap:12px; }
  .preview-rail { grid-area:1 / 2; top:0; }
  .settings-chapters { grid-area:1 / 1; }
  .preview-page { padding:14px; }
  .preview-scene { margin:12px 0 0; height:clamp(70px,16dvh,132px); }
  .preview-body { line-height:1.65; }
  .night-options span { padding-inline:6px; }
  .preferences .pref-row { padding-block:6px; margin-top:6px; gap:6px; }
  .preferences .materials span { padding:5px 2px; }
  .preferences .texture-sample { height:26px; }
}
.pref-row { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px 16px; padding-block:12px; border-top:1px solid var(--line); margin-top:12px; }
.pref-row h3 { margin:0; font:500 15px/1.4 var(--font-sans); }
.pref-row p { margin:4px 0 0; color:var(--muted); font:400 13px/1.5 var(--font-sans); }
.night-options { display:flex; gap:3px; padding:3px; margin:0; border:1px solid var(--line); border-radius:10px; background:var(--bg); }
.night-options label { position:relative; }
.night-options input { position:absolute; inset:0; opacity:0; margin:0; width:100%; height:100%; cursor:pointer; }
.night-options span { display:flex; min-height:36px; align-items:center; padding:0 14px; border-radius:7px; color:var(--ink-2); font:500 13px/1.4 var(--font-sans); white-space:nowrap; }
.night-options :checked + span { color:var(--accent-deep); background:var(--accent-soft); font-weight:600; }
.night-options :focus-visible + span { outline:2px solid var(--accent); }
.exit-action { color:var(--danger); border-color:color-mix(in srgb,var(--danger) 45%,var(--line)); }
@media(max-height:640px){
  .account-page{padding-block:10px}
  .preference-tabs { margin-bottom:10px; }
  .preference-tabs button, .preferences .night-options span { min-height:38px; }
  .preferences .pref-row { padding-block:5px; margin-top:5px; gap:6px; }
  .preferences .materials span { padding:4px; }
  .preferences .texture-sample { height:24px; }
  .workspace-heading{margin-bottom:10px}
  .settings-panel{padding:12px 16px}
}
.identity { display:flex; align-items:center; gap:16px; margin:0 0 12px; padding:4px 0; overflow-wrap:anywhere; }
.profile-avatar { --account-avatar-size: 44px; }
.identity strong { font:600 19px/1.4 var(--font-sans); }
.identity p,.security-row p { margin:4px 0 0; font:14px/1.5 var(--font-sans); color:var(--muted); }
.identity > div { flex:1 1 9rem; min-width:0; }
.identity p { display:flex; flex-wrap:wrap; gap:2px 14px; }
.security-row { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; border-top: 1px solid var(--line); padding-block: 18px; gap: 14px; }
.security-row:first-child { border-top: none; }
.security-row :deep(.setting-icon) { width: 22px; color: var(--accent-deep); }
.security-row.danger-zone .setting-icon { color: var(--danger); }
.security-row > :deep(div) { flex: 1 1 135px; min-width: 0; }
.security-row :deep(:is(.workspace-action, .quiet-button)), .edit-name {
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 9px 16px;
  min-height: 40px;
}
.security-row h3 { font:500 15px/1.4 var(--font-sans); }
.delete-action { color:var(--danger); border:1px solid color-mix(in srgb,var(--danger) 50%,var(--line)); border-radius:8px; background:transparent; padding:8px 12px; cursor:pointer; }
.dialog-actions { display:flex; justify-content:flex-end; }
.edit-name { margin-left:auto; } .identity { flex-wrap:wrap; } .dialog-actions { margin-top:14px; }
.workspace-heading { flex-wrap:wrap; gap:12px; }
.workspace-heading nav { display:flex; flex-wrap:wrap; gap:4px 20px; }
.workspace-heading nav button {
  padding:0; border:none; border-bottom:2px solid transparent; color:var(--muted);
  background:none; min-height:42px; font:500 14px var(--font-sans);
}
.workspace-heading nav [aria-pressed=true] { border-color:var(--accent); color:var(--accent-deep); font-weight:650; }
.settings-layout.single { display:block; max-width:890px; width:100%; margin-inline:auto; }
.settings-panel { border-radius:var(--radius-card); box-shadow:var(--shadow-card); }
.preview-eyebrow { font-size:12px; }
.preview-page h2 { font-size:clamp(21px,2.2vw,28px); margin:12px 0 18px; }
.preview-meta { display:flex; align-items:center; gap:10px; margin-top:24px; }
.materials { min-width:0; flex-wrap:wrap; }
.materials span { flex-direction:column; gap:5px; padding:6px 9px; }
.texture-sample { width:38px; height:22px; border-radius:5px; border:1px solid var(--line); }
@media(max-width:720px) {
  .settings-layout { gap:14px; }
  .security-row :deep(.setting-icon) { display: none; }
  .security-row { gap: 10px; }
  .preview-page {
    display: grid;
    grid-template-columns: 28% minmax(0, 1fr);
    gap: 5px 14px;
    align-items: center;
  }
  .preview-scene { grid-column:1; grid-row: 1 / 4; height: 100%; min-height: 88px; margin: 0; }
  .preview-eyebrow { margin: 0; }
  .preview-page h2 { margin: 0; font-size: 19px; }
  .preview-meta { grid-area: 3 / 2; margin: 0; flex-wrap: wrap; gap: 3px 6px; }
  .preview-body { grid-column: 1 / -1; margin-top: 8px; }
  .workspace-heading nav { gap:0 14px; }
  .workspace-heading nav button { font-size:13px; }
  .night-options[aria-label="页边光影"] { flex-wrap: wrap; }
  .night-options[aria-label="页边光影"] span { padding-inline: 9px; }
  .materials { width:100%; }
  .materials label { flex:1; }
  .materials span { padding-inline:3px; }
  .texture-sample { width: min(38px, 9vw); }
}
.danger-zone h3 { color:var(--danger); }
.danger-zone a { text-decoration:underline; }
</style>
