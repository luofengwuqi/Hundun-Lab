<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { LOCALE_LABELS, setLocale } from '@/i18n'
import ThemeToggle from '@/components/ThemeToggle.vue'
import BrandMark from '@/components/BrandMark.vue'
import { useSessionStore } from '@/stores/session'
import { logout } from '@/api/site'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const session = useSessionStore()

/**
 * 窄屏抽屉。桌面导航在 860px 以下让位给汉堡按钮——
 * 原来的做法是整条导航 display:none，小屏用户直接没有导航可用。
 */
const menuOpen = ref(false)

// 主导航固定两项（D076）：扩展没有站点级入口，只能从软件详情页进
const navItems = computed(() => [
  { to: '/', label: t('nav.home') },
  { to: '/software', label: t('nav.software') },
])

// 后台入口只给管理员看，放在用户区（不是主导航，D076 不受影响）：
// 否则管理员从后台点「回到站点」后就再也走不回去了
const canEnterAdmin = computed(() => Number(session.user?.status ?? 0) >= 2)

function isActive(item) {
  if (item.to === '/') return route.path === '/'
  return route.path.startsWith(item.to)
}

/* ---------- 滑动指示器 ----------
   选中态不再由每个链接自己画底色，而是一枚共享的「胶囊」在链接之间滑过去：
   换页时它从旧位置滑到新位置，两条链接之间因此有了连续性。
   胶囊的位置靠量 DOM（链接宽度随文案与语言变，CSS 猜不出来），
   所以换页、换语言、改窗口、字体加载完都要重量一次。 */
const navEl = ref(null)
const pill = ref({ x: 0, y: 0, w: 0, h: 0, ready: false })

function movePill() {
  const nav = navEl.value
  const active = nav?.querySelector('.site-nav__link.is-active')
  if (!nav || !active) {
    pill.value.ready = false
    return
  }
  pill.value = {
    x: active.offsetLeft,
    y: active.offsetTop,
    w: active.offsetWidth,
    h: active.offsetHeight,
    ready: true,
  }
}

function schedulePill() {
  requestAnimationFrame(() => {
    nextTick(movePill)
  })
}

const pillStyle = computed(() => ({
  transform: `translate3d(${pill.value.x}px, ${pill.value.y}px, 0)`,
  width: `${pill.value.w}px`,
  height: `${pill.value.h}px`,
  opacity: pill.value.ready ? 1 : 0,
}))

let resizeObserver = null

onMounted(() => {
  movePill()
  resizeObserver = new ResizeObserver(movePill)
  resizeObserver.observe(navEl.value)
  document.fonts?.ready.then(movePill)
  window.addEventListener('resize', movePill)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  window.removeEventListener('resize', movePill)
})

watch(() => route.fullPath, schedulePill)
watch(locale, schedulePill)

function closeMenu() {
  menuOpen.value = false
}

function switchLocale(next) {
  setLocale(next)
  closeMenu()
}

// 换页即收起：抽屉是导航，不是常驻面板
watch(() => route.fullPath, closeMenu)

function onKeydown(event) {
  if (event.key === 'Escape') closeMenu()
}

watch(menuOpen, (open) => {
  if (open) document.addEventListener('keydown', onKeydown)
  else document.removeEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))

async function handleLogout() {
  try {
    await logout()
  } catch {
    // 服务端令牌可能已经失效，本地照样要清干净
  }
  session.clear()
  closeMenu()
  router.push('/')
}
</script>

<template>
  <header class="site-header">
    <div class="container site-header__inner">
      <RouterLink to="/" class="brand" :aria-label="t('nav.home')">
        <span class="brand__mark" aria-hidden="true"><BrandMark /></span>
        <span class="brand__text">HUNDUN<em>LAB</em></span>
      </RouterLink>

      <nav ref="navEl" class="site-nav" :aria-label="t('nav.home')">
        <span class="site-nav__pill" aria-hidden="true" :style="pillStyle"></span>
        <template v-for="item in navItems" :key="item.to">
          <span v-if="item.disabled" class="site-nav__link is-disabled" :title="t('common.empty')">
            {{ item.label }}
          </span>
          <RouterLink
            v-else
            :to="item.to"
            class="site-nav__link"
            :class="{ 'is-active': isActive(item) }"
          >
            {{ item.label }}
          </RouterLink>
        </template>
      </nav>

      <div class="site-header__actions">
        <button
          type="button"
          class="menu-btn"
          :aria-expanded="menuOpen"
          aria-controls="site-drawer"
          :aria-label="t('nav.menu')"
          @click="menuOpen = !menuOpen"
        >
          <span class="menu-btn__bars" aria-hidden="true"><i></i><i></i><i></i></span>
        </button>

        <ThemeToggle />

        <div class="lang-switch" role="group" :aria-label="t('nav.language')">
          <button
            type="button"
            class="lang-switch__btn"
            :class="{ 'is-on': locale === 'zh' }"
            @click="switchLocale('zh')"
          >
            {{ LOCALE_LABELS.zh }}
          </button>
          <button
            type="button"
            class="lang-switch__btn"
            :class="{ 'is-on': locale === 'en' }"
            @click="switchLocale('en')"
          >
            {{ LOCALE_LABELS.en }}
          </button>
        </div>

        <template v-if="session.isLoggedIn">
          <span class="whoami mono">{{ session.displayName }}</span>
          <RouterLink v-if="canEnterAdmin" to="/admin" class="btn btn--ghost btn--sm">
            {{ t('nav.admin') }}
          </RouterLink>
          <button type="button" class="btn btn--ghost btn--sm" @click="handleLogout">
            {{ t('nav.logout') }}
          </button>
        </template>
        <RouterLink v-else to="/login" class="btn btn--primary btn--sm">{{
          t('nav.login')
        }}</RouterLink>
      </div>
    </div>

    <!-- 窄屏抽屉：导航 + 语言 + 登录态都收在这里，宽屏隐藏 -->
    <Transition name="drawer">
      <div v-if="menuOpen" id="site-drawer" class="drawer">
        <nav class="drawer__nav" :aria-label="t('nav.menu')">
          <template v-for="item in navItems" :key="item.to">
            <span v-if="item.disabled" class="drawer__link is-disabled">{{ item.label }}</span>
            <RouterLink
              v-else
              :to="item.to"
              class="drawer__link"
              :class="{ 'is-active': isActive(item) }"
            >
              {{ item.label }}
            </RouterLink>
          </template>
        </nav>

        <div class="drawer__foot">
          <div class="lang-switch" role="group" :aria-label="t('nav.language')">
            <button
              type="button"
              class="lang-switch__btn"
              :class="{ 'is-on': locale === 'zh' }"
              @click="switchLocale('zh')"
            >
              {{ LOCALE_LABELS.zh }}
            </button>
            <button
              type="button"
              class="lang-switch__btn"
              :class="{ 'is-on': locale === 'en' }"
              @click="switchLocale('en')"
            >
              {{ LOCALE_LABELS.en }}
            </button>
          </div>

          <RouterLink v-if="canEnterAdmin" to="/admin" class="btn btn--ghost btn--sm">
            {{ t('nav.admin') }}
          </RouterLink>
          <button
            v-if="session.isLoggedIn"
            type="button"
            class="btn btn--ghost btn--sm"
            @click="handleLogout"
          >
            {{ t('nav.logout') }}
          </button>
          <RouterLink v-else to="/login" class="btn btn--primary btn--sm">{{
            t('nav.login')
          }}</RouterLink>
        </div>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
/* D043：全站头部只有这一份，别在页面里另写一套。
   现代版：72px 高、纸底磨砂（backdrop-filter）、一条发丝线收底；
   主色不再铺满整条底边，只留在品牌字与胶囊上。 */
.site-header {
  position: fixed;
  inset: 0 0 auto 0;
  height: var(--header-h);
  z-index: var(--z-header);
  background: color-mix(in srgb, var(--paper) 80%, transparent);
  -webkit-backdrop-filter: blur(16px) saturate(1.4);
  backdrop-filter: blur(16px) saturate(1.4);
  border-bottom: 1px solid var(--ink-a22);
  animation: header-in var(--dur-3) var(--ease-out) both;
}

.site-header__inner {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 24px 40px;
}

/* 品牌图形标：docs/design/logo/hundun-lab-mark-plain.svg，内联后随 currentColor 上色 */
.brand {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  flex: none;
}

.brand__mark {
  display: block;
  width: 36px;
  height: 36px;
  flex: none;
  color: var(--accent-text);
  transition: transform var(--dur-3) var(--ease-spring);
}

.brand:hover .brand__mark {
  transform: rotate(-10deg) scale(1.06);
}

.brand__mark svg {
  display: block;
  width: 100%;
  height: 100%;
}

.brand__text {
  font-family: var(--font-brand);
  font-weight: 700;
  font-size: 20px;
  letter-spacing: 0.01em;
  color: var(--ink);
}

.brand__text em {
  font-style: normal;
  color: var(--accent-text);
}

/* ---------- 主导航与滑动胶囊 ---------- */

.site-nav {
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  height: 100%;
}

/* 胶囊是导航里唯一一块「选中底色」：链接自己不再画底，只负责文字变色 */
.site-nav__pill {
  position: absolute;
  left: 0;
  top: 0;
  border-radius: 999px;
  background: var(--chip-on-bg);
  border: 1px solid var(--chip-on-border);
  box-shadow: var(--shadow-1);
  pointer-events: none;
  transition:
    transform var(--dur-2) var(--ease-out),
    width var(--dur-2) var(--ease-out),
    opacity var(--dur-2) var(--ease-out);
}

.site-nav__link {
  position: relative;
  z-index: 1;
  padding: 7px 18px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
  border: 1px solid transparent;
  border-radius: 999px;
  color: var(--ink-soft);
  transition:
    color var(--dur-2) var(--ease-in-out),
    background-color var(--dur-2) var(--ease-in-out);
}

.site-nav__link:hover {
  color: var(--ink);
  background: var(--accent-soft);
}

.site-nav__link.is-active {
  color: var(--chip-on-ink);
}

.site-nav__link.is-active:hover {
  background: none;
}

.site-nav__link.is-disabled {
  color: var(--ink-faint);
  cursor: not-allowed;
}

.site-header__actions {
  display: flex;
  align-items: center;
  gap: 16px;
  flex: none;
}

/* 页头里的登录／退出：36px 高的圆角块；颜色仍走 --btn-primary-* 令牌 */
.site-header__actions .btn--sm {
  height: 36px;
  padding: 0 16px;
  border-color: var(--btn-primary-border);
  border-radius: 999px;
  font-size: 13.5px;
}

.whoami {
  font-size: 12px;
  color: var(--ink-soft);
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 原型是 46px 高的圆胶囊「中 / EN」；Vue 要真切换，所以保留两个按钮 */
.lang-switch {
  display: inline-flex;
  height: 36px;
  border: 1px solid var(--ink-a28);
  border-radius: 999px;
  overflow: hidden;
  background: var(--card);
}

.lang-switch__btn {
  padding: 0 14px;
  font-family: var(--font-code);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  background: transparent;
  color: var(--accent-text);
  transition: background-color var(--dur-2) var(--ease-in-out);
}

.lang-switch__btn + .lang-switch__btn {
  border-left: 1px solid var(--ink-a22);
}

.lang-switch__btn.is-on {
  background: var(--chip-on-bg);
  color: var(--chip-on-ink);
}

.site-header__actions .lang-switch__btn.is-on {
  background: var(--ink);
  color: var(--paper);
}

/* 汉堡按钮：宽屏不出现，窄屏才接管导航 */
.menu-btn {
  display: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--ink-a28);
  border-radius: 10px;
  background: var(--card);
  cursor: pointer;
}

.menu-btn__bars {
  display: grid;
  gap: 4px;
}

.menu-btn__bars i {
  display: block;
  width: 16px;
  height: 2px;
  background: var(--ink);
}

/* ---------- 窄屏抽屉 ---------- */

.drawer {
  display: none;
  position: fixed;
  top: var(--header-h);
  left: 0;
  right: 0;
  bottom: 0;
  z-index: var(--z-drawer);
  padding: 16px 20px 26px;
  overflow-y: auto;
  background: var(--paper);
  border-top: 1px solid var(--ink-a22);
}

.drawer-enter-active,
.drawer-leave-active {
  transition:
    opacity var(--dur-2) var(--ease-out),
    transform var(--dur-2) var(--ease-out);
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
  transform: translate3d(0, -14px, 0);
}

.drawer__nav {
  display: grid;
}

.drawer__link {
  display: block;
  padding: 14px 12px;
  font-size: 17px;
  font-weight: 600;
  border-radius: var(--radius-md);
  border-bottom: 1px solid var(--ink-a22);
}

.drawer__link:hover {
  background: var(--accent-soft);
}

.drawer__link.is-active {
  color: var(--accent-text);
}

.drawer__link.is-disabled {
  color: var(--ink-faint);
}

.drawer__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 20px;
}

@media (max-width: 860px) {
  /* 只收页头里那一份；抽屉里的语言切换要留着，所以选择器不能写成 .site-header .lang-switch */
  .site-nav,
  .site-header__actions .lang-switch,
  .site-header__actions .btn,
  .whoami {
    display: none;
  }

  .site-header__inner {
    gap: 12px;
  }

  .site-header__actions {
    margin-left: auto;
  }

  .menu-btn {
    display: inline-flex;
  }

  .drawer {
    display: block;
  }
}
</style>
