<script setup lang="ts">
import { computed, useId } from 'vue'
import Button from './Button.vue'

export type ConsentDetail = {
  label: string
  value: string
  mono?: boolean
}

const props = withDefaults(
  defineProps<{
    title: string
    eyebrow?: string
    brandLogoSrc?: string
    brandLogoSrcset?: string
    subtitle?: string
    description: string
    logoSrc?: string
    icon?: string
    scopes?: string[]
    details?: ConsentDetail[]
    allowLabel: string
    denyLabel: string
    busy?: boolean
    denyFirst?: boolean
  }>(),
  {
    eyebrow: '',
    brandLogoSrc: '',
    brandLogoSrcset: '',
    subtitle: '',
    logoSrc: '',
    icon: 'ri-apps-2-line',
    scopes: () => [],
    details: () => [],
    busy: false,
    denyFirst: false,
  },
)

const emit = defineEmits<{
  allow: []
  deny: []
}>()

const titleId = useId()
const hasScopes = computed(() => props.scopes.length > 0)
const hasDetails = computed(() => props.details.length > 0)
const hasEyebrow = computed(() => Boolean(props.eyebrow || props.brandLogoSrc))
const fallbackInitial = computed(() => Array.from(props.title.trim())[0]?.toLocaleUpperCase() ?? '')
</script>
<template>
  <div class="auth-stage">
    <section class="auth-card consent-card" :aria-labelledby="titleId">
      <header class="consent-head">
        <img v-if="logoSrc" :src="logoSrc" alt="" width="40" height="40" class="consent-logo" />
        <div v-else class="consent-fallback" aria-hidden="true">
          <span v-if="fallbackInitial">{{ fallbackInitial }}</span>
          <i v-else :class="icon" aria-hidden="true"></i>
        </div>
        <div class="consent-heading">
          <div v-if="hasEyebrow" class="consent-eyebrow">
            <img
              v-if="brandLogoSrc"
              :src="brandLogoSrc"
              :srcset="brandLogoSrcset || undefined"
              alt=""
              width="16"
              height="16"
              class="consent-brand-mark"
            />
            <span v-if="eyebrow">{{ eyebrow }}</span>
          </div>
          <h2 :id="titleId" class="auth-title">{{ title }}</h2>
          <p v-if="subtitle" class="consent-origin">{{ subtitle }}</p>
        </div>
      </header>
      <div class="consent-section">
        <p class="consent-section-label">{{ description }}</p>
        <ul v-if="hasScopes" class="consent-scope-list">
          <li v-for="scope in scopes" :key="scope" class="consent-scope-item">
            <i class="ri-check-line consent-scope-icon" aria-hidden="true"></i>
            <span>{{ scope }}</span>
          </li>
        </ul>
      </div>
      <div v-if="hasDetails || $slots.body" class="consent-section">
        <dl v-if="hasDetails" class="consent-meta">
          <div v-for="item in details" :key="item.label" class="consent-meta-row">
            <dt class="consent-meta-label">{{ item.label }}</dt>
            <dd :class="`consent-meta-${item.mono ? 'mono' : 'value'}`">{{ item.value }}</dd>
          </div>
        </dl>
        <slot name="body" />
      </div>
      <div class="auth-actions auth-actions-row">
        <template v-if="denyFirst">
          <Button type="button" :disabled="busy" @click="emit('deny')" variant="secondary">
            {{ denyLabel }}
          </Button>
          <Button type="button" :disabled="busy" @click="emit('allow')" variant="primary">
            {{ allowLabel }}
          </Button>
        </template>
        <template v-else>
          <Button type="button" :disabled="busy" @click="emit('allow')" variant="primary">
            {{ allowLabel }}
          </Button>
          <Button type="button" :disabled="busy" @click="emit('deny')" variant="secondary">
            {{ denyLabel }}
          </Button>
        </template>
      </div>
      <slot />
    </section>
  </div>
</template>
