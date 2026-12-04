<script setup lang="ts">
import { useId, useTemplateRef } from 'vue'
import Button from './Button.vue'
import { useModalDialog } from './modal-dialog.ts'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    busy?: boolean
    closeLabel?: string
    maxWidthClass?: string
  }>(),
  {
    busy: false,
    closeLabel: 'Close',
    maxWidthClass: 'max-w-lg',
  },
)

const emit = defineEmits<{ close: [] }>()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const titleId = useId()
const { requestClose, onNativeClose } = useModalDialog(
  dialog,
  () => props.open,
  () => props.busy,
  () => emit('close'),
)
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog-panel modal-dialog"
    :class="props.maxWidthClass"
    :aria-labelledby="titleId"
    :aria-busy="props.busy || undefined"
    @cancel.self.prevent="requestClose"
    @close="onNativeClose"
  >
    <header class="dialog-header">
      <h2 :id="titleId" class="dialog-heading">{{ props.title }}</h2>
      <Button
        size="sm"
        variant="ghost"
        content="icon"
        icon="ri-close-line"
        :disabled="props.busy"
        :aria-label="props.closeLabel"
        @click="requestClose"
      />
    </header>
    <slot />
  </dialog>
</template>
