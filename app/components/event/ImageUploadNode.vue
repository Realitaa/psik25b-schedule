<script setup lang="ts">
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/vue-3'
import { getApiErrorMessage } from '~/utils/error'
import { uploadImage } from '~/utils/image-upload'
import { forgetUploadFile, getUploadFile } from './image-upload'

const props = defineProps<NodeViewProps>()

const id: string = props.node.attrs.uploadId
const file = getUploadFile(id)
const error = ref('')

async function upload() {
  error.value = ''
  if (!file) {
    error.value = 'Berkasnya tidak ada lagi. Hapus, lalu masukkan ulang gambarnya.'
    return
  }
  try {
    const src = await uploadImage(file)
    const position = props.getPos()
    if (props.editor.isDestroyed || position === undefined) return
    const { state, view } = props.editor
    const image = state.schema.nodes.image!.create({ src, alt: '' })
    // Selalu 1. `props.node.nodeSize` keliru, karena Vue membungkus node-nya.
    const size = 1
    // Di luar riwayat, supaya Urungkan tidak memunculkan kotak ini lagi
    view.dispatch(state.tr.replaceWith(position, position + size, image).setMeta('addToHistory', false))
    forgetUploadFile(id)
  } catch (err) {
    error.value = getApiErrorMessage(err, 'Gambar belum terunggah')
  }
}

function remove() {
  forgetUploadFile(id)
  props.deleteNode()
}

onMounted(upload)
</script>

<template>
  <NodeViewWrapper
    as="span"
    class="my-2 flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-sm border border-accented px-3 py-2 align-middle"
    contenteditable="false"
  >
    <UIcon
      :name="error ? 'i-lucide-circle-alert' : 'i-lucide-loader-circle'"
      :class="['size-5 shrink-0', error ? 'text-error' : 'animate-spin text-primary']"
    />
    <span
      role="status"
      class="min-w-0 flex-[1_1_10rem] wrap-anywhere"
    >{{ error || `Mengunggah ${file?.name || 'gambar'}…` }}</span>
    <span
      v-if="error"
      class="flex"
    >
      <UButton
        v-if="file"
        label="Coba lagi"
        color="neutral"
        variant="ghost"
        size="lg"
        @click="upload"
      />
      <UButton
        label="Hapus"
        color="error"
        variant="ghost"
        size="lg"
        @click="remove"
      />
    </span>
  </NodeViewWrapper>
</template>
