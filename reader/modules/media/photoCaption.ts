import type { MediaFile } from '@/shared/types/entities';

export function photoCaption(m: MediaFile) {
  const date = m.takenDate || m.owners?.[0]?.date;
  const name = m.originalName.replace(/\.(jpe?g|png|webp)$/i, '').trim();
  const caption =
    m.description?.trim() || m.owners?.find((owner) => owner.title?.trim())?.title?.trim() || name;
  if (date && caption.startsWith(date))
    return caption.slice(date.length).replace(/^[ _·]+/, '') || caption;
  return caption;
}
