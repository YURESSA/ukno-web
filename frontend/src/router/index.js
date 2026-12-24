import { createRouter, createWebHistory } from 'vue-router'
import { useDataStore } from '@/stores/counter'
import { checkAdminAccess, closeAdminSession, isAdminAccessDenied } from '@/utils/adminAccess'
import Main from '@/pages/main/main.vue'

import MainLayout from '@/layouts/MainLayout.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'Main',
      component: MainLayout,
      children: [
        {
          path: '/',
          name: 'MainPage',
          component: Main,
        },
        {
          path: '/events',
          name: 'EventsPage',
          component: () => import('@/pages/eventFeed/eventsFeed.vue'),
        },
        {
          path: '/events/:id',
          name: 'EventDetailPage',
          component: () => import('@/pages/eventPage/eventPage.vue'),
        },
        {
          path: '/news',
          name: 'NewsPage',
          component: () => import('@/pages/news/news.vue'),
        },
        {
          path: '/requesits',
          name: 'requesits',
          component: () => import('@/pages/requesits/requesits.vue'),
        },
        {
          path: '/ukno',
          name: 'ukno',
          component: () => import('@/pages/ukno/ukno.vue'),
        },
      ],
    },
    {
      path: '/',
      name: 'LoginLayout',
      component: () => import('@/layouts/LoginLayout.vue'),
      children: [
        {
          path: '/login',
          name: 'LoginPage',
          component: () => import('@/pages/auth/login/login.vue'),
        },
        {
          path: '/forgot-password',
          name: 'ForgotPasswordPage',
          component: () => import('@/pages/auth/login/ForgotPassword.vue'),
        },
        {
          path: '/reset-password',
          name: 'ResetPasswordPage',
          component: () => import('@/pages/auth/login/ResetPassword.vue'),
        },
        {
          path: '/register',
          name: 'RegisterPage',
          component: () => import('@/pages/auth/registration/registration.vue'),
        },
      ],
    },
    {
      path: '/payment/:id',
      name: 'Payment',
      component: () => import('@/pages/payment/payment.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/profile',
      name: 'Profile',
      component: () => import('@/pages/personal-accounts/user/user.vue'),
      meta: { requiresAuth: true, requiredRole: 'user' },
    },
    {
      path: '/resident-profile',
      name: 'ResidentProfile',
      component: () => import('@/pages/personal-accounts/resident/resident.vue'),
      meta: { requiresAuth: true, requiredRole: 'resident' },
    },
    {
      path: '/admin-profile',
      name: 'AdminProfile',
      component: () => import('@/pages/personal-accounts/admin/admin.vue'),
      meta: { requiresAuth: true, requiredRole: 'admin' },
    },
    {
      path: '/panel',
      component: () => import('@/layouts/PanelLayout.vue'),
      meta: { requiresAuth: true, requiredRole: 'admin' },
      children: [
        {
          path: '',
          redirect: { name: 'AdminUsers' }
        },
        {
          path: 'users',
          name: 'AdminUsers',
          component: () => import('@/pages/adminPanel/sections/UsersSection.vue'),
          meta: { title: 'Пользователи' }
        },
        {
          path: 'categories',
          name: 'AdminCategories',
          component: () => import('@/pages/adminPanel/sections/CategoriesSection.vue'),
          meta: { title: 'Категории' }
        },
        {
          path: 'formats',
          name: 'AdminFormats',
          component: () => import('@/pages/adminPanel/sections/FormatsSection.vue'),
          meta: { title: 'Типы форматов' }
        },
        {
          path: 'age-categories',
          name: 'AdminAge',
          component: () => import('@/pages/adminPanel/sections/AgeSection.vue'),
          meta: { title: 'Возрастные категории' }
        },
        {
          path: 'events',
          name: 'AdminEvents',
          component: () => import('@/pages/adminPanel/sections/EventsSection.vue'),
          meta: { title: 'События' }
        },
        {
          path: 'news',
          name: 'AdminNews',
          component: () => import('@/pages/adminPanel/sections/NewsSection.vue'),
          meta: { title: 'Новости' }
        },
        {
          path: 'reservations',
          name: 'AdminReservations',
          component: () => import('@/pages/adminPanel/sections/ReservationsSection.vue'),
          meta: { title: 'Брони' }
        },
        {
          path: 'team',
          name: 'AdminTeam',
          component: () => import('@/pages/adminPanel/sections/TeamSection.vue'),
          meta: { title: 'Команда' }
        },
        {
          path: 'cultural-space',
          name: 'CulturalSpace',
          component: () => import('@/pages/adminPanel/sections/CulturalSpace.vue'),
          meta: { title: 'Культурное пространство' }
        },
        {
          path: 'project',
          name: 'AdminProject',
          component: () => import('@/pages/adminPanel/sections/ProjectSection.vue'),
          meta: { title: 'Проекты' }
        },
        {
          path: 'history',
          name: 'AdminHistory',
          component: () => import('@/pages/adminPanel/sections/HistorySection.vue'),
          meta: { title: 'История Бюро' }
        },
        {
          path: 'partner',
          name: 'AdminPartner',
          component: () => import('@/pages/adminPanel/sections/PartnerSection.vue'),
          meta: { title: 'Партнёры' }
        },
        {
          path: 'requisites',
          name: 'AdminRequisites',
          component: () => import('@/pages/adminPanel/sections/RequisitesSection.vue'),
          meta: { title: 'Реквизиты' }
        },
        {
          path: 'merch',
          name: 'AdminMerch',
          component: () => import('@/pages/adminPanel/sections/MerchSection.vue'),
          meta: { title: 'Магазин мерча' }
        },
      ]
    },
    {
      path: '/newEvent',
      name: 'NewEvent',
      component: () => import('@/pages/personal-accounts/_shared/newEvent.vue'),
      meta: { requiresAuth: true, requiredRole: 'resident' },
    },
    {
      path: '/change-event/:id',
      name: 'changeEvent',
      component: () => import('@/pages/personal-accounts/_shared/changeEvent.vue'),
      meta: { requiresAuth: true, requiredRole: 'resident' },
    },
    {
      path: '/shop',
      component: () => import('@/layouts/ShopLayout.vue'),
      children: [
        {
          path: '',
          name: 'ShopCatalog',
          component: () => import('@/pages/shop/catalog/ShopCatalog.vue'),
        },
        {
          path: ':id',
          name: 'ShopProduct',
          component: () => import('@/pages/shop/product/ProductDetail.vue'),
        },
        {
          path: 'orders',
          name: 'ShopOrders',
          component: () => import('@/pages/shop/orders/OrdersPage.vue'),
        },
        {
          path: 'favorite',
          name: 'ShopFavorite',
          component: () => import('@/pages/shop/favorite/FavoritePage.vue'),
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'NotFound',
      component: () => import('@/components/shared/NotFoundPage.vue')
    }
  ],
    scrollBehavior() {
    return { top: 0 }
  }
})

router.beforeEach(async (to, from) => {
  if (!to.meta.requiresAuth) return

  const store = useDataStore()
  const token = store.auth_key

  if (!token) return '/login'
  if (to.meta.requiredRole && store.role !== to.meta.requiredRole) return '/'
  if (to.meta.requiredRole !== 'admin') return

  const showLoader = from.matched.length === 0
  if (showLoader) document.documentElement.classList.add('admin-navigation-pending')

  try {
    await checkAdminAccess(token)
  } catch (error) {
    if (store.auth_key === token && isAdminAccessDenied(error)) {
      closeAdminSession(store, error.response.status)
    }
    if (!store.auth_key) return { name: 'LoginPage', replace: true }
  } finally {
    if (showLoader) document.documentElement.classList.remove('admin-navigation-pending')
  }

  return store.auth_key === token && store.role === 'admin'
})

export default router
