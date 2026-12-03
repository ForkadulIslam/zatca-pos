import { useAuthStore } from '~/stores/auth'

/**
 * Protects POS and admin routes by redirecting unauthenticated users to `/login`,
 * and sends already-authenticated users away from `/login` to their home screen.
 */
export default defineNuxtRouteMiddleware((to) => {
  const authStore = useAuthStore()

  if (to.path === '/login') {
    if (authStore.isAuthenticated) {
      return navigateTo(authStore.isCompany ? '/admin/products' : '/', { replace: true })
    }
    return
  }

  if (!authStore.isAuthenticated) {
    return navigateTo('/login', { replace: true })
  }
})
