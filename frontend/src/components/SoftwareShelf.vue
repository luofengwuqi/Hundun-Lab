<script setup>
/**
 * 软件货架（/software 的主舞台）
 * ------------------------------------------------------------------
 * 交互模型移植自 React Bits 的 Infinite Menu，按本站的物料重做：
 *   · 一面微微后仰的卡带墙，可以拖动；松手后离视口中心最近的一张
 *     被吸附到正前方（提亮、抬升），其余压暗、退后
 *   · 点一下旁边的卡带 = 滑过去；点正前方那张 = 展开，
 *     右侧浮出资料面板（逐行揭幕），再点一次收起
 *   · 3 款以上是「无限环」：横竖都能循环，拖不到尽头
 *   · 3 款以下不循环，只在一行里左右滑，拖到头就停
 *
 * 与原版的差别（都是为了让它像本站的东西，而不是贴上来的组件）：
 *   · 不用 GSAP：吸附是一段 760ms 的 easeOutExpo，rAF 手写，零依赖
 *   · 卡面就是物料层的 HdCart，不在页面里另画一套卡片
 *   · 全键盘可用（方向键 / 回车 / Esc），aria-live 播报当前卡带
 *   · 窄屏（≤ 860px）退回普通卡片网格，不在手机上做 3D 拖拽
 *   · 系统「减少动效」时所有位移改成瞬移
 *
 * 不在这里写任何色值（D080）：压暗、发光、渐隐全部引用令牌。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { localized } from '@/i18n'
import { useMediaQuery } from '@/composables/useMediaQuery'
import HdCart from '@/components/hundun/HdCart.vue'
import SoftwareCard from '@/components/SoftwareCard.vue'

const props = defineProps({
  /** GET /software 的列表项（SoftwareSummaryVO） */
  items: { type: Array, required: true },
})

const { t } = useI18n()

const compact = useMediaQuery('(max-width: 860px)')
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

/* ---------- 几何常量：与 <style> 里的 .tile 尺寸严格一致 ---------- */
const TILE_W = 260
const TILE_H = 272
const PITCH_X = 336 // 卡带宽 + 横向间距
const PITCH_Y = 332 // 卡带高 + 纵向间距
const LABEL_GAP = 68 // 名称标签悬在卡带上方多高
const LIFT_LABEL = 110 // 标签与正前方那张卡带抬到同一层，否则会被它盖住
const DRAG_THRESHOLD = 4 // 超过这个位移才算拖动，否则当作点击

/* ---------- 状态 ---------- */
const stageEl = ref(null)
const size = reactive({ w: 0, h: 0 })
// 视口中心落在哪一格（小数）。拖动时连续变化，松手后吸附到整数
const pos = reactive({ x: 0, y: 0 })
const dragging = ref(false)
const hasMoved = ref(false)
const expanded = ref(false)
const ready = ref(false)

let raf = 0
let resizeObserver = null
const press = { id: null, px: 0, py: 0, x: 0, y: 0 }

/* ---------- 数据适配 ---------- */
const cards = computed(() =>
  props.items.map((software) => ({
    slug: software.slug,
    name: localized(software.nameZh, software.nameEn),
    tagline: localized(software.taglineZh, software.taglineEn),
    version: software.latestVersion || '',
    accent: software.themeColor || '',
    platforms: (software.platforms || []).map((p) => t(`platform.${p}`)),
    downloads: software.totalDownloads || 0,
    to: `/software/${software.slug}`,
  })),
)

const count = computed(() => cards.value.length)
// 3 款以上才循环：两款以下硬做成「无限」只会是同一张卡带铺满屏
const infinite = computed(() => count.value >= 3)

// 平铺的列数。列 × 行必须是款数的整数倍，否则同一屏里会出现两张同款
const cols = computed(() => {
  const n = count.value
  if (!infinite.value) return Math.max(n, 1)
  if (n <= 5) return n
  let c = Math.ceil(Math.sqrt(n))
  while (n % c !== 0) c += 1
  return c
})
const rows = computed(() =>
  infinite.value ? Math.max(1, Math.round(count.value / cols.value)) : 1,
)

function itemAt(col, row) {
  if (!infinite.value) return col >= 0 && col < count.value ? col : -1
  const c = ((col % cols.value) + cols.value) % cols.value
  const r = ((row % rows.value) + rows.value) % rows.value
  return r * cols.value + c
}

function pad(n) {
  return String(n).padStart(2, '0')
}

/* ---------- 当前格 ---------- */
const activeCol = computed(() => Math.round(pos.x))
const activeRow = computed(() => Math.round(pos.y))
const activeIdx = computed(() => Math.max(0, itemAt(activeCol.value, activeRow.value)))
const activeCard = computed(() => cards.value[activeIdx.value] || null)

/* ---------- 可见格 ----------
   只渲染「以视口中心为圆心、刚好盖住舞台」的那一圈格子；
   无限环靠取模让每格都映射到一张真实卡带，所以拖多远都不用重排。 */
const tiles = computed(() => {
  const n = count.value
  if (!n) return []
  const list = []
  const push = (col, row) => list.push({ key: `${col}:${row}`, col, row, idx: itemAt(col, row) })
  if (infinite.value) {
    const kx = Math.ceil(size.w / 2 / PITCH_X) + 1
    const ky = Math.ceil(size.h / 2 / PITCH_Y) + 1
    const cx = Math.floor(pos.x)
    const cy = Math.floor(pos.y)
    for (let row = cy - ky; row <= cy + ky + 1; row += 1) {
      for (let col = cx - kx; col <= cx + kx + 1; col += 1) push(col, row)
    }
  } else {
    for (let col = 0; col < n; col += 1) push(col, 0)
  }
  return list
})

function tileStyle(tile) {
  const px = (tile.col - pos.x) * PITCH_X
  const py = (tile.row - pos.y) * PITCH_Y
  return { transform: `translate3d(${px}px, ${py}px, 0)` }
}

// 名称标签钉在当前卡带正上方，跟着一起走
const labelStyle = computed(() => {
  const px = (activeCol.value - pos.x) * PITCH_X
  const py = (activeRow.value - pos.y) * PITCH_Y - TILE_H / 2 - LABEL_GAP
  return {
    transform: `translate3d(${px}px, ${py}px, ${LIFT_LABEL}px) translate(-50%, -50%)`,
  }
})

/* ---------- 运动 ---------- */
function clampAxis(value, axis) {
  if (infinite.value) return value
  return axis === 'x' ? Math.min(Math.max(value, 0), Math.max(count.value - 1, 0)) : 0
}

function snapTarget(col, row) {
  return { x: clampAxis(Math.round(col), 'x'), y: clampAxis(Math.round(row), 'y') }
}

function animateTo({ x, y }) {
  cancelAnimationFrame(raf)
  const sx = pos.x
  const sy = pos.y
  const dx = x - sx
  const dy = y - sy
  if (reducedMotion.value || (!dx && !dy)) {
    pos.x = x
    pos.y = y
    return
  }
  const DURATION = 760
  const start = performance.now()
  const step = (now) => {
    const p = Math.min(1, (now - start) / DURATION)
    // easeOutExpo：前 100ms 走掉大半，尾巴慢慢停住，像被磁铁吸过去
    const e = p === 1 ? 1 : 1 - 2 ** (-9 * p)
    pos.x = sx + dx * e
    pos.y = sy + dy * e
    if (p < 1) raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
}

function goTo(col, row) {
  const target = snapTarget(col, row)
  if (target.x === activeCol.value && target.y === activeRow.value) return
  expanded.value = false
  animateTo(target)
}

function stepBy(dx, dy) {
  if (!count.value) return
  goTo(activeCol.value + dx, activeRow.value + dy)
}

/* ---------- 拖动 ---------- */
function onPointerDown(event) {
  if (expanded.value || !count.value) return
  if (event.button !== undefined && event.button !== 0) return
  cancelAnimationFrame(raf)
  press.id = event.pointerId
  press.px = event.clientX
  press.py = event.clientY
  press.x = pos.x
  press.y = pos.y
  dragging.value = true
  hasMoved.value = false
  try {
    stageEl.value?.setPointerCapture(event.pointerId)
  } catch {
    // 某些浏览器在合成事件上不允许捕获，忽略即可，move 事件照样能收到
  }
}

function onPointerMove(event) {
  if (!dragging.value || event.pointerId !== press.id) return
  const dx = event.clientX - press.px
  const dy = event.clientY - press.py
  if (!hasMoved.value && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
  hasMoved.value = true
  pos.x = clampAxis(press.x - dx / PITCH_X, 'x')
  pos.y = clampAxis(press.y - dy / PITCH_Y, 'y')
}

function onPointerUp(event) {
  if (!dragging.value || event.pointerId !== press.id) return
  dragging.value = false
  try {
    stageEl.value?.releasePointerCapture(event.pointerId)
  } catch {
    // 没捕获成功过的指针会在 release 时抛错，忽略
  }
  if (hasMoved.value) {
    const target = snapTarget(pos.x, pos.y)
    animateTo(target)
  } else {
    tap(event.clientX, event.clientY)
  }
}

function onPointerCancel(event) {
  if (!dragging.value || event.pointerId !== press.id) return
  dragging.value = false
  const target = snapTarget(pos.x, pos.y)
  animateTo(target)
}

/* 舞台在 pointerdown 时捕获了指针，之后的 click 会被改派到舞台自己身上，
   卡带永远收不到 click。所以「点了一下」不能靠 click 事件，而是在 pointerup
   时用坐标反查落点：落在卡带上就当作点了它，落在空白处就收起面板。 */
function tap(x, y) {
  const hit = document.elementFromPoint(x, y)
  if (!hit) return
  if (hit.closest('.panel')) return
  const tileEl = hit.closest('.tile')
  if (tileEl) {
    const tile = tiles.value.find((item) => item.key === tileEl.dataset.key)
    if (tile) onTileClick(tile)
    return
  }
  if (expanded.value) expanded.value = false
}

function onTileClick(tile) {
  if (tile.col === activeCol.value && tile.row === activeRow.value) {
    expanded.value = !expanded.value
    return
  }
  goTo(tile.col, tile.row)
}

/* ---------- 键盘 ---------- */
const KEYS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

function onKeydown(event) {
  const delta = KEYS[event.key]
  if (delta) {
    event.preventDefault()
    stepBy(delta[0], delta[1])
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    if (count.value) expanded.value = !expanded.value
  }
}

/* Esc 不挂在舞台上：鼠标点开面板后焦点未必落在舞台，
   「展开期间」在 document 上听，焦点在哪都能收起。 */
function onGlobalKeydown(event) {
  if (event.key === 'Escape') expanded.value = false
}

watch(expanded, (open) => {
  if (open) document.addEventListener('keydown', onGlobalKeydown)
  else document.removeEventListener('keydown', onGlobalKeydown)
})

/* ---------- 生命周期 ---------- */
function measure() {
  const el = stageEl.value
  if (!el) return
  size.w = el.clientWidth
  size.h = el.clientHeight
}

onMounted(async () => {
  measure()
  resizeObserver = new ResizeObserver(measure)
  resizeObserver.observe(stageEl.value)
  // 先量尺寸再亮出来，否则第一帧会按 0×0 的窗口渲染，卡带闪一下才铺满
  await nextTick()
  ready.value = true
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  resizeObserver?.disconnect()
  document.removeEventListener('keydown', onGlobalKeydown)
})

// 数据换了（重试、重新拉取）：回到第一张并收起面板
watch(count, () => {
  cancelAnimationFrame(raf)
  expanded.value = false
  pos.x = clampAxis(pos.x, 'x')
  pos.y = clampAxis(pos.y, 'y')
})
</script>

<template>
  <!-- 窄屏：不做 3D 拖拽，退回带真实链接的卡片网格 -->
  <div v-if="compact" class="container shelf__grid">
    <SoftwareCard v-for="item in items" :key="item.slug" :software="item" />
  </div>

  <section
    v-else
    class="shelf"
    :class="{ 'is-open': expanded }"
    :aria-label="t('home.softwareTitle')"
  >
    <div
      ref="stageEl"
      class="shelf__stage"
      :class="{ 'is-dragging': dragging, 'is-ready': ready }"
      role="group"
      tabindex="0"
      :aria-label="t('home.softwareTitle')"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @keydown="onKeydown"
    >
      <div class="shelf__plane" aria-hidden="true">
        <div
          v-for="tile in tiles"
          :key="tile.key"
          class="tile"
          :class="{
            'is-active': tile.col === activeCol && tile.row === activeRow,
            'is-open': expanded && tile.col === activeCol && tile.row === activeRow,
          }"
          :style="tileStyle(tile)"
          :data-key="tile.key"
        >
          <div class="tile__card">
            <HdCart
              :name="cards[tile.idx].name"
              :version="cards[tile.idx].version"
              :tagline="cards[tile.idx].tagline"
              :platforms="cards[tile.idx].platforms"
              :downloads="cards[tile.idx].downloads"
              :downloads-label="t('home.downloads')"
              :accent="cards[tile.idx].accent"
            />
          </div>
        </div>

        <p v-if="activeCard && !expanded" class="shelf__label" :style="labelStyle">
          <span class="shelf__label-index mono">{{ pad(activeIdx + 1) }} / {{ pad(count) }}</span>
          <span class="shelf__label-name">{{ activeCard.name }}</span>
        </p>
      </div>

      <Transition name="panel">
        <aside v-if="expanded && activeCard" class="panel" :aria-label="activeCard.name">
          <button
            type="button"
            class="panel__close"
            :aria-label="t('software.shelfClose')"
            @click="expanded = false"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linecap="square"
            >
              <path d="M5 5 L19 19 M19 5 L5 19" />
            </svg>
          </button>
          <span class="panel__index mono reveal" style="--i: 0">
            {{ pad(activeIdx + 1) }} / {{ pad(count) }}
          </span>
          <h3 class="panel__name reveal" style="--i: 1">{{ activeCard.name }}</h3>
          <p class="panel__tagline reveal" style="--i: 2">{{ activeCard.tagline }}</p>
          <dl class="panel__facts reveal" style="--i: 3">
            <div v-if="activeCard.version">
              <dt>{{ t('software.latestVersion') }}</dt>
              <dd>{{ activeCard.version }}</dd>
            </div>
            <div v-if="activeCard.platforms.length">
              <dt>{{ t('software.platforms') }}</dt>
              <dd>{{ activeCard.platforms.join(' / ') }}</dd>
            </div>
            <div>
              <dt>{{ t('home.downloads') }}</dt>
              <dd>{{ activeCard.downloads.toLocaleString() }}</dd>
            </div>
          </dl>
          <RouterLink :to="activeCard.to" class="btn btn--primary panel__cta reveal" style="--i: 4">
            {{ t('home.viewDetail') }}
          </RouterLink>
        </aside>
      </Transition>
    </div>

    <div class="container shelf__bar">
      <div v-if="count > 1" class="shelf__ctrl">
        <button
          type="button"
          class="shelf__arrow"
          :aria-label="t('software.shelfPrev')"
          @click="stepBy(-1, 0)"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="square"
          >
            <path d="M15 4 L7 12 L15 20" />
          </svg>
        </button>
        <button
          type="button"
          class="shelf__arrow"
          :aria-label="t('software.shelfNext')"
          @click="stepBy(1, 0)"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="square"
          >
            <path d="M9 4 L17 12 L9 20" />
          </svg>
        </button>
      </div>
      <p class="shelf__hint mono">{{ t('software.shelfHint') }}</p>
      <p class="shelf__count mono" aria-live="polite">
        <template v-if="count"
          >{{ activeCard.name }} · {{ pad(activeIdx + 1) }} / {{ pad(count) }}</template
        >
      </p>
    </div>
  </section>
</template>

<style scoped>
/* ---------- 舞台 ---------- */
.shelf {
  --shelf-h: clamp(480px, 60vh, 640px);
  --shelf-tilt: 7deg;
  position: relative;
  opacity: 0;
  transition: opacity var(--dur-3) var(--ease-out);
}

.shelf:has(.is-ready) {
  opacity: 1;
}

.shelf__stage {
  position: relative;
  height: var(--shelf-h);
  overflow: hidden;
  perspective: 1400px;
  perspective-origin: 50% 38%;
  cursor: grab;
  /* 手机上纵向手势留给页面滚动；这里已经只在 >860px 渲染，留着是给触屏笔记本的 */
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
}

.shelf__stage.is-dragging {
  cursor: grabbing;
}

/* 聚光：视口中心一小团主色晕，其余留空 */
.shelf__stage::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(ellipse 46% 44% at 50% 46%, var(--accent-soft) 0%, transparent 72%);
}

/* 上下渐隐：卡带靠近舞台边缘时溶进纸底，而不是被硬裁一刀 */
.shelf__stage::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 5;
  background:
    linear-gradient(var(--paper), transparent 14%), linear-gradient(transparent 86%, var(--paper));
}

.shelf__plane {
  position: absolute;
  inset: 0;
  transform: rotateX(var(--shelf-tilt));
  transform-style: preserve-3d;
}

/* ---------- 卡带格 ----------
   .tile 只负责平面位置（JS 每帧写 transform），
   .tile__card 负责抬升 / 缩放 / 压暗（CSS 过渡）。两层分开，
   拖动才不会被过渡拖出延迟。 */
.tile {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 260px;
  height: 272px;
  margin: -136px 0 0 -130px;
  transform-style: preserve-3d;
  will-change: transform;
}

.tile__card {
  height: 100%;
  transform-style: preserve-3d;
  transition:
    transform var(--dur-3) var(--ease-spring),
    filter var(--dur-2) var(--ease-out),
    opacity var(--dur-2) var(--ease-out);
  filter: brightness(0.58) saturate(0.8);
  opacity: 0.78;
}

.tile__card :deep(.hd-cart) {
  height: 100%;
}

.tile:hover .tile__card {
  transform: translateZ(36px);
  filter: brightness(0.78) saturate(0.9);
  opacity: 0.9;
}

/* 正前方那张：抬起来、提亮、微放大 */
.tile.is-active .tile__card {
  transform: translateZ(110px) scale(1.05);
  filter: none;
  opacity: 1;
}

/* 展开时让位：卡带往左挪，右边留给资料面板 */
.tile.is-open .tile__card {
  transform: translate3d(-150px, 0, 150px) scale(1.16);
  filter: none;
  opacity: 1;
}

.shelf.is-open .tile:not(.is-open) .tile__card {
  filter: brightness(0.32) saturate(0.6);
  opacity: 0.5;
}

/* ---------- 名称标签 ---------- */
.shelf__label {
  position: absolute;
  left: 50%;
  top: 50%;
  margin: 0;
  white-space: nowrap;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
  color: var(--ink);
}

.shelf__label-index {
  font-size: 12px;
  letter-spacing: 0.18em;
  color: var(--accent-text);
}

.shelf__label-name {
  font-family: var(--font-brand);
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

/* ---------- 资料面板 ---------- */
.panel {
  position: absolute;
  left: calc(50% + 60px);
  top: 50%;
  width: min(440px, 40%);
  transform: translate3d(0, -50%, 0);
  z-index: 6;
  padding: 34px 34px 30px;
  background: var(--card);
  border: 1px solid var(--ink-a22);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-3);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.panel-enter-active,
.panel-leave-active {
  transition:
    opacity var(--dur-2) var(--ease-out),
    transform var(--dur-3) var(--ease-out);
}

.panel-enter-from,
.panel-leave-to {
  opacity: 0;
  transform: translate3d(28px, -50%, 0);
}

.panel__close {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1px solid var(--ink-a22);
  border-radius: 999px;
  color: var(--ink-soft);
  background: var(--card);
  cursor: pointer;
  transition:
    color var(--dur-1) var(--ease-out),
    border-color var(--dur-1) var(--ease-out),
    transform var(--dur-2) var(--ease-spring);
}

.panel__close:hover {
  color: var(--ink);
  border-color: var(--ink-a28);
  transform: rotate(90deg);
}

.panel__index {
  font-size: 12px;
  letter-spacing: 0.2em;
  color: var(--accent-text);
}

.panel__name {
  margin-top: 10px;
  font-family: var(--font-brand);
  font-size: 34px;
  line-height: 1.08;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--ink);
}

.panel__tagline {
  margin-top: 10px;
  font-size: 16px;
  line-height: 1.7;
  color: var(--ink-soft);
}

.panel__facts {
  width: 100%;
  margin-top: 20px;
  padding: 4px 14px;
  border: 1px solid var(--ink-a22);
  border-radius: var(--radius-md);
  background: var(--paper-2);
}

.panel__facts > div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 0;
  font-size: 14px;
}

.panel__facts > div + div {
  border-top: 1px solid var(--ink-a22);
}

.panel__facts dt {
  color: var(--ink-faint);
  font-family: var(--font-code);
  letter-spacing: 0.04em;
}

.panel__facts dd {
  color: var(--ink);
  text-align: right;
}

.panel__cta {
  margin-top: 24px;
}

/* ---------- 控制条 ---------- */
.shelf__bar {
  display: flex;
  align-items: center;
  gap: 24px;
  min-height: 76px;
  padding-top: 12px;
}

.shelf__ctrl {
  display: inline-flex;
  gap: 8px;
}

.shelf__arrow {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 1px solid var(--ink-a28);
  border-radius: 999px;
  color: var(--ink);
  background: var(--card);
  box-shadow: var(--shadow-1);
  cursor: pointer;
  transition:
    background-color var(--dur-2) var(--ease-in-out),
    color var(--dur-2) var(--ease-in-out),
    transform var(--dur-1) var(--ease-out);
}

.shelf__arrow:hover {
  background: var(--chip-on-bg);
  color: var(--chip-on-ink);
}

.shelf__arrow:active {
  transform: scale(0.92);
}

.shelf__hint {
  flex: 1;
  font-size: 12px;
  letter-spacing: 0.04em;
  color: var(--ink-faint);
}

.shelf__count {
  font-size: 12px;
  letter-spacing: 0.04em;
  color: var(--ink-soft);
}

/* ---------- 窄屏回退 ---------- */
.shelf__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 24px;
  padding-top: 8px;
}

@media (max-width: 1200px) {
  .panel {
    left: calc(50% + 20px);
    width: min(400px, 44%);
    padding: 26px 24px 24px;
  }

  .tile.is-open .tile__card {
    transform: translate3d(-90px, 0, 150px) scale(1.1);
  }
}
</style>
