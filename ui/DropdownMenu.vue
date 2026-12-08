<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import Button from './Button.vue'
import Icon from './Icon.vue'
import { useDropdownPosition } from './dropdown.ts'

const props = withDefaults(
  defineProps<{
    label: string
    disabled?: boolean
    compact?: boolean
    block?: boolean
    triggerLabel?: string
    appearance?: 'menu' | 'select'
  }>(),
  { appearance: 'menu' },
)
const open = ref(false)
const button = ref<InstanceType<typeof Button> | null>(null)
const selectTrigger = ref<HTMLButtonElement | null>(null)
const trigger = computed(
  () => (props.appearance === 'select' ? selectTrigger.value : button.value?.element) ?? null,
)
const panel = ref<HTMLElement | null>(null)
const position = useDropdownPosition(trigger, panel, open)
const id = useId()

defineExpose({ focus: () => trigger.value?.focus() })
watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) open.value = false
  },
)

function triggerContent(hasIcon: boolean) {
  if (props.compact) return 'icon'
  return hasIcon && props.triggerLabel !== undefined ? 'icon-text' : 'text'
}

function select(event: MouseEvent) {
  if (!(event.target instanceof Element)) return
  const action = event.target.closest('a[href], button')
  if (!action || action.matches(':disabled, [aria-disabled="true"]')) return
  open.value = false
  trigger.value?.focus()
}

function toggle() {
  open.value = !open.value
  if (open.value) trigger.value?.focus()
}

async function keydown(event: KeyboardEvent) {
  if (props.disabled || event.defaultPrevented || event.isComposing) return
  const { key } = event
  if (key === 'Escape' && open.value) {
    event.preventDefault()
    event.stopPropagation()
    open.value = false
    trigger.value?.focus()
    return
  }

  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) return
  event.preventDefault()
  open.value = true
  await nextTick()
  const actions = Array.from(
    panel.value?.querySelectorAll<HTMLElement>(
      ':is(button:enabled, a[href]):not([aria-disabled="true"], [tabindex="-1"])',
    ) ?? [],
  ).filter((action) => action.getClientRects().length)
  if (!actions.length) return
  const current = actions.indexOf(event.target as HTMLElement)
  if (key === 'Home') actions[0]?.focus()
  else if (key === 'End' || (key === 'ArrowUp' && current === -1)) actions.at(-1)?.focus()
  else {
    const step = key === 'ArrowUp' ? -1 : 1
    actions[(current + step + actions.length) % actions.length]?.focus()
  }
}

function blur(event: FocusEvent) {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null))
    open.value = false
}
</script>

<template>
  <div
    class="dropdown"
    :class="{ 'dropdown-block': props.block }"
    @click.stop
    @keydown="keydown"
    @focusout="blur"
  >
    <button
      v-if="props.appearance === 'select'"
      ref="selectTrigger"
      type="button"
      class="input dropdown-trigger dropdown-menu-select"
      :aria-label="props.label"
      :disabled="props.disabled"
      :aria-expanded="open"
      :aria-controls="id"
      :data-active="open"
      @click="toggle"
    >
      <span class="dropdown-trigger-label">{{ props.triggerLabel ?? props.label }}</span>
      <Icon name="arrow-down-s-line" class="dropdown-chevron" />
    </button>
    <Button
      v-else
      ref="button"
      type="button"
      variant="ghost"
      :content="triggerContent(Boolean($slots.trigger))"
      :block="props.block"
      :align="props.block ? 'start' : 'center'"
      :aria-label="props.label"
      :title="props.triggerLabel"
      :disabled="props.disabled"
      :aria-expanded="open"
      :aria-controls="id"
      :data-active="open"
      @click="toggle"
    >
      <template #icon><slot name="trigger" /></template>
      {{ props.triggerLabel ?? props.label }}
    </Button>
    <div
      v-if="open"
      :id="id"
      ref="panel"
      class="dropdown-panel dropdown-content"
      :style="position"
      tabindex="-1"
      @pointerdown.prevent
      @click="select"
    >
      <slot />
    </div>
  </div>
</template>
