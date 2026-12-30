import { computed } from 'vue'
import { useTheme } from '@/shared/composables/useTheme'
const scenery=import.meta.glob('../../assets/scenes/steps/*.webp',{eager:true,import:'default'})
export function useSeasonPicture(month:()=>number) {
 const {isDark}=useTheme()
 return computed(()=>{
  const season=['winter','spring','summer','autumn'][Math.floor(month()%12/3)]
  return scenery['../../assets/scenes/steps/'+season+(isDark.value?'-night':'-day')+'.webp'] as string
 })
}
