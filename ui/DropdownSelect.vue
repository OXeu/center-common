<script setup lang="ts">
import Icon from './Icon.vue'
import { computed, nextTick, ref, useId, watch } from 'vue'
import { useDropdownPosition } from './dropdown.ts'

const props = defineProps<{
  id: string
  label: string
  options: { value: string; label: string }[]
  disabled?: boolean
  required?: boolean
  allowCustom?: boolean
  searchable?: boolean
  placeholder?: string
  emptyLabel?: string
}>()
const model = defineModel<string>({ required: true })
const listId = useId()
const open = ref(false)
const active = ref(0)
const trigger = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const position = useDropdownPosition(trigger, panel, open, true)
const selected = computed(() => props.options.find((option) => option.value === model.value))
const combobox = computed(() => props.allowCustom || props.searchable)
const filtering = ref(false)
const query = ref<string | null>(null)
const inputText = computed(() =>
  props.allowCustom ? model.value : (query.value ?? selected.value?.label ?? ''),
)
const filteredOptions = computed(() => {
  const term = query.value?.trim().toLocaleLowerCase()
  if (!combobox.value || !filtering.value || !term) return props.options
  return props.options.filter(
    (option) =>
      option.label.toLocaleLowerCase().includes(term) ||
      option.value.toLocaleLowerCase().includes(term),
  )
})
const canOpen = computed(
  () =>
    !props.disabled &&
    (filteredOptions.value.length > 0 ||
      (combobox.value && Boolean(props.emptyLabel) && props.options.length > 0)),
)
const activeId = computed(() =>
  open.value && filteredOptions.value[active.value] ? `${listId}-${active.value}` : undefined,
)
let search = ''
let searchedAt = 0

function close() {
  open.value = false
  filtering.value = false
  query.value = null
}
function focus() {
  if (combobox.value) inputEl.value?.focus()
  else trigger.value?.focus()
}
watch(() => props.disabled, close)
watch(
  () => props.options,
  () => {
    if (!combobox.value) close()
  },
)
watch([canOpen, () => filteredOptions.value.length], ([available, length]) => {
  if (!open.value) return
  if (!available) close()
  else active.value = Math.max(0, Math.min(active.value, length - 1))
})

async function reveal(index: number) {
  if (!canOpen.value) return
  const length = filteredOptions.value.length
  active.value = length ? (index + length) % length : 0
  open.value = true
  await nextTick()
  panel.value?.querySelector('[data-active="true"]')?.scrollIntoView?.({ block: 'nearest' })
}
function browse() {
  filtering.value = false
  query.value = null
  return reveal(
    Math.max(
      0,
      props.options.findIndex((option) => option.value === model.value),
    ),
  )
}
async function openList() {
  await nextTick()
  if (props.disabled || !props.options.length) return
  focus()
  await browse()
}
defineExpose({ open: openList, close, focus })

function toggleList() {
  if (props.disabled) return
  if (combobox.value) focus()
  if (open.value && !filtering.value) close()
  else void browse()
}
function choose(index: number) {
  if (props.disabled) return
  const option = filteredOptions.value[index]
  if (option) model.value = option.value
  close()
  focus()
}
function onInput(event: Event) {
  if (props.disabled) return
  const value = (event.target as HTMLInputElement).value
  query.value = value
  if (props.allowCustom) model.value = value
  filtering.value = true
  active.value = 0
  if (canOpen.value) void reveal(0)
  else open.value = false
}
function comboboxKeydown(event: KeyboardEvent) {
  if (props.disabled || event.isComposing) return
  const { key } = event
  if (key === 'Tab') close()
  else if (key === 'Escape' && open.value) {
    event.preventDefault()
    event.stopPropagation()
    close()
  } else if (key === 'Enter' && open.value && filteredOptions.value[active.value]) {
    event.preventDefault()
    choose(active.value)
  } else if (key === 'ArrowDown' || key === 'ArrowUp') {
    if (!props.options.length) return
    event.preventDefault()
    if (!open.value) void browse()
    else void reveal(active.value + (key === 'ArrowDown' ? 1 : -1))
  } else if (open.value && (key === 'Home' || key === 'End')) {
    event.preventDefault()
    void reveal(key === 'Home' ? 0 : filteredOptions.value.length - 1)
  }
}
function keydown(event: KeyboardEvent) {
  if (props.disabled) return
  const key = event.key
  if (key === 'Tab') {
    close()
    return
  }
  if (key === 'Escape') {
    if (!open.value) return
    event.preventDefault()
    event.stopPropagation()
    close()
    focus()
    return
  }
  if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(key)) {
    event.preventDefault()
    if (key === 'Enter' || key === ' ') {
      if (open.value) choose(active.value)
      else toggleList()
    } else if (key === 'Home' || key === 'End') {
      void reveal(key === 'Home' ? 0 : props.options.length - 1)
    } else if (!open.value) toggleList()
    else void reveal(active.value + (key === 'ArrowDown' ? 1 : -1))
    return
  }
  if (key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return
  event.preventDefault()
  const now = Date.now()
  search = (now - searchedAt > 700 ? '' : search) + key.toLocaleLowerCase()
  searchedAt = now
  const index = props.options.findIndex((option) =>
    option.label.toLocaleLowerCase().startsWith(search),
  )
  if (index >= 0) void reveal(index)
}
</script>

<template>
  <div class="dropdown-select">
    <div v-if="combobox" ref="trigger" class="input dropdown-combobox">
      <input
        :id="props.id"
        ref="inputEl"
        type="text"
        class="dropdown-input"
        role="combobox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        :aria-label="props.label"
        :aria-expanded="open"
        :aria-controls="listId"
        :aria-activedescendant="activeId"
        :placeholder="props.placeholder"
        :required="props.required"
        :disabled="props.disabled"
        :value="inputText"
        @input="onInput"
        @keydown="comboboxKeydown"
        @blur="close"
      />
      <button
        v-if="props.options.length > 0"
        type="button"
        class="dropdown-toggle"
        tabindex="-1"
        :aria-label="props.label"
        :aria-expanded="open"
        :disabled="props.disabled"
        @pointerdown.prevent
        @click="toggleList"
      >
        <Icon name="arrow-down-s-line" class="dropdown-chevron" />
      </button>
    </div>
    <button
      v-else
      :id="props.id"
      ref="trigger"
      type="button"
      class="input dropdown-trigger"
      role="combobox"
      aria-haspopup="listbox"
      :aria-label="props.label"
      :aria-expanded="open"
      :aria-controls="listId"
      :aria-activedescendant="activeId"
      :aria-required="props.required"
      :disabled="props.disabled"
      @click="toggleList"
      @keydown="keydown"
      @blur="close"
    >
      <span class="dropdown-trigger-label">{{ selected?.label ?? props.label }}</span>
      <Icon name="arrow-down-s-line" class="dropdown-chevron" />
    </button>
    <div
      v-if="open"
      :id="listId"
      ref="panel"
      role="listbox"
      :aria-label="props.label"
      class="dropdown-panel dropdown-options"
      :style="position"
    >
      <div
        v-for="(option, index) in filteredOptions"
        :id="`${listId}-${index}`"
        :key="option.value"
        role="option"
        class="dropdown-option"
        :aria-selected="option.value === model"
        :data-active="index === active"
        @pointerdown.prevent
        @click="choose(index)"
      >
        <span>{{ option.label }}</span>
        <Icon v-if="option.value === model" name="check-line" />
      </div>
      <div
        v-if="!filteredOptions.length && props.emptyLabel"
        class="dropdown-empty"
        role="presentation"
        @pointerdown.prevent
      >
        {{ props.emptyLabel }}
      </div>
    </div>
  </div>
</template>
