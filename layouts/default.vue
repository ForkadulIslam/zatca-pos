<script setup lang="ts">
import { useLanguage } from '~/composables/useLanguage'

const { dir, currentLang } = useLanguage()

useHead({
  htmlAttrs: {
    dir: computed(() => dir.value),
    lang: computed(() => currentLang.value)
  }
})
</script>

<template>
  <div class="h-[var(--app-h)] w-full overflow-hidden flex flex-col bg-slate-100 font-sans antialiased text-slate-800 print:h-auto print:w-auto print:overflow-visible print:block print:bg-white">
    <slot />
  </div>
</template>
