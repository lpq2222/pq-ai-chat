import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: '/ai'
    },
    {
      path: '/ai',
      name: 'ai',
      component: () => import('../views/AIView.vue')
    }
  ]
})

export default router