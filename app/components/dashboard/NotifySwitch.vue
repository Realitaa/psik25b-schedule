<script setup lang="ts">
import { isPushConfigured } from '~/utils/push'

const notify = defineModel<boolean>({ required: true })
const isConfigured = isPushConfigured(useRuntimeConfig().public.firebase)
</script>

<template>
  <USwitch
    v-if="isConfigured"
    v-model="notify"
    size="xl"
    label="Kirim notifikasi"
    description="Ke perangkat yang memilih menerima kabar ini."
  />
</template>
