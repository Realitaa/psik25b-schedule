<script setup lang="ts">
import type { EditorToolbarItem } from '@nuxt/ui'
import type { Editor } from '@tiptap/vue-3'
import { ImageUpload, insertImages } from './image-upload'

withDefaults(defineProps<{
  placeholder?: string
}>(), {
  placeholder: 'Tulis rinciannya di sini'
})

const content = defineModel<string>({ default: '' })

const editorRef = useTemplateRef('editorRef')
const imageInput = useTemplateRef<HTMLInputElement>('imageInput')

const withName = (name: string) => ({ 'aria-label': name, 'tooltip': { text: name } })
const items: EditorToolbarItem[][] = [
  [
    { kind: 'mark', mark: 'bold', icon: 'i-lucide-bold', ...withName('Tebal') },
    { kind: 'mark', mark: 'italic', icon: 'i-lucide-italic', ...withName('Miring') },
    { kind: 'heading', level: 2, icon: 'i-lucide-heading-2', ...withName('Judul') },
    { kind: 'heading', level: 3, icon: 'i-lucide-heading-3', ...withName('Subjudul') }
  ],
  [
    { kind: 'bulletList', icon: 'i-lucide-list', ...withName('Daftar') },
    { kind: 'orderedList', icon: 'i-lucide-list-ordered', ...withName('Daftar bernomor') },
    { kind: 'blockquote', icon: 'i-lucide-quote', ...withName('Kutipan') },
    { kind: 'link', icon: 'i-lucide-link', ...withName('Tautan') }
  ],
  [
    { icon: 'i-lucide-image-plus', label: 'Gambar', ui: { label: 'max-sm:sr-only' }, onClick: () => imageInput.value?.click() }
  ]
]

const getEditor = () => editorRef.value?.editor as Editor | undefined
const getImages = (data: DataTransfer | null) => [...data?.files || []].filter(file => file.type.startsWith('image/'))

function pickImages(event: Event) {
  const input = event.target as HTMLInputElement
  const images = [...input.files || []]
  input.value = '' // supaya berkas yang sama bisa dipilih lagi
  const editor = getEditor()
  if (editor && images.length) insertImages(editor, images)
}

const editorProps = {
  handlePaste(_view: unknown, event: ClipboardEvent) {
    const images = getImages(event.clipboardData)
    // Word dan Excel menyertakan gambar dari teksnya. Yang diinginkan tetap teksnya.
    if (!images.length || event.clipboardData!.getData('text/plain').trim()) return false
    insertImages(getEditor()!, images)
    return true
  },
  handleDrop(view: Editor['view'], event: DragEvent, _slice: unknown, moved: boolean) {
    const images = getImages(event.dataTransfer)
    if (moved || !images.length) return false
    event.preventDefault()
    insertImages(getEditor()!, images, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos)
    return true
  }
}
</script>

<template>
  <div class="overflow-hidden rounded-md bg-default ring ring-accented ring-inset focus-within:ring-2 focus-within:ring-primary">
    <input
      ref="imageInput"
      type="file"
      accept="image/*"
      multiple
      aria-label="Gambar untuk rincian"
      class="hidden"
      @change="pickImages"
    >
    <UEditor
      ref="editorRef"
      v-slot="{ editor }"
      v-model="content"
      content-type="html"
      :image="{ allowBase64: true, inline: true }"
      :extensions="[ImageUpload]"
      :editor-props="editorProps"
      :placeholder="placeholder"
      class="flex max-h-[min(28rem,60dvh)] flex-col"
      :ui="{
        content: 'min-h-0 overflow-y-auto overscroll-contain',
        base: 'min-h-40 px-4 py-3 text-base *:my-2 sm:px-4 [&_img]:my-2 [&_img]:max-h-72 [&_img]:w-auto'
      }"
    >
      <UEditorToolbar
        :editor="editor"
        :items="items"
        size="lg"
        class="shrink-0 flex-wrap border-b border-accented px-2 py-1.5 max-sm:gap-0.5"
        :ui="{ group: 'max-sm:contents', separator: 'max-sm:hidden' }"
      />
    </UEditor>
  </div>
</template>
