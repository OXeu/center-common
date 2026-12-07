<script setup lang="ts">
import Icon from './Icon.vue'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import Button from './Button.vue'
import { useToastHost } from './toast-host.ts'
import { useToastNotifications } from './toast-state.ts'

const host = useToastHost()
const state = useToastNotifications()
const viewport = useTemplateRef<HTMLElement>('viewport')
const hoveredId = ref<string | null>(null)
const focused = ref(false)
const icons = {
  success: 'checkbox-circle-line',
  error: 'error-warning-line',
  warning: 'alert-line',
  info: 'information-line',
  loading: 'loader-4-line',
}

watch([hoveredId, focused], ([hover, focus]) => state.setPaused(hover !== null || focus), {
  flush: 'sync',
})
watch(() => host.target, resetInteraction)
watch(
  () => state.toasts.length,
  () => {
    if (!state.toasts.length) resetInteraction()
    else if (!state.toasts.some((item) => item.id === hoveredId.value)) hoveredId.value = null
  },
  { flush: 'sync' },
)
watch(
  () => state.toasts.map((item) => item.id),
  (ids) => {
    if (hoveredId.value !== null && !ids.includes(hoveredId.value)) hoveredId.value = null
    syncFocus()
  },
  { flush: 'post' },
)

function resetInteraction() {
  hoveredId.value = null
  focused.value = false
  state.setPaused(false)
}

function onVisibilityChange() {
  if (document.hidden) resetInteraction()
}

function enter(event: PointerEvent, id: string) {
  if (event.pointerType !== 'touch') hoveredId.value = id
}

function leave(event: PointerEvent, id: string) {
  if (event.pointerType !== 'touch' && hoveredId.value === id) hoveredId.value = null
}

function syncFocus() {
  if (!viewport.value?.contains(document.activeElement)) focused.value = false
}

function blur(event: FocusEvent) {
  if (!viewport.value?.contains(event.relatedTarget as Node | null)) focused.value = false
}

function dismiss(id: string) {
  if (hoveredId.value === id) hoveredId.value = null
  state.dismiss(id)
  syncFocus()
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

let ownerDoc: Document | null = null

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('blur', resetInteraction)
  ownerDoc = viewport.value?.ownerDocument ?? null
  ownerDoc?.addEventListener('visibilitychange', onVisibilityChange)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('blur', resetInteraction)
  ownerDoc?.removeEventListener('visibilitychange', onVisibilityChange)
  ownerDoc = null
  resetInteraction()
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
          @pointerenter="enter($event, item.id)"
          @pointerleave="leave($event, item.id)"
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
