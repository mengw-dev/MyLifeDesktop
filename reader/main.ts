import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createWebHashHistory } from 'vue-router';
import 'element-plus/dist/index.css';
import 'element-plus/theme-chalk/dark/css-vars.css';
import '@fontsource-variable/noto-sans-sc';
import '@fontsource-variable/noto-serif-sc';
import '@/styles/variables.css';
import '@/styles/reset.css';
import '@/styles/global.css';
import '@/styles/transitions.css';
import { useTheme } from '@/shared/composables/useTheme';
import { routes } from './router/routes';
import { initializeReadingSize } from '@/shared/composables/useReadingSize';
import { useTimelineStore } from '@/modules/timeline/stores/timeline';
import App from './app/App.vue';
export async function boot() {
  initializeReadingSize();
  const pinia = createPinia();
  const router = createRouter({
    history: createWebHashHistory(),
    routes,
    scrollBehavior: (_, __, saved) => saved || { top: 0 },
  });
  const app = createApp(App).use(pinia);
  const timeline = useTimelineStore();
  await timeline.refreshBounds();
  app.use(router);
  await router.isReady();
  const root = app.mount('#reader') as InstanceType<typeof App>;
  return {
    openDate: root.openDate,
    router,
    isDark: useTheme().isDark,
    refresh() {
      timeline.invalidateTimelineData();
    },
  };
}
