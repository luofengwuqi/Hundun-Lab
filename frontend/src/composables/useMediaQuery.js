import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * 响应式媒体查询：返回一个跟随匹配状态的 ref。
 *
 * 用在「同一份数据要换一种交互」的地方——例如软件货架在窄屏退回普通网格，
 * 或者系统开了「减少动效」时跳过所有 JS 驱动的位移动画。
 * SSR 场景下没有 matchMedia，一律当作不匹配。
 */
export function useMediaQuery(query) {
  const matches = ref(false)
  let mql = null

  const update = (event) => {
    matches.value = event.matches
  }

  onMounted(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    mql = window.matchMedia(query)
    matches.value = mql.matches
    mql.addEventListener('change', update)
  })

  onBeforeUnmount(() => mql?.removeEventListener('change', update))

  return matches
}
