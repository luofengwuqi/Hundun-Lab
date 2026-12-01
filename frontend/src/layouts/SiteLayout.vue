<script setup>
/**
 * 公开站外壳：页头 + 页面 + 页脚（D043 / D089）。
 *
 * 页面切换走全局 Transition（类名 page-* 定义在 styles/motion.css）。
 * Transition 不产生 DOM，所以页面根节点仍然是 .page__main 的直接 flex 子项，
 * 首页靠这一点吃掉头部与页脚之间的全部高度（一屏约束）。
 * key 用 route.path：同一页面换 slug 时也重新挂载，重新拉自己的数据。
 */
import { RouterView } from 'vue-router'
import SiteHeader from '@/components/SiteHeader.vue'
import SiteFooter from '@/components/SiteFooter.vue'
</script>

<template>
  <div class="page">
    <SiteHeader />
    <main class="page__main">
      <RouterView v-slot="{ Component, route }">
        <Transition name="page">
          <component :is="Component" :key="route.path" />
        </Transition>
      </RouterView>
    </main>
    <SiteFooter />
  </div>
</template>

<style scoped>
/* 离场的旧页要 absolute 钉在页头下方，定位祖先放在这里 */
.page__main {
  position: relative;
}
</style>
