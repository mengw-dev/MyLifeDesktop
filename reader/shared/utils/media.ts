import {photoUrl} from '@/local/catalog'
const photoTypes = ['image/jpeg', 'image/png', 'image/webp']
export const photoAccept = photoTypes.join(',')
export const photoHint = 'JPEG、PNG、WebP，单张最多 80 MB。'

export function photoValidationError(file: File): string {
  if (file.size > 80 * 1024 * 1024) return '单张照片最多 80 MB。'
  if (file.type && !photoTypes.includes(file.type)) return '请选择 JPEG、PNG、WebP 图片。'
  return ''
}

export function mediaUrl(id:string){return photoUrl(id,false)}
export function mediaThumbnailUrl(id:string,size?:string){return photoUrl(id,true)}
export function trialIllustrationUrl(){return null}
export function formatFileSize(bytes: number, megabyteDecimals = 1): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(megabyteDecimals)} MB`
}
