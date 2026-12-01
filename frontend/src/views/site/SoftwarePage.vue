<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { fetchSoftwareDetail, requestDownloadTicket } from '@/api/site'
import { localized } from '@/i18n'
import { useSessionStore } from '@/stores/session'
import AuthDialog from '@/components/AuthDialog.vue'
import ExtensionSection from '@/components/ExtensionSection.vue'

const { t, te } = useI18n()
const route = useRoute()
const session = useSessionStore()

const loading = ref(true)
const failed = ref(false)
const notFound = ref(false)
const detail = ref(null)

const authOpen = ref(false)
const pendingAsset = ref(null)
const busyAssetId = ref(null)
const notice = ref({ type: '', key: '' })

const name = computed(() =>
  detail.value ? localized(detail.value.nameZh, detail.value.nameEn) : '',
)
const tagline = computed(() =>
  detail.value ? localized(detail.value.taglineZh, detail.value.taglineEn) : '',
)

/**
 * 仓库地址（D101）：以子表 `repos` 为准，0..n 条 —— 同一个仓库的多个镜像
 * （GitHub / Gitee）与多个不同仓库都在这里，各带自己的标签。
 *
 * 兜底那条不是凑数：`software.repo_url` 列在存量库还没跑 `db/12` 时仍可能有值，
 * 没有它，升级的瞬间详情页会突然少一个源码链接。
 */
const repoLinks = computed(() => {
  const list = detail.value?.repos
  if (Array.isArray(list) && list.length) {
    return list.map((item) => ({
      url: item.url,
      label: localized(item.labelZh, item.labelEn),
      type: item.repoType,
    }))
  }
  if (detail.value?.repoUrl) {
    return [{ url: detail.value.repoUrl, label: t('software.repo'), type: 'source' }]
  }
  return []
})
const introParagraphs = computed(() => {
  if (!detail.value) return []
  const text = localized(detail.value.introZh, detail.value.introEn) || ''
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
})
const latestRelease = computed(() => detail.value?.releases?.[0] || null)
// 主按钮优先给 Windows 安装包，没有则退回第一个包
const primaryAsset = computed(() => {
  const assets = latestRelease.value?.assets || []
  return assets.find((a) => a.platform === 'win32') || assets[0] || null
})

async function load(slug) {
  loading.value = true
  failed.value = false
  notFound.value = false
  try {
    detail.value = await fetchSoftwareDetail(slug)
    document.title = `${localized(detail.value.nameZh, detail.value.nameEn)} · Hundun Lab`
  } catch (error) {
    if (error?.errorCode === 'SOFTWARE_NOT_FOUND') {
      notFound.value = true
    } else {
      failed.value = true
    }
  } finally {
    loading.value = false
  }
}

function formatSize(bytes) {
  if (!bytes) return '—'
  const mb = bytes / 1024 / 1024
  return `${mb.toFixed(1)} MB`
}

function formatDate(value) {
  return value ? String(value).slice(0, 10) : '—'
}

function assetLabel(asset) {
  const platform = t(`platform.${asset.platform}`)
  return `${platform} · ${asset.packageType.toUpperCase()} · ${asset.arch}`
}

// 后端只返回错误码，翻译交给前端；没有对应文案时回落到通用错误，绝不把 errors.XXX 甩给用户
function errorTextKey(code) {
  const key = `errors.${code || 'INTERNAL_ERROR'}`
  return te(key) ? key : 'common.error'
}

function openAuth(asset) {
  pendingAsset.value = asset || null
  authOpen.value = true
}

async function issueTicket(asset) {
  if (!asset || busyAssetId.value) return
  busyAssetId.value = asset.id
  notice.value = { type: '', key: '' }
  try {
    const ticket = await requestDownloadTicket(asset.id)
    // OSS 预签名地址：直接跳转，安装包不经过应用服务器
    window.location.href = ticket.url
    notice.value = { type: 'ok', key: 'download.started' }
  } catch (error) {
    if (error?.errorCode === 'AUTH_NOT_LOGGED_IN' || error?.errorCode === 'AUTH_TOKEN_EXPIRED') {
      session.clear()
      openAuth(asset)
    } else if (error?.errorCode === 'DOWNLOAD_STORAGE_UNAVAILABLE') {
      notice.value = { type: 'error', key: 'download.storageUnavailable' }
    } else {
      notice.value = { type: 'error', key: errorTextKey(error?.errorCode) }
    }
  } finally {
    busyAssetId.value = null
  }
}

function startDownload(asset) {
  if (!asset) return
  if (!session.isLoggedIn) {
    openAuth(asset)
    return
  }
  issueTicket(asset)
}

// 登录成功 → 自动续上刚才被打断的那次下载，用户不用再点一次
function onAuthSuccess() {
  const asset = pendingAsset.value
  pendingAsset.value = null
  if (asset) {
    issueTicket(asset)
  }
}

async function copyChecksum(text) {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    notice.value = { type: 'ok', key: 'common.copied' }
  } catch {
    notice.value = { type: 'error', key: 'common.error' }
  }
}

const slug = computed(() => String(route.params.slug || ''))

/**
 * 区块连号：简介 / 特性 / 截图都可能是空的（后台没填就不显示），
 * 编号按「实际会出现的区块」顺排，页面上不会出现 01 直接跳到 03。
 */
const sections = computed(() => {
  const d = detail.value
  return [
    { key: 'overview', show: introParagraphs.value.length > 0 },
    { key: 'features', show: !!d?.features?.length },
    { key: 'screenshots', show: !!d?.screenshots?.length },
    { key: 'releases', show: true },
  ]
    .filter((section) => section.show)
    .map((section, i) => ({ ...section, no: String(i + 1).padStart(2, '0') }))
})

function noOf(key) {
  return sections.value.find((section) => section.key === key)?.no || ''
}

onMounted(() => load(slug.value))
watch(
  () => slug.value,
  (slug) => {
    if (slug) load(slug)
  },
)
</script>

<template>
  <div class="software-page">
    <div class="container detail">
      <p v-if="loading" class="state mono">{{ t('common.loading') }}</p>

      <div v-else-if="notFound" class="state state--card reveal">
        <span class="state__code mono">404</span>
        <p>{{ t('software.notFound') }}</p>
        <RouterLink to="/software" class="btn btn--primary">{{ t('software.back') }}</RouterLink>
      </div>

      <div v-else-if="failed" class="state state--card reveal">
        <span class="state__code mono">500</span>
        <p>{{ t('common.error') }}</p>
        <button type="button" class="btn" @click="load(slug)">{{ t('common.retry') }}</button>
      </div>

      <template v-else-if="detail">
        <RouterLink to="/software" class="crumb mono reveal" style="--i: 0">
          ← {{ t('software.back') }}
        </RouterLink>

        <!-- 扉页：编号 + 巨字名称 + 下载入口；右侧是跟着滚动的规格卡 -->
        <header class="hero" :class="{ 'hero--cover': detail.coverUrl }">
          <div class="hero__copy">
            <div class="hero__tags reveal" style="--i: 1">
              <span v-if="latestRelease" class="tag tag--red mono"
                >v{{ latestRelease.version }}</span
              >
              <span v-for="p in detail.platforms" :key="p.platform" class="tag">
                {{ t(`platform.${p.platform}`) }}
              </span>
            </div>
            <h1 class="hero__title reveal" style="--i: 1">{{ name }}</h1>
            <p class="hero__tagline reveal" style="--i: 2">{{ tagline }}</p>

            <div class="hero__actions reveal" style="--i: 3">
              <button
                v-if="primaryAsset"
                type="button"
                class="btn btn--primary btn--lg"
                :disabled="busyAssetId === primaryAsset.id"
                @click="startDownload(primaryAsset)"
              >
                {{
                  busyAssetId === primaryAsset.id ? t('download.preparing') : t('software.download')
                }}
                <span class="mono hero__size">{{ formatSize(primaryAsset.fileSize) }}</span>
              </button>
              <span v-if="!session.isLoggedIn" class="muted hero__hint">
                {{ t('software.downloadHint') }}
              </span>
            </div>

            <p v-if="notice.key" class="notice mono" :class="`notice--${notice.type}`">
              {{ t(notice.key) }}
            </p>
          </div>

          <figure v-if="detail.coverUrl" class="hero__cover reveal" style="--i: 2">
            <img :src="detail.coverUrl" :alt="name" />
          </figure>

          <aside class="hero__side reveal" style="--i: 3">
            <dl>
              <div v-if="detail.license">
                <dt>{{ t('software.license') }}</dt>
                <dd class="mono">{{ detail.license }}</dd>
              </div>
              <div v-if="repoLinks.length">
                <dt>{{ t('software.repo') }}</dt>
                <dd>
                  <ul class="repo-list">
                    <li v-for="link in repoLinks" :key="link.url" class="repo-list__item">
                      <span class="repo-list__label">{{ link.label }}</span>
                      <a :href="link.url" target="_blank" rel="noopener noreferrer" class="mono">
                        {{ link.url.replace(/^https?:\/\//, '') }}
                      </a>
                    </li>
                  </ul>
                </dd>
              </div>
              <div v-if="detail.techStack.length">
                <dt>{{ t('software.techStack') }}</dt>
                <dd class="tech">
                  <span v-for="tech in detail.techStack" :key="tech" class="tag">{{ tech }}</span>
                </dd>
              </div>
            </dl>
          </aside>
        </header>

        <!-- 简介 -->
        <section v-if="introParagraphs.length" class="block">
          <div class="block__head">
            <span class="block__no mono">{{ noOf('overview') }}</span>
            <h2>{{ t('software.overview') }}</h2>
          </div>
          <div class="prose block__body">
            <p v-for="(para, i) in introParagraphs" :key="i">{{ para }}</p>
          </div>
        </section>

        <!-- 功能特性 -->
        <section v-if="detail.features.length" class="block">
          <div class="block__head">
            <span class="block__no mono">{{ noOf('features') }}</span>
            <h2>{{ t('software.features') }}</h2>
          </div>
          <div class="feature-grid">
            <article v-for="(f, i) in detail.features" :key="i" class="feature">
              <div class="feature__top">
                <span class="mono feature__no">{{ String(i + 1).padStart(2, '0') }}</span>
                <span class="feature__icon" aria-hidden="true">{{ f.icon }}</span>
              </div>
              <h3 class="feature__title">{{ localized(f.titleZh, f.titleEn) }}</h3>
              <p class="feature__desc">{{ localized(f.descZh, f.descEn) }}</p>
            </article>
          </div>
        </section>

        <!-- 截图（后台没上传就不显示这一块，不留空壳） -->
        <section v-if="detail.screenshots.length" class="block">
          <div class="block__head">
            <span class="block__no mono">{{ noOf('screenshots') }}</span>
            <h2>{{ t('software.screenshots') }}</h2>
          </div>
          <div class="shots">
            <figure v-for="(s, i) in detail.screenshots" :key="i" class="shot">
              <div class="shot__frame">
                <img
                  :src="s.imageUrl"
                  :alt="localized(s.captionZh, s.captionEn) || name"
                  loading="lazy"
                />
              </div>
              <figcaption class="mono">{{ localized(s.captionZh, s.captionEn) }}</figcaption>
            </figure>
          </div>
        </section>

        <!-- 版本记录 -->
        <section class="block">
          <div class="block__head">
            <span class="block__no mono">{{ noOf('releases') }}</span>
            <h2>{{ t('software.releases') }}</h2>
          </div>

          <p v-if="!detail.releases.length" class="muted">{{ t('software.noRelease') }}</p>

          <div v-for="release in detail.releases" :key="release.id" class="release">
            <div class="release__ver">
              <span class="mono release__num">v{{ release.version }}</span>
              <span class="tag">{{ release.channel }}</span>
            </div>

            <div class="release__body">
              <span class="mono release__date">{{ formatDate(release.publishedAt) }}</span>

              <div v-if="release.notesZh || release.notesEn" class="release__notes prose">
                <p>{{ localized(release.notesZh, release.notesEn) }}</p>
              </div>

              <p v-if="!release.assets.length" class="muted release__empty">
                {{ t('software.noAsset') }}
              </p>

              <ul v-else class="assets">
                <li v-for="asset in release.assets" :key="asset.id" class="assets__row">
                  <div class="assets__info">
                    <span class="assets__label mono">{{ assetLabel(asset) }}</span>
                    <span class="assets__file mono">{{ asset.fileName }}</span>
                  </div>
                  <div class="assets__meta mono">
                    <span>{{ formatSize(asset.fileSize) }}</span>
                    <button
                      v-if="asset.sha256"
                      type="button"
                      class="assets__sha"
                      :title="asset.sha256"
                      @click="copyChecksum(asset.sha256)"
                    >
                      {{ asset.sha256.slice(0, 12) }}…
                    </button>
                  </div>
                  <button
                    type="button"
                    class="btn btn--sm"
                    :disabled="busyAssetId === asset.id"
                    @click="startDownload(asset)"
                  >
                    {{
                      busyAssetId === asset.id ? t('download.preparing') : t('software.download')
                    }}
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <!-- F07：扩展市场在详情页内，没有站点级入口（D074/D076） -->
        <ExtensionSection v-if="detail" :slug="slug" />
      </template>
    </div>

    <AuthDialog v-model:open="authOpen" @success="onAuthSuccess" />
  </div>
</template>

<style scoped>
.software-page {
  padding-bottom: var(--space-4);
}

.detail {
  padding-top: clamp(24px, 4vh, 44px);
}

.state {
  padding: 32px 0;
  font-size: 14px;
}

.state--card {
  margin-top: clamp(24px, 8vh, 96px);
  padding: clamp(28px, 5vh, 48px);
  display: grid;
  justify-items: center;
  gap: var(--space-3);
  text-align: center;
  background: var(--card);
  border: 1px solid var(--ink-a22);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-3);
  font-size: 18px;
}

.state__code {
  font-size: clamp(48px, 7vw, 88px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.06em;
  color: var(--accent-text);
}

.crumb {
  display: inline-block;
  font-size: 12px;
  letter-spacing: 0.08em;
  color: var(--ink-faint);
  transition:
    color var(--dur-1) var(--ease-out),
    transform var(--dur-2) var(--ease-out);
}

.crumb:hover {
  color: var(--accent-text);
  transform: translate3d(-6px, 0, 0);
}

/* ---------- 扉页 ---------- */
.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 0.5fr);
  gap: 40px;
  margin-top: 18px;
  padding-bottom: clamp(32px, 5vh, 56px);
  border-bottom: 1px solid var(--ink-a28);
}

.hero--cover {
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.9fr) minmax(0, 0.5fr);
}

.hero__tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.hero__title {
  margin-top: 16px;
  font-family: var(--font-brand);
  font-size: clamp(52px, 6.4vw, 96px);
  line-height: 0.98;
  font-weight: 800;
  letter-spacing: -0.04em;
  color: var(--ink);
}

.hero__tagline {
  margin-top: 18px;
  font-size: clamp(17px, 1.5vw, 21px);
  line-height: 1.7;
  color: var(--ink-soft);
  max-width: 30em;
}

.hero__actions {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-top: 30px;
  flex-wrap: wrap;
}

/* 下载键沿用扉页主按钮：52px 高、主色描边、右下 3px 硬影 */
.hero__actions .btn--lg {
  height: clamp(44px, 5.08vh, 52px);
  padding: 0 28px;
  border: 1px solid var(--btn-primary-border);
  border-radius: 999px;
  font-family: var(--font-ui);
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.01em;
  text-transform: none;
  box-shadow: var(--shadow-2);
  transition:
    transform var(--dur-1) var(--ease-out),
    box-shadow var(--dur-1) var(--ease-out),
    background-color var(--dur-2) var(--ease-in-out);
}

.hero__actions .btn--lg:hover:not(:disabled) {
  transform: translate3d(0, -2px, 0);
  box-shadow: var(--shadow-3);
}

.hero__actions .btn--lg:active:not(:disabled) {
  transform: none;
  box-shadow: var(--shadow-1);
}

.hero__size {
  font-size: 12px;
  opacity: 0.8;
}

.hero__hint {
  font-size: 13px;
}

.hero__cover {
  margin: 0;
  align-self: center;
  border: 1px solid var(--ink-a22);
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: var(--card);
  box-shadow: var(--shadow-3);
  transition: transform var(--dur-4) var(--ease-out);
}

.hero__cover:hover {
  transform: scale(1.02) rotate(-0.6deg);
}

.hero__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* 规格卡：跟着滚动，长页面里仓库与许可证始终在手边 */
.hero__side {
  align-self: start;
  position: sticky;
  top: calc(var(--header-h) + 24px);
  padding: 24px 24px 20px;
  background: var(--card);
  border: 1px solid var(--ink-a22);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-2);
}

.hero__side::before {
  content: '';
  position: absolute;
  top: 0;
  left: 24px;
  width: 56px;
  height: 3px;
  border-radius: 0 0 3px 3px;
  background: var(--red);
}

.hero__side dl {
  display: grid;
  gap: 18px;
}

.hero__side dt {
  font-family: var(--font-code);
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-faint);
  margin-bottom: 6px;
}

.hero__side dd {
  font-size: 14px;
  color: var(--ink);
}

.hero__side a {
  color: var(--accent-text);
  font-size: 13px;
  word-break: break-all;
}

.hero__side a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.tech {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* 仓库地址（D101）：0..n 条，一条一行；标签在前，地址在后，地址可折行 */
.repo-list {
  display: grid;
  gap: 8px;
  list-style: none;
}

.repo-list__item {
  display: grid;
  gap: 2px;
}

.repo-list__label {
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--ink-faint);
}

.notice {
  margin-top: 14px;
  font-size: 12px;
}

.notice--ok {
  color: var(--teal-text);
}

.notice--error {
  color: var(--accent-text);
}

/* ---------- 区块：通栏编号 + 标题 ---------- */
.block {
  margin-top: clamp(40px, 6vh, 72px);
}

.block__head {
  display: flex;
  align-items: baseline;
  gap: 18px;
  padding-top: 18px;
  border-top: 1px solid var(--ink-a28);
}

.block__no {
  font-size: 13px;
  letter-spacing: 0.18em;
  color: var(--accent-text);
}

.block__head h2 {
  font-family: var(--font-brand);
  font-size: clamp(26px, 2.6vw, 36px);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.1;
  color: var(--ink);
}

.block__body {
  margin-top: 22px;
  max-width: min(68ch, 100%);
  font-size: 17px;
  line-height: 1.9;
}

/* ---------- 功能特性 ---------- */
.feature-grid {
  margin-top: 26px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 18px;
}

.feature {
  position: relative;
  padding: 22px 22px 20px;
  overflow: hidden;
  background: var(--card);
  border: 1px solid var(--ink-a22);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-2);
  transition:
    transform var(--dur-2) var(--ease-spring),
    box-shadow var(--dur-2) var(--ease-out);
}

.feature:hover {
  transform: translate3d(0, -4px, 0);
  box-shadow: var(--shadow-3);
}

.feature::before {
  content: '';
  position: absolute;
  top: 0;
  left: 22px;
  width: 36px;
  height: 3px;
  border-radius: 0 0 3px 3px;
  background: var(--red);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform var(--dur-2) var(--ease-out);
}

.feature:hover::before {
  transform: scaleX(1);
}

.feature__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.feature__no {
  font-size: 12px;
  letter-spacing: 0.14em;
  color: var(--ink-faint);
}

.feature__icon {
  font-size: 22px;
  line-height: 1;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: var(--paper-2);
  border: 1px solid var(--ink-a22);
}

.feature__title {
  margin-top: 22px;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.feature__desc {
  margin-top: 8px;
  font-size: 14.5px;
  line-height: 1.75;
  color: var(--ink-soft);
}

/* ---------- 截图 ---------- */
.shots {
  margin-top: 26px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 18px;
}

.shot {
  margin: 0;
}

.shot__frame {
  overflow: hidden;
  border: 1px solid var(--ink-a22);
  border-radius: var(--radius-md);
  background: var(--card);
  box-shadow: var(--shadow-2);
}

.shot__frame img {
  display: block;
  width: 100%;
  transition: transform var(--dur-4) var(--ease-out);
}

.shot:hover img {
  transform: scale(1.04);
}

.shot figcaption {
  margin-top: 10px;
  font-size: 12px;
  letter-spacing: 0.06em;
  color: var(--ink-faint);
}

/* ---------- 版本记录：左版本号、右内容 ---------- */
.release {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr);
  gap: 28px;
  margin-top: 26px;
  padding-top: 18px;
  border-top: 1px solid var(--ink-a22);
}

.release__ver {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.release__num {
  font-family: var(--font-brand);
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--ink);
}

.release__date {
  font-size: 12px;
  color: var(--ink-faint);
}

.release__notes {
  margin-top: 10px;
  font-size: 14.5px;
  line-height: 1.8;
  white-space: pre-line;
}

.release__empty {
  margin-top: 10px;
  font-size: 13px;
}

.assets {
  margin-top: 14px;
}

.assets__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--ink-a22);
}

.assets__info {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.assets__label {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.assets__file {
  font-size: 11px;
  color: var(--ink-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.assets__meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--ink-soft);
}

.assets__sha {
  font-family: var(--font-code);
  font-size: 11px;
  border-bottom: 1px dotted var(--ink-faint);
  cursor: pointer;
  transition:
    color var(--dur-1) var(--ease-out),
    border-color var(--dur-1) var(--ease-out);
}

.assets__sha:hover {
  color: var(--accent-text);
  border-color: var(--red);
}

@media (max-width: 1120px) {
  .hero,
  .hero--cover {
    grid-template-columns: minmax(0, 1fr);
    gap: 28px;
  }

  .hero__cover {
    max-width: 560px;
  }

  .hero__side {
    position: static;
  }
}

@media (max-width: 860px) {
  .release {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }

  .release__ver {
    flex-direction: row;
    align-items: center;
  }

  .assets__row {
    grid-template-columns: minmax(0, 1fr) auto;
  }

  .assets__meta {
    grid-column: 1 / -1;
  }
}
</style>
