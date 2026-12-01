<script setup>
/**
 * 软件列表 · 货架版式
 *
 * 页面分三段：
 *   1. 扉页式标题：左侧编号 + 巨字标题，右侧导语（与首页同一套排版语言）
 *   2. 货架：Infinite Menu 式的卡带墙（SoftwareShelf），承载全部交互
 *   3. 索引：全部软件的平铺清单，带真实链接——货架上的卡带是「操作」不是「链接」，
 *      爬虫与读屏需要一条不用拖拽就能到详情页的路
 *
 * 数据、加载／失败／空态一律走真接口，逻辑不因换版式而改变。
 */
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { localized } from '@/i18n'
import { fetchSoftwareList } from '@/api/site'
import SoftwareShelf from '@/components/SoftwareShelf.vue'

const { t } = useI18n()
const loading = ref(true)
const failed = ref(false)
const items = ref([])

const platformLabel = (value) => t(`platform.${value}`)

async function load() {
  loading.value = true
  failed.value = false
  try {
    items.value = await fetchSoftwareList()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="list">
    <!-- 1. 扉页式标题 -->
    <header class="container head">
      <span class="head__index mono reveal" style="--i: 0">{{ t('software.shelfIndex') }}</span>
      <h1 class="head__title reveal" style="--i: 1">{{ t('home.softwareTitle') }}</h1>
      <p class="head__lead reveal" style="--i: 2">{{ t('home.softwareLead') }}</p>
    </header>

    <!-- 2. 货架 -->
    <p v-if="loading" class="container state mono">{{ t('common.loading') }}</p>
    <div v-else-if="failed" class="container state state--row">
      <span class="muted">{{ t('common.error') }}</span>
      <button type="button" class="btn btn--sm" @click="load">{{ t('common.retry') }}</button>
    </div>
    <p v-else-if="!items.length" class="container state muted">{{ t('home.noSoftware') }}</p>
    <SoftwareShelf v-else :items="items" />

    <!-- 3. 索引：不用拖拽也能到详情页 -->
    <section
      v-if="!loading && items.length"
      class="container index"
      :aria-label="t('software.indexTitle')"
    >
      <div class="index__head">
        <h2 class="reveal">{{ t('software.indexTitle') }}</h2>
        <span class="mono muted">{{ String(items.length).padStart(2, '0') }}</span>
      </div>
      <ol class="index__list">
        <li v-for="(item, i) in items" :key="item.slug" class="reveal" :style="{ '--i': 2 + i }">
          <RouterLink :to="`/software/${item.slug}`" class="row">
            <span class="row__no mono">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="row__name">{{ localized(item.nameZh, item.nameEn) }}</span>
            <span class="row__tagline">{{ localized(item.taglineZh, item.taglineEn) }}</span>
            <span class="row__meta mono">
              <template v-if="item.latestVersion">{{ item.latestVersion }}</template>
              <template v-if="item.latestVersion && item.platforms?.length"> · </template>
              {{ (item.platforms || []).map(platformLabel).join(' / ') }}
            </span>
            <span class="row__arrow" aria-hidden="true">→</span>
          </RouterLink>
        </li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.list {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* ---------- 扉页式标题：编号顶左，巨字占主体，导语靠右对齐底线 ---------- */
.head {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
  grid-template-rows: auto auto;
  column-gap: 32px;
  align-items: end;
  padding-top: clamp(28px, 5vh, 56px);
  padding-bottom: clamp(12px, 2vh, 24px);
}

.head__index {
  grid-column: 1 / -1;
  font-size: 12px;
  letter-spacing: 0.16em;
  color: var(--accent-text);
  margin-bottom: 10px;
}

.head__title {
  font-family: var(--font-brand);
  font-size: clamp(56px, 8.6vw, 120px);
  line-height: 0.98;
  font-weight: 800;
  letter-spacing: -0.04em;
  color: var(--ink);
}

.head__lead {
  font-size: clamp(15px, 1.3vw, 18px);
  line-height: 1.9;
  color: var(--ink-soft);
  max-width: 34em;
  padding-bottom: 0.5em;
}

.state {
  padding-top: 24px;
  padding-bottom: 48px;
  font-size: 14px;
}

.state--row {
  display: flex;
  align-items: center;
  gap: 16px;
}

/* ---------- 索引 ---------- */
.index {
  padding-top: clamp(20px, 3vh, 36px);
  padding-bottom: var(--space-4);
}

.index__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 10px;
}

.index__head h2 {
  font-size: 13px;
  font-family: var(--font-code);
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--ink-faint);
}

.index__list {
  border-top: 1px solid var(--ink-a28);
}

.row {
  display: grid;
  grid-template-columns: 56px minmax(0, 0.7fr) minmax(0, 1.3fr) minmax(0, auto) 32px;
  align-items: center;
  gap: 20px;
  padding: 18px 12px;
  border-bottom: 1px solid var(--ink-a22);
  position: relative;
  transition: background-color var(--dur-2) var(--ease-in-out);
}

/* 悬停时左侧升起一道主色竖线，像光标停在唱片清单的某一行 */
.row::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--red);
  transform: scaleY(0);
  transform-origin: top;
  transition: transform var(--dur-2) var(--ease-out);
}

.row:hover {
  background: var(--accent-soft);
  border-radius: var(--radius-md);
  border-bottom-color: transparent;
}

.row:hover::before {
  transform: scaleY(1);
}

.row__no {
  font-size: 12px;
  letter-spacing: 0.12em;
  color: var(--ink-faint);
}

.row__name {
  font-family: var(--font-brand);
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--ink);
}

.row__tagline {
  font-size: 14px;
  color: var(--ink-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row__meta {
  font-size: 12px;
  letter-spacing: 0.04em;
  color: var(--ink-faint);
  white-space: nowrap;
}

.row__arrow {
  justify-self: end;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1px solid var(--ink-a22);
  border-radius: 999px;
  font-size: 16px;
  color: var(--ink-soft);
  background: var(--card);
  transition:
    transform var(--dur-2) var(--ease-spring),
    background-color var(--dur-2) var(--ease-in-out),
    color var(--dur-2) var(--ease-in-out),
    border-color var(--dur-2) var(--ease-in-out);
}

.row:hover .row__arrow {
  transform: translate3d(6px, 0, 0);
  background: var(--chip-on-bg);
  color: var(--chip-on-ink);
  border-color: var(--chip-on-border);
}

@media (max-width: 1120px) {
  .head {
    grid-template-columns: minmax(0, 1fr);
  }

  .row {
    grid-template-columns: 40px minmax(0, 1fr) auto 24px;
  }

  .row__tagline {
    display: none;
  }
}

@media (max-width: 720px) {
  .row {
    grid-template-columns: minmax(0, 1fr) 24px;
    gap: 10px;
  }

  .row__no,
  .row__meta {
    display: none;
  }

  .row__name {
    font-size: 18px;
  }
}
</style>
