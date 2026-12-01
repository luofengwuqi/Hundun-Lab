<script setup>
/**
 * 首页 · 扉页版式（M0b 原型 docs/design/prototype/01-home.html）
 *
 * 这一轮只换版式骨架，已落地的逻辑一律保留：软件列表走真接口、加载／失败／空态、
 * i18n 双语、RouterLink 路由。原型里的静态假数据不搬，主产品卡用接口第一条填充。
 * 插画的所有色值已收敛到 styles/tokens.css 的 --obj-art-* 实物令牌。
 *
 * 进场编排（motion.css 的 .reveal / .line-mask / .float）：标题两行逐行揭幕，
 * 插画、导语、行动点、货架依次跟上；瓦片常年轻轻悬浮。全部只动 transform，
 * 不碰文档流——一屏约束（六档视口 scrollHeight === innerHeight）不受影响。
 */
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { fetchSoftwareList } from '@/api/site'

const { t, te, locale } = useI18n()

const loading = ref(true)
const failed = ref(false)
const softwareList = ref([])

const primary = computed(() => softwareList.value[0] || null)
// 品牌名按设计稿固定显示英文，不随界面语言翻译；其余内容仍取真接口
const primaryName = computed(
  () => primary.value?.nameEn || primary.value?.nameZh || 'HundunDesktop',
)
const primaryPlatforms = computed(() => primary.value?.platforms || [])
const primaryLink = computed(() =>
  primary.value ? `/software/${primary.value.slug}` : '/software',
)

function platformLabel(value) {
  const key = `platform.${value}`
  return te(key) ? t(key) : value
}

async function load() {
  loading.value = true
  failed.value = false
  try {
    softwareList.value = await fetchSoftwareList()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="home container" :class="{ 'home--en': locale === 'en' }">
    <!-- 扉页：左排版型大标题，右四块工具瓦片与积木 -->
    <section class="hero">
      <div class="hero__text">
        <h1 class="hero__title">
          <span class="line-mask" style="--i: 0"
            ><span>{{ t('home.heroLine1') }}</span></span
          >
          <span class="line-mask" style="--i: 1">
            <span>{{ t('home.heroLine2') }}<span class="hero__dot pulse"></span></span>
          </span>
        </h1>
        <p class="hero__lead reveal" style="--i: 3">
          {{ t('home.heroLead1') }}
          <b>{{ t('home.heroLead2') }}</b>
        </p>
        <div class="hero__actions reveal" style="--i: 4">
          <RouterLink to="/software" class="btn btn--primary">{{
            t('home.heroPrimary')
          }}</RouterLink>
          <a href="#shelf" class="hero__link">{{ t('home.heroSecondary') }}</a>
        </div>
      </div>

      <figure class="hero__art reveal" style="--i: 2">
        <svg viewBox="0 0 662 408" role="img" :aria-label="t('home.artLabel')">
          <g transform="translate(30 4)">
            <defs>
              <filter id="tileShadow" x="-30%" y="-30%" width="180%" height="180%">
                <feDropShadow
                  dx="9"
                  dy="13"
                  stdDeviation="9"
                  flood-color="var(--ink)"
                  flood-opacity="0.3"
                />
              </filter>
            </defs>
            <g filter="url(#tileShadow)">
              <g class="float" style="--i: 0">
                <g transform="translate(16 296)">
                  <path
                    d="M0 26 L28 12 L56 26 L28 40 Z"
                    fill="var(--obj-art-yellow)"
                    stroke="var(--ink)"
                    stroke-width="1.6"
                  />
                  <path
                    d="M0 26 L28 40 L28 68 L0 54 Z"
                    fill="var(--obj-art-yellow-2)"
                    stroke="var(--ink)"
                    stroke-width="1.6"
                  />
                  <path
                    d="M56 26 L28 40 L28 68 L56 54 Z"
                    fill="var(--obj-art-yellow-3)"
                    stroke="var(--ink)"
                    stroke-width="1.6"
                  />
                </g>
                <g transform="translate(10 342)">
                  <path
                    d="M0 26 L28 12 L56 26 L28 40 Z"
                    fill="var(--obj-art-green)"
                    stroke="var(--ink)"
                    stroke-width="1.6"
                  />
                  <path
                    d="M0 26 L28 40 L28 68 L0 54 Z"
                    fill="var(--obj-art-green-2)"
                    stroke="var(--ink)"
                    stroke-width="1.6"
                  />
                  <path
                    d="M56 26 L28 40 L28 68 L56 54 Z"
                    fill="var(--teal)"
                    stroke="var(--ink)"
                    stroke-width="1.6"
                  />
                </g>
              </g>
            </g>
            <g filter="url(#tileShadow)">
              <g class="float" style="--i: 1">
                <rect
                  x="126"
                  y="34"
                  width="150"
                  height="150"
                  fill="var(--paper)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                />
                <path
                  d="M126 184 L140 196 L290 196 L276 184 Z"
                  fill="var(--obj-art-tan)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <path
                  d="M276 34 L290 46 L290 196 L276 184 Z"
                  fill="var(--obj-art-tan-2)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <g fill="none" stroke="var(--obj-art-red)" stroke-width="8">
                  <path d="M172 88 H232 V148 H172 Z" />
                </g>
                <rect x="204" y="120" width="28" height="28" fill="var(--obj-art-red)" />
                <rect x="172" y="88" width="24" height="24" fill="var(--obj-art-red)" opacity="0" />
              </g>
            </g>
            <g filter="url(#tileShadow)">
              <g class="float" style="--i: 2">
                <rect
                  x="330"
                  y="16"
                  width="164"
                  height="164"
                  fill="var(--obj-art-red)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                />
                <path
                  d="M330 180 L344 194 L494 194 L494 180 Z"
                  fill="var(--obj-art-red-deep)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <path
                  d="M494 16 L508 30 L508 194 L494 180 Z"
                  fill="var(--obj-art-red-mid)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <circle
                  cx="412"
                  cy="98"
                  r="42"
                  fill="none"
                  stroke="var(--paper)"
                  stroke-width="7"
                />
                <path
                  d="M390 100 a22 22 0 0 1 44 0"
                  fill="none"
                  stroke="var(--paper)"
                  stroke-width="7"
                  stroke-linecap="round"
                />
                <circle cx="412" cy="100" r="8" fill="var(--paper)" />
              </g>
            </g>
            <g filter="url(#tileShadow)">
              <g class="float" style="--i: 3">
                <rect
                  x="112"
                  y="222"
                  width="150"
                  height="150"
                  fill="var(--paper)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                />
                <path
                  d="M112 372 L126 384 L276 384 L262 372 Z"
                  fill="var(--obj-art-tan)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <path
                  d="M262 222 L276 234 L276 384 L262 372 Z"
                  fill="var(--obj-art-tan-2)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <rect x="154" y="264" width="66" height="66" fill="var(--obj-art-red)" />
                <g stroke="var(--paper)" stroke-width="9" stroke-linecap="square">
                  <path d="M170 280 L204 314" />
                  <path d="M204 280 L170 314" />
                </g>
              </g>
            </g>
            <g filter="url(#tileShadow)">
              <g class="float" style="--i: 4">
                <rect
                  x="326"
                  y="204"
                  width="168"
                  height="168"
                  fill="var(--obj-art-red)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                />
                <path
                  d="M326 372 L340 386 L494 386 L494 372 Z"
                  fill="var(--obj-art-red-deep)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <path
                  d="M494 204 L508 218 L508 386 L494 372 Z"
                  fill="var(--obj-art-red-mid)"
                  stroke="var(--ink)"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <g fill="none" stroke="var(--paper)" stroke-width="6">
                  <rect x="364" y="242" width="92" height="92" />
                  <path d="M364 273h92M364 304h92M395 242v92M426 242v92" />
                  <path d="M364 334 L456 242" stroke-width="7" />
                </g>
              </g>
            </g>
            <g filter="url(#tileShadow)">
              <g transform="translate(556 252)">
                <path
                  d="M0 22 L24 10 L48 22 L24 34 Z"
                  fill="var(--obj-art-paper)"
                  stroke="var(--ink)"
                  stroke-width="1.5"
                />
                <path
                  d="M0 22 L24 34 L24 56 L0 44 Z"
                  fill="var(--obj-art-paper-2)"
                  stroke="var(--ink)"
                  stroke-width="1.5"
                />
                <path
                  d="M48 22 L24 34 L24 56 L48 44 Z"
                  fill="var(--obj-art-paper-3)"
                  stroke="var(--ink)"
                  stroke-width="1.5"
                />
              </g>
              <g transform="translate(550 292)">
                <path
                  d="M0 22 L24 10 L48 22 L24 34 Z"
                  fill="var(--obj-art-paper)"
                  stroke="var(--ink)"
                  stroke-width="1.5"
                />
                <path
                  d="M0 22 L24 34 L24 56 L0 44 Z"
                  fill="var(--obj-art-paper-2)"
                  stroke="var(--ink)"
                  stroke-width="1.5"
                />
                <path
                  d="M48 22 L24 34 L24 56 L48 44 Z"
                  fill="var(--obj-art-paper-3)"
                  stroke="var(--ink)"
                  stroke-width="1.5"
                />
              </g>
              <g transform="translate(546 332)">
                <path
                  d="M0 22 L24 10 L48 22 L24 34 Z"
                  fill="var(--obj-art-yellow)"
                  stroke="var(--ink)"
                  stroke-width="1.5"
                />
                <path
                  d="M0 22 L24 34 L24 56 L0 44 Z"
                  fill="var(--obj-art-yellow-2)"
                  stroke="var(--ink)"
                  stroke-width="1.5"
                />
                <path
                  d="M48 22 L24 34 L24 56 L48 44 Z"
                  fill="var(--obj-art-yellow-3)"
                  stroke="var(--ink)"
                  stroke-width="1.5"
                />
              </g>
            </g>
          </g>
        </svg>
        <figcaption class="v3-mono">{{ t('home.artCaption') }}</figcaption>
      </figure>
    </section>

    <hr class="hero-rule" />

    <!-- 软件与实验：一张主产品卡 + 两张实验状态卡 -->
    <section class="shelf" id="shelf">
      <div class="shelf__head reveal" style="--i: 5">
        <h2>{{ t('home.shelfTitle') }}</h2>
        <span class="v3-mono">{{ t('home.shelfIndex') }}</span>
      </div>

      <div class="shelf__grid">
        <article class="product reveal" style="--i: 6">
          <div class="product__tape"></div>
          <span class="v3-mono product__label">{{ t('home.productLabel') }}</span>
          <h3>{{ primaryName }}</h3>
          <p>{{ t('home.productDesc') }}</p>
          <div class="product__tags">
            <span v-for="p in primaryPlatforms" :key="p">{{ platformLabel(p) }}</span>
          </div>

          <p v-if="loading" class="product__status mono">{{ t('common.loading') }}</p>
          <div v-else-if="failed" class="product__status">
            <span class="muted">{{ t('common.error') }}</span>
            <button type="button" class="btn btn--sm" @click="load">{{ t('common.retry') }}</button>
          </div>
          <p v-else-if="!primary" class="product__status muted">{{ t('home.noSoftware') }}</p>
          <RouterLink v-else :to="primaryLink" class="btn btn--primary">{{
            t('home.productCta')
          }}</RouterLink>

          <div class="product__art" aria-hidden="true">
            <svg viewBox="0 0 360 440">
              <rect x="26" y="24" width="308" height="392" rx="26" fill="var(--obj-art-wood)" />
              <rect
                x="26"
                y="24"
                width="308"
                height="392"
                rx="26"
                fill="none"
                stroke="var(--obj-art-ink)"
                stroke-width="5"
              />
              <path d="M26 96 h308" stroke="var(--obj-art-wood-line)" stroke-width="3" />
              <rect x="44" y="48" width="272" height="40" rx="6" fill="var(--obj-art-red)" />
              <rect x="44" y="104" width="272" height="196" rx="8" fill="var(--obj-art-shell)" />
              <rect x="60" y="120" width="240" height="164" rx="4" fill="var(--obj-art-screen)" />
              <defs>
                <pattern id="p3-olive" width="20" height="20" patternUnits="userSpaceOnUse">
                  <rect width="20" height="20" fill="var(--obj-art-screen-a)" />
                  <rect width="10" height="10" fill="var(--obj-art-screen-b)" />
                  <rect x="10" y="10" width="10" height="10" fill="var(--obj-art-screen-b)" />
                </pattern>
                <pattern id="p3-red" width="20" height="20" patternUnits="userSpaceOnUse">
                  <rect width="20" height="20" fill="var(--obj-art-red)" />
                  <rect width="10" height="10" fill="var(--obj-art-red-light)" />
                  <rect x="10" y="10" width="10" height="10" fill="var(--obj-art-red-light)" />
                </pattern>
              </defs>
              <rect
                x="76"
                y="136"
                width="100"
                height="132"
                fill="url(#p3-olive)"
                stroke="var(--obj-art-ink)"
                stroke-width="3"
              />
              <rect
                x="188"
                y="136"
                width="100"
                height="132"
                fill="url(#p3-red)"
                stroke="var(--obj-art-ink)"
                stroke-width="3"
              />
              <g fill="var(--obj-art-shell)">
                <rect x="66" y="318" width="34" height="88" rx="7" />
                <rect x="40" y="344" width="86" height="34" rx="7" />
              </g>
              <circle
                cx="236"
                cy="338"
                r="23"
                fill="var(--obj-art-red)"
                stroke="var(--obj-art-ink)"
                stroke-width="4"
              />
              <circle
                cx="288"
                cy="372"
                r="23"
                fill="var(--obj-art-amber)"
                stroke="var(--obj-art-ink)"
                stroke-width="4"
              />
              <g fill="var(--obj-art-detail)">
                <rect x="206" y="398" width="38" height="7" rx="3.5" />
                <rect x="256" y="398" width="38" height="7" rx="3.5" />
              </g>
            </svg>
          </div>
        </article>

        <div class="stack">
          <article class="mini mini--green reveal" style="--i: 7">
            <div class="mini__bar"></div>
            <span class="mini__icon" aria-hidden="true">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
              >
                <rect x="3.6" y="3.6" width="16.8" height="16.8" />
                <path d="M3.6 12h16.8M12 3.6v16.8" />
              </svg>
            </span>
            <span class="mini__state">{{ t('home.miniGreenState') }}</span>
            <h4>{{ t('home.miniGreenTitle') }}</h4>
            <p>{{ t('home.miniGreenDesc') }}</p>
          </article>

          <article class="mini mini--amber reveal" style="--i: 8">
            <div class="mini__bar"></div>
            <span class="mini__icon" aria-hidden="true">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
              >
                <rect x="3.6" y="3.6" width="16.8" height="16.8" />
                <path d="M5.4 5.4 L18.6 18.6M18.6 5.4 L5.4 18.6" />
              </svg>
            </span>
            <span class="mini__state">{{ t('home.miniAmberState') }}</span>
            <h4>{{ t('home.miniAmberTitle') }}</h4>
            <p>{{ t('home.miniAmberDesc') }}</p>
          </article>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
/* 一屏应用外壳：首页吃掉头部与页脚之间的全部高度，多出来的给 hero。
   下面这批尺寸令牌是「一屏」的关键：上限保持 1024 视口下的设计值（84px 标题 /
   372px 插画 / 320px 主卡…），往下按 vh 等比收，矮屏（900、768）才不会把
   页脚顶出视口。改版式时优先动令牌，别在具体选择器里写死像素。 */
.home {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  min-height: 0;

  /* 基准：每个令牌都是过两点的一次函数 —— 1024 高视口下等于设计值，768 高时收到压缩值，
     两者之间线性过渡。所以 1024 及以上版式与设计稿逐像素一致，矮屏才向内收。 */
  --home-title: clamp(58px, calc(10.16vh - 20px), 84px);
  --home-title-en: clamp(50px, calc(8.59vh - 16px), 72px);
  --home-art: clamp(190px, calc(61.33vh - 256px), 372px);
  --home-lead-size: clamp(16px, calc(1.17vh + 7px), 19px);
  --home-gap-lg: clamp(12px, calc(4.69vh - 24px), 24px);
  --home-gap-md: clamp(12px, calc(3.9vh - 18px), 22px);
  --home-gap-sm: clamp(10px, calc(2.34vh - 8px), 16px);
  --home-hero-pad: clamp(12px, calc(4.69vh - 24px), 24px);
  --home-heading: clamp(26px, calc(5.47vh - 12px), 44px);
  --home-card-min: clamp(200px, calc(46.88vh - 160px), 320px);
  --home-caption: clamp(12px, 1.56vh, 16px);
}

/* 首页节奏比默认快一档：一屏内容在 1 秒内全部到位 */
.home .reveal {
  animation-duration: var(--dur-3);
}

.home .line-mask > * {
  animation-duration: var(--dur-4);
}

.hero {
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
  align-items: center;
  gap: 16px;
  padding: var(--home-hero-pad) 0 clamp(6px, 1.17vh, 12px);
  min-height: 0;
}

.hero__title {
  margin: 0;
  font-size: var(--home-title);
  line-height: 1.04;
  font-weight: 900;
  letter-spacing: -0.035em;
  color: var(--ink);
}

/* 英文标题直接用品牌字体（Bricolage）：拉丁字形比系统黑体更有辨识度 */
.home--en .hero__title {
  font-family: var(--font-brand);
  font-weight: 700;
  letter-spacing: -0.045em;
}

/* 英文比中文长：降一档字号，并把文字列放宽一点，保持扉页的两行节奏 */
.home--en .hero {
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.9fr);
}

.home--en .hero__title {
  font-size: var(--home-title-en);
}

/* 标题句点：主色圆角小方块，呼吸闪烁 */
.hero__dot {
  display: inline-block;
  width: 14px;
  height: 14px;
  margin-left: 12px;
  vertical-align: 3px;
  border-radius: 4px;
  background: var(--red);
}

.hero__lead {
  margin: var(--home-gap-lg) 0 0;
  font-size: var(--home-lead-size);
  line-height: 1.8;
  letter-spacing: 0.005em;
  color: var(--ink-soft);
}

.hero__lead b {
  display: block;
  font-weight: 400;
}

.hero__actions {
  display: flex;
  align-items: center;
  gap: 28px;
  margin-top: var(--home-gap-lg);
}

/* 次行动点：下划线从左划出，比常驻下划线安静 */
.hero__link {
  position: relative;
  font-size: 16px;
  font-weight: 600;
  color: var(--ink);
}

.hero__link::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -5px;
  height: 2px;
  border-radius: 2px;
  background: var(--accent-text);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform var(--dur-2) var(--ease-out);
}

.hero__link:hover::after {
  transform: scaleX(1);
}

/* 行动点：胶囊按钮，细描边 + 分层柔影，悬停轻抬 */
.hero__actions .btn,
.product .btn {
  height: clamp(44px, 5.08vh, 52px);
  padding: 0 28px;
  border: 1px solid var(--btn-primary-border);
  border-radius: 999px;
  font-family: var(--font-ui);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.01em;
  text-transform: none;
  color: var(--btn-primary-ink);
  background: var(--btn-primary-bg);
  box-shadow: var(--shadow-2);
}

.hero__actions .btn:hover,
.product .btn:hover {
  transform: translate3d(0, -2px, 0);
  background: var(--btn-primary-bg-hover);
  box-shadow: var(--shadow-3);
}

.hero__actions .btn:active,
.product .btn:active {
  transform: none;
  box-shadow: var(--shadow-1);
}

.hero__art {
  margin: 0;
  padding-top: 6px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-height: 0;
}

.hero__art svg {
  display: block;
  width: auto;
  height: var(--home-art);
  max-width: 100%;
}

.hero__art figcaption {
  align-self: stretch;
  margin-top: clamp(4px, 0.78vh, 8px);
  text-align: center;
  font-family: var(--font-code);
  font-size: var(--home-caption);
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--ink-faint);
}

.v3-mono {
  font-family: var(--font-code);
  font-size: 12px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

/* 通栏分隔线：从版心里溢到窗口两边 */
.hero-rule {
  border: 0;
  border-top: 1px solid var(--ink-a22);
  margin: 0;
  margin-inline: calc(50% - 50vw);
}

/* ---------- 软件与实验 ---------- */

.shelf__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  padding-top: clamp(10px, 2.54vh, 26px);
}

.shelf__head h2 {
  margin: 0;
  font-size: var(--home-heading);
  line-height: 1.1;
  font-weight: 900;
  letter-spacing: -0.025em;
  color: var(--ink);
}

.shelf__head .v3-mono {
  color: var(--accent-text);
  font-size: 13px;
  letter-spacing: 0.16em;
  padding-bottom: 8px;
}

.shelf__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.4fr) minmax(0, 0.4fr);
  gap: clamp(24px, 4.3vh, 44px);
  margin-top: var(--home-gap-md);
  margin-bottom: 4px;
  align-items: stretch;
}

/* 纸卡 hover：抬起 3px、影子拉开，掌机插画跟着摆正 */
.product,
.mini {
  transition:
    transform var(--dur-2) var(--ease-spring),
    box-shadow var(--dur-2) var(--ease-out);
}

.product {
  position: relative;
  overflow: hidden;
  background: var(--card);
  border: 1px solid var(--ink-a22);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-2);
  min-height: var(--home-card-min);
  padding: clamp(14px, 2.93vh, 30px) clamp(18px, 3.32vh, 34px) clamp(12px, 2.73vh, 28px);
}

.product:hover {
  transform: translate3d(0, -4px, 0);
  box-shadow: var(--shadow-3);
}

.product:hover .product__art {
  transform: rotate(0deg) translate3d(0, -6px, 0);
}

.mini:hover {
  transform: translate3d(0, -4px, 0);
  box-shadow: var(--shadow-3);
}

/* 顶部主色短线：原本是一段胶带，现在是卡片左上角的一道索引线 */
.product__tape {
  position: absolute;
  top: 0;
  left: clamp(18px, 3.32vh, 34px);
  width: 64px;
  height: 3px;
  border-radius: 0 0 3px 3px;
  background: var(--red);
}

.product__label {
  display: block;
  margin-top: 6px;
  font-family: var(--font-code);
  font-size: 12px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--accent-text);
}

.product h3 {
  margin: 8px 0 0;
  font-family: var(--font-brand);
  font-size: var(--home-heading);
  line-height: 1.08;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--ink);
}

.product p {
  margin: clamp(8px, 1.17vh, 12px) 0 0;
  font-size: clamp(14px, 1.56vh, 16px);
  line-height: 1.7;
  color: var(--ink-soft);
  max-width: 16em;
}

.product__tags {
  display: flex;
  gap: 8px;
  margin-top: var(--home-gap-sm);
  flex-wrap: wrap;
}

.product__tags span {
  padding: 3px 10px;
  border: 1px solid var(--ink-a22);
  border-radius: 999px;
  font-family: var(--font-code);
  font-size: 12px;
  letter-spacing: 0.02em;
  color: var(--ink-soft);
  background: var(--paper-2);
}

.product .btn {
  margin-top: clamp(12px, 1.76vh, 18px);
  padding: 13px 24px;
  font-size: 15px;
}

.product__status {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: clamp(12px, 1.76vh, 18px);
  min-height: 52px;
  font-size: 14px;
}

.product__status .btn {
  margin-top: 0;
  height: 38px;
  font-size: 14px;
}

.product__art {
  position: absolute;
  right: -22px;
  bottom: -10px;
  width: clamp(150px, 19.5vh, 200px);
  transform: rotate(-2deg);
  pointer-events: none;
  filter: drop-shadow(10px 14px 18px var(--ink-a28));
  transition: transform var(--dur-3) var(--ease-spring);
}

.product__art svg {
  display: block;
  width: 100%;
  height: auto;
}

.stack {
  display: contents;
}

.mini {
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  background: var(--card);
  border: 1px solid var(--ink-a22);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-2);
  padding: clamp(12px, 2.34vh, 24px) clamp(12px, 2.34vh, 24px) clamp(10px, 2.15vh, 22px);
}

/* 顶部状态线：细、贴边、通栏 */
.mini__bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 4px;
}

.mini--green .mini__bar {
  background: linear-gradient(90deg, var(--teal), var(--teal-line));
}

.mini--amber .mini__bar {
  background: linear-gradient(
    90deg,
    var(--amber),
    color-mix(in srgb, var(--amber) 55%, var(--ink))
  );
}

.mini__icon {
  width: clamp(44px, 5.08vh, 52px);
  height: clamp(44px, 5.08vh, 52px);
  display: grid;
  place-items: center;
  border-radius: 14px;
  margin-top: 4px;
}

.mini--green .mini__icon {
  background: var(--mini-green-bg);
  color: var(--mini-green-ink);
  box-shadow: inset 0 0 0 1px var(--mini-green-line);
}

.mini--amber .mini__icon {
  background: var(--mini-amber-bg);
  color: var(--mini-amber-ink);
  box-shadow: inset 0 0 0 1px var(--mini-amber-line);
}

.mini__state {
  display: block;
  margin-top: clamp(12px, 2.54vh, 26px);
  font-family: var(--font-code);
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--accent-text);
}

.mini h4 {
  margin: 10px 0 0;
  font-size: clamp(17px, 2.05vh, 21px);
  font-weight: 800;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.mini p {
  margin: clamp(8px, 1.17vh, 12px) 0 0;
  font-size: clamp(13px, 1.37vh, 14px);
  line-height: 1.7;
  color: var(--ink-soft);
}

/* 插画是画出来的实物：深色下不漂绿，只整体压一档亮度（同原型 D087 处理） */
[data-theme='dark'] .hero__art svg,
[data-theme='dark'] .product__art svg {
  filter: brightness(0.82);
}

@media (max-width: 1120px) {
  .hero,
  .home--en .hero {
    grid-template-columns: minmax(0, 1fr);
  }

  .hero {
    padding-bottom: 30px;
  }

  .hero__title {
    font-size: clamp(44px, 11vw, 62px);
  }

  .home--en .hero__title {
    font-size: clamp(38px, 10vw, 54px);
  }

  .shelf__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .product__art {
    position: static;
    width: 180px;
    margin: 22px auto 0;
  }

  .stack {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 20px;
  }
}

@media (max-width: 600px) {
  .hero__actions {
    flex-wrap: wrap;
    gap: 18px;
  }

  .hero__actions .btn {
    width: 100%;
  }

  .hero__art {
    align-self: center;
    align-items: center;
  }
}
</style>
