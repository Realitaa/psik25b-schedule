import { h, type Component } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import UApp from '@nuxt/ui/components/App.vue'

/** Di dalam UApp seperti di app.vue, karena tooltip membutuhkannya */
export async function mountInApp(component: Component, props: Record<string, unknown>): Promise<{ wrapper: VueWrapper, unmount: () => void }> {
  const app = await mountSuspended({ render: () => h(UApp, null, () => h(component, props)) })
  return { wrapper: app.findComponent(component) as unknown as VueWrapper, unmount: () => app.unmount() }
}
