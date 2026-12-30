const { contextBridge, ipcRenderer } = require('electron');
const generation = ipcRenderer.invoke('generation');
contextBridge.exposeInMainWorld('journal', {
  ready: () => ipcRenderer.send('first-page'),
  invoke: async (op, arg) => ipcRenderer.invoke('journal', op, arg, await generation),
  receive: (fn) => ipcRenderer.on('notice', (_, e) => fn(e)),
});

let measureTimer;
function reportViewport() {
  clearTimeout(measureTimer);
  measureTimer = setTimeout(
    () =>
      ipcRenderer.send(
        'window-viewport',
        innerWidth,
        innerHeight,
        !!document.querySelector('#reader .app-header'),
      ),
    95,
  );
}
window.addEventListener('resize', reportViewport);
ipcRenderer.on('window-scale', (_, title, zoom, maximized) => {
  const bar = document.getElementById('caption');
  if (!bar) return;
  document.documentElement.style.setProperty('--desktop-scale', String(zoom));
  bar.querySelector('span').textContent = title;
  if (maximized) reportViewport();
});
window.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  const host = document.querySelector('#app');
  const bar = document.getElementById('caption');
  let last = '';
  function tint() {
    const local = host.querySelector('main:not(.overlayHost)');
    const styles = getComputedStyle(local || root);
    const bg = styles.getPropertyValue('--bg').trim() || '#f5f1eb';
    const ink = styles.getPropertyValue('--ink').trim() || '#292638';
    if (bg + ink === last) return;
    last = bg + ink;
    bar.style.backgroundColor = bg;
    bar.style.color = ink;
    ipcRenderer.send('window-colors', bg, ink);
  }
  let integrated;
  const observer = new MutationObserver(() => {
    tint();
    const current = !!document.querySelector('#reader .app-header');
    if (integrated !== current) {
      integrated = current;
      reportViewport();
    }
  });
  observer.observe(root, { attributeFilter: ['class', 'data-night'] });
  observer.observe(host, { childList: true });
  const main = host.querySelector('main');
  if (main) observer.observe(main, { attributeFilter: ['class'] });
  observer.observe(document.querySelector('#reader'), { childList: true });
  tint();
});
