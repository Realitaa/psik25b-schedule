<script setup lang="ts">
const props = defineProps<{ text: string }>()

// Fungsi render, karena template menyisipkan spasi di sekitar teks tebal sebelum tanda baca.
// Bagian ganjil berada di antara tanda **
const Content = () => props.text.split('**').map((part, index) => index % 2
  ? h('strong', { class: 'font-semibold text-highlighted' }, part)
  : part)
</script>

<template>
  <Content />
</template>
