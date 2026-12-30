import { shallowRef } from 'vue';

// The reader stays mounted while the temporary index is open.
export const finder = shallowRef<{ term: string; origin: HTMLElement | null }>();
export function openFinder(term = '') {
  finder.value = {
    term,
    origin: document.activeElement instanceof HTMLElement ? document.activeElement : null,
  };
}
export function closeFinder() {
  const origin = finder.value?.origin;
  finder.value = undefined;
  if (origin?.isConnected) origin.focus({ preventScroll: true });
}
