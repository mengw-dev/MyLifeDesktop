import { nextTick, onScopeDispose, watch, type Ref } from 'vue';

// 读写两种版式的滚动容器不同，只恢复同一篇回顾的阅读位置。
export function useReviewScroll(editing: Ref<boolean>, period: () => string) {
  let previous = '';
  let offsets: number[] = [];
  let frame = 0;
  function containers() {
    const result: HTMLElement[] = [];
    let node = document.querySelector<HTMLElement>('.review-actions');
    while (node) {
      result.push(node);
      node = node.parentElement;
    }
    return result;
  }
  watch(editing, async (active) => {
    cancelAnimationFrame(frame);
    if (active) {
      previous = period();
      offsets = containers().map((node) => node.scrollTop);
      return;
    }
    await nextTick();
    frame = requestAnimationFrame(() => {
      if (editing.value || period() !== previous) return;
      const nodes = containers();
      nodes[0]?.querySelector('button')?.focus({ preventScroll: true });
      nodes.forEach((node, i) => {
        if (offsets[i]) node.scrollTop = offsets[i];
      });
    });
  });
  onScopeDispose(() => cancelAnimationFrame(frame));
}
