import { watchPostEffect, type Ref } from 'vue';

// Highlight the rendered text without rewriting the diary's HTML or its links.
export function useReadingMatch(
  paper: Ref<HTMLElement | undefined>,
  source: () => unknown,
  query: () => string,
  preserveScroll: () => boolean,
) {
  watchPostEffect((clean) => {
    const el = paper.value;
    const text = query().trim().toLowerCase();
    if (!source() || !el || !text || !CSS.highlights) return;
    const marks = new Highlight();
    for (const block of el.querySelectorAll(
      '.reading-header, .prose, .reading-note, [data-search-text]',
    )) {
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode()) && marks.size < 500) {
        const value = node.textContent || '';
        const lower = value.toLowerCase();
        for (
          let i = lower.indexOf(text);
          i >= 0 && i + text.length <= value.length && marks.size < 500;
          i = lower.indexOf(text, i + text.length)
        ) {
          const range = new Range();
          range.setStart(node, i);
          range.setEnd(node, i + text.length);
          marks.add(range);
        }
      }
    }
    if (!marks.size) return;
    const name = el.closest('.finder') ? 'preview-match' : 'record-match';
    CSS.highlights.set(name, marks);
    clean(() => {
      if (CSS.highlights.get(name) === marks) CSS.highlights.delete(name);
    });
    if (preserveScroll()) return;
    const first = marks.values().next().value as Range;
    const top = first.getBoundingClientRect().top - el.getBoundingClientRect().top;
    if (top < 0 || top > el.clientHeight - 40) el.scrollTop += top - el.clientHeight * 0.25;
  });
}
