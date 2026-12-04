<script setup lang="ts">
import Icon from './Icon.vue'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import Button from './Button.vue'
import { useToastHost } from './toast-host.ts'
import { useToastNotifications } from './toast-state.ts'

const host = useToastHost()
const state = useToastNotifications()
const viewport = useTemplateRef<HTMLElement>('viewport')
const hovered = ref(false)
const focused = ref(false)
const icons = {
  success: 'checkbox-circle-line',
  error: 'error-warning-line',
  warning: 'alert-line',
  info: 'information-line',
  loading: 'loader-4-line',
}

watch([hovered, focused], ([hover, focus]) => state.setPaused(hover || focus))
watch(
  () => host.target,
  () => {
    hovered.value = false
    focused.value = false
  },
)

function blur(event: FocusEvent) {
  if (!viewport.value?.contains(event.relatedTarget as Node | null)) focused.value = false
}

function dismiss(id: string) {
  if (state.toasts.length === 1) {
    hovered.value = false
    focused.value = false
  }
  state.dismiss(id)
}

function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || !state.toasts.length) return
  if (event.altKey && event.code === 'KeyT') {
    const button = viewport.value?.querySelector<HTMLButtonElement>('[data-toast-dismiss]')
    button?.focus()
  } else if (
    event.key === 'Escape' &&
    event.target instanceof Element &&
    !event.target.closest(
      'dialog, [role="dialog"], .dropdown, input, textarea, select, [contenteditable]',
    )
  ) {
    const item = state.toasts.at(-1)
    if (item) dismiss(item.id)
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (hovered.value || focused.value) state.setPaused(false)
})
</script>

<template>
  <Teleport :to="host.target">
    <div
      ref="viewport"
      class="ui-toast-host"
      role="region"
      :aria-label="state.labels.region"
      :data-toast-theme="state.theme"
      @pointerenter="hovered = true"
      @pointerleave="hovered = false"
      @focusin="focused = true"
      @focusout="blur"
    >
      <div class="ui-toast-announcement" role="status">{{ state.status }}</div>
      <div class="ui-toast-announcement" role="alert">{{ state.alert }}</div>
      <div v-if="state.toasts.length" class="ui-toast-list">
        <div
          v-for="item in state.toasts"
          :key="item.id"
          class="ui-toast"
          :data-tone="item.type"
          @keydown.esc.stop.prevent="dismiss(item.id)"
        >
          <span class="ui-toast-icon">
            <Icon :name="icons[item.type]" />
          </span>
          <div class="ui-toast-copy">
            <p class="ui-toast-title">
              {{ item.title }}
              <span v-if="item.count > 1" class="ui-toast-count">×{{ item.count }}</span>
            </p>
            <p v-if="item.description" class="ui-toast-description">{{ item.description }}</p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            content="icon"
            icon="close-line"
            :aria-label="state.labels.dismiss"
            data-toast-dismiss
            @click="dismiss(item.id)"
          />
        </div>
      </div>
    </div>
  </Teleport>
</template>
