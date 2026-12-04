<script setup lang="ts">
import Icon from './Icon.vue'
import DropdownMenu from './DropdownMenu.vue'
import DangerActionButton from './DangerActionButton.vue'
import type { DangerAction } from './danger.ts'
defineProps<{ actions: DangerAction[]; disabled: boolean; label: string }>()
</script>
<template>
  <DropdownMenu v-if="actions.length" :label="label" :disabled="disabled" compact>
    <template #trigger>
      <Icon name="more-2-line" />
    </template>
    <DangerActionButton
      v-for="action in actions"
      :key="action.id"
      :action="action"
      :disabled="disabled"
    />
  </DropdownMenu>
</template>
