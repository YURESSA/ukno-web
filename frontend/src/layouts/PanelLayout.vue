<template>
  <n-config-provider :theme-overrides="themeOverrides" :locale="ruRU" :date-locale="dateRuRU">
    <div class="admin-layout" @keydown.esc="isSidebarOpen = false">
      <!-- Затемнение фона на мобильных при открытом меню -->
      <Transition name="fade">
        <div
          v-if="isSidebarOpen"
          class="sidebar-overlay"
          @click="isSidebarOpen = false"
        ></div>
      </Transition>

      <header :inert="isSidebarOpen" class="main-header">
        <div class="header-left">
          <button ref="menuButton" aria-controls="panel-nav" :aria-expanded="isSidebarOpen" class="burger-btn" @click="isSidebarOpen = true" aria-label="Открыть меню">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>

          <div class="title-container">
            <div class="icon">
              <RouterLink to="/">
                <img src="/logo/mobile-logo.svg" alt="Logo">
              </RouterLink>
            </div>
            <div class="title">
              <h5>Админ панель</h5>
              <p>Управление системой</p>
            </div>
          </div>
        </div>

        <div class="section-header">
          <h3>{{ currentSectionTitle }}</h3>
          <BaseButton
            v-if="showAddButton"
            class="add--btn"
            text="+ Создать"
            @click="triggerAddAction"
          />
        </div>
      </header>

      <aside id="panel-nav" :inert="compact && !isSidebarOpen" class="left-sidebar" :class="{ open: isSidebarOpen }">
        <div class="sidebar-header-mobile">
          <RouterLink to="/">← На сайт</RouterLink>
          <button ref="closeButton" class="close-btn" @click="isSidebarOpen = false" aria-label="Закрыть меню">✕</button>
        </div>
        <nav class="nav-section">
          <RouterLink
            v-for="item in menuItems"
            :key="item.path"
            :to="item.path"
            custom
            v-slot="{ navigate, isActive }"
          >
            <BaseButton
              class="nav-button"
              :class="{ active: isActive }"
              @click="() => { navigate(); isSidebarOpen = false; }"
              :text="item.label"
            />
          </RouterLink>
        </nav>
      </aside>

      <main ref="content" :inert="isSidebarOpen" class="main-content">
        <n-message-provider>
          <n-dialog-provider>
            <router-view></router-view>
          </n-dialog-provider>
        </n-message-provider>
      </main>
    </div>
  </n-config-provider>
</template>

<script setup>
import { computed, provide, ref, onBeforeUnmount, watch, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { NConfigProvider, ruRU, dateRuRU, NMessageProvider, NDialogProvider } from 'naive-ui';
import BaseButton from '@/components/ui/button/BaseButton.vue';

const route = useRoute();
const addEventCounter = ref(0);
const isSidebarOpen = ref(false);
const screen = window.matchMedia('(max-width: 992px)');
const compact = ref(screen.matches);
provide('admin-compact', compact);
const menuButton = ref(null);
const closeButton = ref(null);
const content = ref(null);
function scrollToTop() {
  content.value?.scrollTo(0, 0);
}
provide('admin-scroll-top', scrollToTop);

function resizeMenu() {
  compact.value = screen.matches;
  isSidebarOpen.value = false;
}
screen.addEventListener('change', resizeMenu);
onBeforeUnmount(() => screen.removeEventListener('change', resizeMenu));
watch(isSidebarOpen, async open => {
  await nextTick();
  if (compact.value) (open ? closeButton : menuButton).value?.focus();
});
watch(() => route.path, () => {
  isSidebarOpen.value = false;
  scrollToTop();
});

const sectionCanCreate = ref(true);
provide('admin-can-create', sectionCanCreate);
provide('admin-add-event', addEventCounter);

const menuItems = [
  { path: '/panel/users', label: 'Пользователи', name: 'AdminUsers' },
  { path: '/panel/categories', label: 'Категории', name: 'AdminCategories' },
  { path: '/panel/formats', label: 'Типы форматов', name: 'AdminFormats' },
  { path: '/panel/age-categories', label: 'Возрастные категории', name: 'AdminAge' },
  { path: '/panel/events', label: 'События', name: 'AdminEvents' },
  { path: '/panel/news', label: 'Новости', name: 'AdminNews' },
  { path: '/panel/reservations', label: 'Брони', name: 'AdminReservations' },
  { path: '/panel/team', label: 'Команда', name: 'AdminTeam' },
  { path: '/panel/cultural-space', label: 'Культурное пространство', name: 'CulturalSpace' },
  { path: '/panel/project', label: 'Проекты', name: 'AdminProject' },
  { path: '/panel/history', label: 'История', name: 'AdminHistory' },
  { path: '/panel/partner', label: 'Партнёры', name: 'AdminParther' },
  { path: '/panel/requisites', label: 'Резвизиты', name: 'AdminRequisites' },
  { path: '/panel/merch', label: '🛍 Магазин', name: 'AdminMerch' },
];

const currentSectionTitle = computed(() => route.meta.title || 'Управление');

const showAddButton = computed(() => {
  const hideOn = ['AdminReservations'];
  return !hideOn.includes(route.name) && sectionCanCreate.value;
});

const themeOverrides = {
  common: {
    primaryColor: '#FF6C36',
    primaryColorHover: '#DD5827',
    primaryColorPressed: '#FFA280',
    primaryColorSuppl: '#FF6C36'
  }
};

function triggerAddAction() {
  addEventCounter.value++;
}
</script>

<style scoped>
.admin-layout {
  display: grid;
  grid-template-columns: 322px 1fr;
  grid-template-rows: 116px 1fr;
  grid-template-areas:
    "header header"
    "sidebar main";
  height: 100vh;
  width: 100vw;
  overflow: hidden;
}

.main-header {
  grid-area: header;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 40px;
  background: #fff;
  border-bottom: 1px solid #e2e8f0;
  z-index: 10;
}

.left-sidebar {
  grid-area: sidebar;
  background: #fff;
  border-right: 1px solid #e2e8f0;
  padding: 25px 0;
  overflow-y: auto;
}

.nav-section {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.main-content {
  grid-area: main;
  background-color: #f9fafb;
  padding: 25px;
  overflow-y: auto;
}


.title-container {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 15px;
}

.title{
  width: max-content;
}

.section-header{
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-left: 9px;
  padding-left: 25px;
  height: calc(100% + 50px);
  width: 100%;
  border-left: 1px solid #e2e8f0;
}

.nav-button {
  width: 100%;
  background: none;
  color: #333333;
  font-weight: 500;
  font-size: 20px;
}

.nav-button:hover {
  background-color: #FF895D;
}

.nav-button.active {
  background-color: #FF6C36;
  color: white;
}

.burger-btn {
  display: none;
  background: none;
  border: none;
  cursor: pointer;
  color: #333;
  padding: 6px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sidebar-header-mobile {
  display: none;
}

.sidebar-overlay {
  display: none;
}

main {
  height: 100%;
}


@media (max-width: 992px) {
  .admin-layout {
    height: 100dvh;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
    grid-template-areas: "header" "main";
  }

  .main-header {
    padding: max(8px, env(safe-area-inset-top)) 12px 8px 6px;
    gap: 6px;
  }

  .title-container { display: none; }
  .burger-btn, .close-btn {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
  }

  .section-header {
    margin: 0;
    padding: 0;
    border: 0;
    height: auto;
    gap: 6px;
    min-width: 0;
  }

  .section-header h3 {
    font-size: clamp(16px, 4.5vw, 21px);
    line-height: 1.25;
    overflow-wrap: anywhere;
  }

  .section-header .add--btn {
    font-size: 15px;
    padding: 8px 12px;
    min-height: 44px;
    white-space: nowrap;
  }

  .left-sidebar {
    position: fixed;
    inset: 0 auto 0 0;
    width: min(320px, 90vw);
    z-index: 2000;
    padding: 0 12px max(16px, env(safe-area-inset-bottom));
    overscroll-behavior: contain;
    visibility: hidden;
  }

  .left-sidebar.open { visibility: visible; }
  .nav-section .nav-button {
    padding: 12px;
    justify-content: flex-start;
    text-align: left;
    font-size: 16px;
    min-height: 48px;
  }

  .sidebar-header-mobile {
    position: sticky;
    top: 0;
    background: white;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: max(8px, env(safe-area-inset-top)) 0 8px 12px;
    border-bottom: 1px solid #e2e8f0;
    font-weight: 700;
    font-size: 18px;
    margin-bottom: 10px;
  }

  .close-btn {
    background: none;
    border: none;
    font-size: 20px;
    cursor: pointer;
    color: #666;
  }

  .sidebar-overlay {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.4);
    z-index: 1900;
    backdrop-filter: blur(2px);
  }

  .main-content {
    height: auto;
    min-height: 0;
    min-width: 0;
    padding: 12px max(12px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  }
}
</style>

<style src="../pages/adminPanel/mobile.css"></style>
