export default defineNuxtRouteMiddleware(() => {
  const { user } = useUserSession()

  if (user.value?.role !== 'superadmin') return navigateTo('/dashboard')
})
