// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  devtools: { enabled: false },
  ssr: false, // POS terminals operate best as high-performance client SPAs

  // The NestJS API owns port 3000, so the frontend dev server uses 3001.
  devServer: { port: 3001 },

  modules: [
    '@nuxtjs/tailwindcss',
    '@pinia/nuxt'
  ],

  app: {
    head: {
      title: 'Bakala POS | نظام نقاط بيع البقالة والسوبرماركت',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no' },
        { name: 'description', content: 'Modern SaaS Grocery Point of Sale for Saudi Arabia' }
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    public: {
      // NestJS API in backend/. Override with NUXT_PUBLIC_API_BASE.
      apiBase: 'http://localhost:3000/api'
    }
  },

  typescript: {
    strict: true
  }
})
