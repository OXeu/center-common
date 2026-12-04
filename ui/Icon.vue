<script setup lang="ts">
import { computed, inject } from 'vue'
import { iconComponents, icons } from './icons.ts'

const props = defineProps<{ name: string }>()
const additionalIcons = inject(iconComponents, {})
const ResolvedIcon = computed(() => {
  const name = props.name.replace(/^ri-/u, '')
  if (Object.hasOwn(additionalIcons, name)) return additionalIcons[name]
  if (Object.hasOwn(icons, name)) return icons[name]
  return undefined
})
</script>

<template>
  <ResolvedIcon v-if="ResolvedIcon" class="ui-icon" aria-hidden="true" focusable="false" />
</template>

<style lang="less" scoped>
.ui-icon {
  display: inline-block;
  width: 1em;
  height: 1em;
  flex-shrink: 0;
  vertical-align: -0.125em;
}
</style>
