import { diaryCatalog } from '@/modules/library/diaryLinks';
import type { RouteRecordRaw } from 'vue-router';
import MainLayout from '@/layouts/MainLayout.vue';
import ManageLayout from '@/layouts/ManageLayout.vue';

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/timeline',
  },
  {
    path: '/timeline',
    component: MainLayout,
    children: [
      {
        path: '',
        name: 'timeline',
        component: () => import('@/modules/timeline/views/JourneyView.vue'),
        meta: { title: '岁月长卷', depth: 1 },
      },
      {
        path: 'year/:year',
        name: 'timeline-year',
        component: () => import('@/modules/timeline/views/JourneyView.vue'),
        meta: { title: '年度章节', depth: 2 },
      },
      {
        path: 'year/:year/month/:month',
        name: 'timeline-month',
        component: () => import('@/modules/timeline/views/JourneyView.vue'),
        meta: { title: '月度序言', depth: 3 },
      },
      {
        path: 'write',
        name: 'timeline-write',
        component: () => import('@/modules/diary/views/DiaryEditorView.vue'),
        meta: { title: '写一笔', depth: 4, dayWorkspace: true },
      },
      {
        path: 'day/:date',
        name: 'timeline-day',
        component: () => import('@/modules/timeline/views/DayDetailView.vue'),
        meta: { title: '正文书页', depth: 4, dayWorkspace: true },
      },
      {
        path: 'day/:date/:type/:id',
        name: 'timeline-entry',
        component: () => import('@/modules/timeline/views/EntryReadingView.vue'),
        meta: { title: '阅读记录', depth: 5 },
      },
    ],
  },
  {
    path: '/account',
    component: MainLayout,
    children: [
      {
        path: 'settings',
        name: 'account-settings',
        component: () => import('@/modules/settings/views/SettingsView.vue'),
        meta: { title: '年鉴装帧与个人设置' },
      },
    ],
  },
  {
    path: '/search',
    component: MainLayout,
    children: [
      {
        path: '',
        name: 'search',
        component: () => import('@/modules/search/views/SearchView.vue'),
        meta: { title: '搜索' },
      },
    ],
  },
  // ---- 管理中心 ----
  {
    path: '/manage',
    component: ManageLayout,
    redirect: '/manage/library',
    children: [
      {
        path: 'library',
        component: () => import('@/modules/library/RecordLibrary.vue'),
        children: [
          { path: '', name: 'library', component: () => import('@/modules/library/LibraryReader.vue') },
          {
            path: 'diary/new',
            name: 'library-new',
            meta: { title: '新建日记' },
            component: () => import('@/modules/diary/views/DiaryEditorView.vue'),
          },
          {
            path: 'event/new',
            name: 'library-event-new',
            meta: { title: '新建重要事件' },
            component: () => import('@/modules/event/EventEditor.vue'),
          },
          {
            path: 'event/:id/edit',
            name: 'library-event-edit',
            meta: { title: '编辑重要事件' },
            component: () => import('@/modules/event/EventEditor.vue'),
          },
          {
            path: 'diary/:id/edit',
            name: 'library-edit',
            meta: { title: '编辑日记' },
            component: () => import('@/modules/diary/views/DiaryEditorView.vue'),
          },
        ],
        meta: { title: '记录' },
      },
      {
        path: 'deleted-records',
        name: 'manage-trash',
        component: () => import('@/modules/trash/views/DeletedRecordsView.vue'),
        meta: { title: '最近删除' },
      },
      { path: 'diaries', name: 'manage-diaries', redirect: (to) => diaryCatalog(to.query) },
      { path: 'diaries/new', name: 'manage-diary-new', redirect: { name: 'library-new' } },
      { path: 'diaries/:id/edit', name: 'manage-diary-edit', redirect: { name: 'library-edit' } },
      {
        path: 'stages',
        name: 'manage-stages',
        component: () => import('@/modules/life-stage/views/LifeStageListView.vue'),
        meta: { title: '人生阶段' },
      },
      {
        path: 'albums',
        name: 'manage-albums',
        component: () => import('@/modules/media/views/AlbumView.vue'),
        meta: { title: '相册' },
      },
      {
        path: 'months',
        name: 'manage-months',
        component: () => import('@/modules/timeline/views/MonthProfilesView.vue'),
        meta: { title: '月度回顾' },
      },
      {
        path: 'years',
        name: 'manage-years',
        component: () => import('@/modules/timeline/views/YearProfilesView.vue'),
        meta: { title: '年度回顾' },
      },
      {
        path: 'data',
        name: 'manage-data',
        redirect: { name: 'account-settings', query: { dialog: 'export' } },
      },
      { path: 'settings', name: 'manage-settings', redirect: { name: 'account-settings' } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: { path: '/timeline', query: {}, hash: '' } },
];
