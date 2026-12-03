import { useAuthStore } from '~/stores/auth'

/**
 * Validates any persisted JWT token against `GET /api/auth/me` on client boot
 * and redirects to `/login` if the backend rejects the session.
 */
export default defineNuxtPlugin(() => {
  const authStore = useAuthStore()
  const router = useRouter()

  if (!authStore.isAuthenticated) return

  void authStore.restoreSession().then((valid) => {
    if (!valid && router.currentRoute.value.path !== '/login') {
      void navigateTo('/login', { replace: true })
    }
  })
})
