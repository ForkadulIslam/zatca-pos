import { useAuthStore } from '~/stores/auth'

/**
 * Protects POS and admin routes by redirecting unauthenticated users to `/login`,
 * and sends already-authenticated users away from `/login` to their home screen.
 */
export default defineNuxtRouteMiddleware((to) => {
  const authStore = useAuthStore()

  if (to.path === '/login') {
    if (authStore.isAuthenticated) {
      return navigateTo('/admin/dashboard', { replace: true })
    }
    return
  }

  if (!authStore.isAuthenticated) {
    return navigateTo('/login', { replace: true })
  }

  // The POS screen is hidden: never let a signed-in user land on it.
  if (to.path === '/') {
    return navigateTo('/admin/dashboard', { replace: true })
  }

  // Fallback: a signed-in user who opens an unknown link goes to the dashboard.
  if (to.matched.length === 0) {
    return navigateTo('/admin/dashboard', { replace: true })
  }
})
