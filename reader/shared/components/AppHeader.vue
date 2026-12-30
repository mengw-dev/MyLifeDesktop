<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useSearchReturn } from '@/modules/search/composables/useSearchReturn'
import { openFinder } from '@/modules/search/finder'
import AppBackButton from './AppBackButton.vue'
import { PATHS } from '@/shared/constants/paths'

defineProps<{ managing?: boolean }>()

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const home = computed(() => auth.isLoggedIn ? PATHS.timeline : PATHS.login)
const localBackRoutes = new Set([
  'timeline-write','timeline','timeline-year','timeline-month', 'library',
  'timeline-day', 'timeline-entry', 'manage-note-read',
  'library-new', 'library-edit', 'library-event-new', 'library-event-edit',
])
const catalogToolRoutes = new Set(['search', 'manage-events', 'manage-study', 'manage-trash', 'manage-stages'])
const catalogReturnPath = computed(() => {
  const from = route.query.fromCatalog ?? (route.name === 'search' && typeof window !== 'undefined'
    ? window.history.state?.libraryOrigin : undefined)
  if (typeof from !== 'string' || !from.startsWith('/manage/library')) return ''
  const target = router.resolve(from)
  return ['library', 'library-new', 'library-edit', 'library-event-new', 'library-event-edit'].includes(String(target.name)) ? target.fullPath : ''
})
const isCatalogTool = computed(() => catalogToolRoutes.has(String(route.name)))
const showBack = computed(() => auth.isLoggedIn && !localBackRoutes.has(String(route.name)))
const searchReturn = useSearchReturn()
const albumSearchReturn = computed(() => route.name === 'manage-albums' && searchReturn.value
  ? router.resolve(searchReturn.value).fullPath : undefined)
const reviewReturn = computed(() => {
  const key = route.query.reviewPeriod
  if (route.name !== 'search' || typeof key !== 'string' || !/^[1-9]\d{3}(-(0[1-9]|1[0-2]))?$/.test(key)) return
  const [year, month] = key.split('-')
  return router.resolve({ name: month ? 'manage-months' : 'manage-years', query: { year, month, fromCatalog:route.query.fromCatalog } }).fullPath
})
const backLabel = computed(() => {
  if (reviewReturn.value) return String(route.query.reviewPeriod).length === 4 ? '返回年度回顾' : '返回月度回顾'
  if (albumSearchReturn.value) return '返回搜索结果'
  if (isCatalogTool.value && catalogReturnPath.value) return route.name === 'search' ? '返回记录' : '返回目录'
  return '返回上一页'
})
const backFallback = computed(() => isCatalogTool.value ? '/manage/library' : '/timeline')

import { desktop, vaultStatus } from '@/local/session'
import { Lock, LogOut, Feather } from 'lucide-vue-next'
const sessionLabel = computed(() => vaultStatus().guest ? '登录编辑' : vaultStatus().writeGate ? '退出编辑' : '锁定年鉴')
function focusContent(){document.getElementById('main-content')?.focus()}
function find(){ openFinder() }
</script>
<template>
  <header class="app-header">
    <a class="skip-link" href="#main-content" @click.prevent="focusContent">跳到主要内容</a>
    <div class="header-inner">
      <div class="header-leading">
        <RouterLink class="brand" :to="home" :aria-label="vaultStatus().demo ? 'MyLife 体验年鉴' : 'MyLife 私人年鉴'">
          <img class="brand-mark" src="/assets/mylife.png" alt="" />
          <span class="brand-copy"><strong>MyLife</strong><small>{{ vaultStatus().demo ? '体验年鉴' : '私人年鉴' }}</small></span>
        </RouterLink>
        <AppBackButton
          v-if="showBack"
          class="header-back"
          :label="backLabel"
          :to="reviewReturn || (isCatalogTool ? catalogReturnPath || undefined : albumSearchReturn)"
          :fallback="backFallback"
        />
        <span v-else class="header-back-slot" aria-hidden="true"></span>
      </div>
      <nav class="header-actions" aria-label="主导航">
        <template v-if="auth.isLoggedIn">
          <RouterLink class="top-link" aria-label="年鉴" :aria-current="route.path.startsWith('/timeline') ? 'page' : undefined" to="/timeline">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5.5c2.6-.6 4.9.2 7 2 2.1-1.8 4.4-2.6 7-2v9.5c-2.6-.6-4.9.2-7 2-2.1-1.8-4.4-2.6-7-2V5.5Z" /><path d="M10 7.5v9.5" /></svg>
            年鉴
          </RouterLink>
          <RouterLink class="top-link" aria-label="记录" :aria-current="managing && route.name!=='manage-albums' ? 'page' : undefined" to="/manage">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 4.5h14v11H3z" /><path d="M3 9.5h14M8 4.5v5M12 9.5v6" /></svg>
            记录
          </RouterLink>
          <RouterLink class="top-link photo-link" aria-label="相册" title="相册" :aria-current="route.name==='manage-albums'?'page':undefined" to="/manage/albums">
            <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2.5" y="3" width="15" height="14" rx="2"/><circle cx="7" cy="7.5" r="1.5"/><path d="m3 15 4-4 2 2 4-5 4.5 5"/></svg>相册
          </RouterLink>
          <button class="top-link search-link" aria-label="搜索" title="搜索年鉴  Ctrl+F" type="button" @click="find">
            <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="8.5" cy="8.5" r="5.25" /><path d="m12.5 12.5 4 4" /></svg>
            搜索
          </button>
          <RouterLink v-if="!vaultStatus().guest" class="top-link settings-link" aria-label="装帧与设置" title="装帧与设置" :aria-current="route.name === 'account-settings' ? 'page' : undefined" :to="PATHS.settings">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round">
              <path d="M10 2h4l.6 2.6 2.2 1.3 2.6-.8 2 3.6-2 1.9v2.8l2 1.9-2 3.6-2.6-.8-2.2 1.3L14 22h-4l-.6-2.6-2.2-1.3-2.6.8-2-3.6 2-1.9v-2.8l-2-1.9 2-3.6 2.6.8 2.2-1.3Z" />
              <circle cx="12" cy="12" r="3.3" />
            </svg>
            设置
          </RouterLink>
          <button v-if="vaultStatus().protected" type="button" class="lock-now"
            :title="vaultStatus().guest ? '当前只读，登录后可编辑' : sessionLabel + '  Ctrl+L'"
            @click="desktop(vaultStatus().guest ? 'signin' : 'lock')">
            <template v-if="vaultStatus().guest"><span class="guest-label">只读</span><Feather :size="16" /></template>
            <LogOut v-else-if="vaultStatus().writeGate" :size="16" />
            <Lock v-else :size="16" />{{ sessionLabel }}
          </button>
</template></nav></div></header></template>
<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 20;
  border-bottom: 1px solid color-mix(in srgb, var(--line) 65%, transparent);
  background: var(--header-bg);
  backdrop-filter: blur(18px) saturate(1.15);
}
.header-inner {
  position: relative;
  box-sizing: border-box;
  max-width: var(--journey-width);
  min-height: calc(var(--header-height) - 1px);
  margin: auto;
  padding: 0 var(--journey-gutter);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: clamp(12px, 3vw, 40px);
}
.header-leading,
.header-actions,
.brand,
.top-link { display: flex; align-items: center; }
.header-leading { min-width: 0; gap: 10px; }
/* 品牌恒定最左；返回槽位在品牌右侧固定宽度，有无返回都不产生视觉空洞或位移 */
.header-back, .header-back-slot { flex: none; width: 112px; }
.header-back { justify-content: flex-start; margin-inline-start: 2px; }
.brand { gap: 8px; color: var(--accent); }
.brand-mark { width: 29px; height: 29px; flex: none; }
.brand-copy { display: flex; align-items: center; gap: 10px; }
.brand-copy strong { color: var(--ink); font: italic 700 30px/1 Georgia, var(--font-serif); letter-spacing: -.6px; }
.brand-copy small { color: var(--muted); font: 500 12px/1 var(--font-sans); letter-spacing: .12em; }
.header-actions { gap: clamp(2px, 1.45vw, 22px); font-size: 15px; }
.top-link {
  position: relative; justify-content: center; gap: 7px; min-height: 44px;
  padding: 8px; color: var(--ink-2); font-weight: 500;
}
.top-link svg { width: 19px; height: 19px; }
.top-link:hover { color: var(--accent-deep); }
.top-link[aria-current] { color: var(--ink); font-weight: 650; }
.top-link[aria-current]::after {
  content: ""; position: absolute; width: 66%; height: 3px;
  bottom: calc((44px - var(--header-height)) / 2); background: var(--accent);
  border-radius: 2px; z-index: 1;
}
.settings-link { margin-inline-start: 4px; }
.search-link, .lock-now {font:inherit;border:0;background:none}
.search-link{margin-left:12px}
.search-link::before{content:'';position:absolute;left:-12px;height:18px;width:1px;background:var(--line-strong)}
.settings-link[aria-current]::after{display:none}
.lock-now{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;min-height:34px;padding:4px 9px;border-radius:8px;font-size:14px;color:var(--accent-deep);cursor:pointer}
.guest-label{padding-right:12px;margin-right:6px;border-right:1px solid var(--line-strong);font-size:13px;color:var(--muted)}
.lock-now:hover{background:var(--accent-soft)}
@media (max-width: 955px) {
  .header-inner { gap: 8px; }
  .header-leading { gap: 4px; }
  .header-back { width: 40px; }
  .header-back :deep(span) { display:none; }
  .header-back-slot { display: none; }
  .header-back { margin-inline-start: 0; }
  .brand-copy small { display: none; }
  .brand-copy strong { font-size: 22px; }
  .brand-mark { width: 30px; height: 30px; }
  .top-link { padding-inline: 9px; }
}
@media (min-width: 590px) and (max-width: 825px){.header-actions{gap:4px}.top-link{padding-inline:7px;font-size:13px}.top-link svg{display:none}.header-back-slot,.header-back{display:none}}
@media (max-width: 589px) {
  .top-link { gap: 0; padding-inline: 10px; font-size: 0; }
  .top-link svg { width: 18px; height: 18px; }
  .header-actions { margin-left: auto; }
}
@media (max-width: 480px) {
  .brand-copy { display: none; }
  .brand { gap: 0; }
}
@media (max-width: 360px) {
  .header-back, .header-back-slot { width: 36px; }
  .brand-mark { width: 26px; height: 26px; }
  .header-actions { gap: 2px; }
  .top-link { padding-inline: 8px; }
  .account { margin-inline-start: 2px; }
  .account :deep(.popover-trigger) { width: 36px; height: 36px; }
}
.account-menu svg { width:18px; height:18px; margin-right:12px; stroke:currentColor; fill:none; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
.app-header { -webkit-app-region:drag; background:var(--bg); }
.app-header :is(button,a) { -webkit-app-region:no-drag; }
.header-inner {padding-right:max(var(--journey-gutter), calc(155px / var(--desktop-scale,1) + 12px));}
.header-actions{flex-shrink:0}
@media(max-width:1150px){
  .brand-copy small,.header-back-slot{display:none}
  .header-actions{gap:6px}
  .header-inner{gap:6px;padding-left:22px}
  .top-link{padding-inline:6px}
}
@media(max-width:970px){.header-back{display:none}.brand-copy strong{font-size:23px}}
@media(max-width:760px){.brand-copy{display:none}.top-link{padding-inline:4px}}
</style>
