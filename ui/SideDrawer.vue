<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import Button from './Button.vue'
import { useModalDialog } from './modal-dialog.ts'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    subtitle?: string
    size?: 'normal' | 'wide'
    expandable?: boolean
    busy?: boolean
    closeLabel?: string
    expandLabel?: string
  }>(),
  {
    size: 'normal',
    expandable: true,
    closeLabel: 'Close',
    expandLabel: 'Full width',
  },
)

const emit = defineEmits<{ close: [] }>()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const titleId = useId()
const subtitleId = useId()
const expanded = ref(false)
const expandIcon = computed(() =>
  expanded.value ? 'ri-collapse-diagonal-line' : 'ri-expand-diagonal-line',
)
const { requestClose, onNativeClose } = useModalDialog(
  dialog,
  () => props.open,
  () => props.busy,
  () => emit('close'),
)

watch(
  () => props.open,
  (open) => {
    if (!open) expanded.value = false
  },
)
</script>

<template>
  <dialog
    ref="dialog"
    class="drawer-panel"
    :data-size="size"
    :data-expanded="expandable && expanded"
    :aria-labelledby="titleId"
    :aria-describedby="subtitle ? subtitleId : undefined"
    :aria-busy="busy || undefined"
    @cancel.self.prevent="requestClose"
    @click.self="requestClose"
    @close="onNativeClose"
  >
    <div class="drawer-layout">
      <header class="drawer-header">
        <div class="drawer-heading">
          <h2 :id="titleId">{{ title }}</h2>
          <p v-if="subtitle" :id="subtitleId">{{ subtitle }}</p>
        </div>
        <div class="drawer-actions">
          <slot name="header" />
          <div v-if="expandable" class="drawer-expand">
            <Button
              size="sm"
              variant="ghost"
              content="icon"
              :icon="expandIcon"
              :aria-label="expandLabel"
              :aria-pressed="expanded"
              @click="expanded = !expanded"
            />
          </div>
          <Button
            size="sm"
            variant="ghost"
            content="icon"
            icon="ri-close-line"
            :disabled="busy"
            :aria-label="closeLabel"
            @click="requestClose"
          />
        </div>
      </header>
      <div class="drawer-content"><slot /></div>
      <footer v-if="$slots.footer" class="drawer-footer"><slot name="footer" /></footer>
    </div>
  </dialog>
</template>
