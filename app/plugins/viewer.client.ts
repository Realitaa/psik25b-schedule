import { vViewer } from 'v-viewer'
import 'viewerjs/dist/viewer.css'

// Opsi tampilan diatur lewat nilai direktif, lihat EventRenderer.vue
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('viewer', vViewer)
})
