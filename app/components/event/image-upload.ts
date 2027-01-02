import { mergeAttributes, Node, type Editor } from '@tiptap/core'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import ImageUploadNode from './ImageUploadNode.vue'

/** Berkas tidak bisa disimpan di dokumen, jadi dokumennya hanya memegang nomornya */
const files = new Map<string, File>()
export const getUploadFile = (id: string) => files.get(id)
export const forgetUploadFile = (id: string) => files.delete(id)

/** Kotak sementara di tempat gambar akan muncul, mengikuti contoh image upload di dokumentasi Nuxt UI */
export const ImageUpload = Node.create({
  name: 'imageUpload',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return { uploadId: { default: '', rendered: false } }
  },
  parseHTML() {
    return [{ tag: 'span[data-type="image-upload"]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-type': 'image-upload' })]
  },
  addNodeView() {
    return VueNodeViewRenderer(ImageUploadNode)
  }
})

/** Di posisi kursor, atau di `position` bila gambarnya diseret */
export function insertImages(editor: Editor, images: File[], position?: number) {
  const nodes = images.map((file) => {
    const uploadId = crypto.randomUUID()
    files.set(uploadId, file)
    return { type: 'imageUpload', attrs: { uploadId } }
  })
  editor.chain().focus().insertContentAt(position ?? editor.state.selection, nodes).run()
}
