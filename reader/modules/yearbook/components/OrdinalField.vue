<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
const props = defineProps<{ total: number }>()
const value = defineModel<number>({ required: true })
const input = ref<HTMLInputElement>()
const invalid = computed(() => !Number.isInteger(value.value) || value.value < 1 || value.value > props.total)
onMounted(() => input.value?.select())
</script>

<template>
  <div class="ordinal-field">
    <label>记录序号
      <input ref="input" v-model.number="value" type="number" inputmode="numeric"
        required min="1" :max="total" :aria-invalid="invalid" @focus="input?.select()">
      <span>共 {{ total }} 条</span>
    </label>
    <progress :max="total" :value="invalid ? 0 : value" aria-hidden="true"></progress>
    <p v-if="invalid" role="status">请输入 1 至 {{ total }} 的整数。</p>
  </div>
</template>

<style scoped>
label { display:flex; align-items:center; gap:10px; color:var(--ink-2); font:500 14px var(--font-sans); }
input {
  width:0;
  flex:1;
  min-width:70px;
  min-height:42px;
  border:1px solid var(--line-strong);
  border-radius:10px;
  background:var(--bg);
  color:var(--ink);
  padding:6px 10px;
  font:600 19px/1.3 var(--font-numeral);
  text-align:center;
  appearance:textfield;
}
input::-webkit-inner-spin-button { appearance:none }
progress { margin-top:12px }
span { color:var(--muted); font-size:13px; }
p { font:var(--type-meta); color:var(--danger); margin:6px 0 0; }
input[aria-invalid=true] { border-color:var(--danger); }
</style>
