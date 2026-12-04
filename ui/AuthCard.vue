<script setup lang="ts">
import Icon from './Icon.vue'
import { computed, useId } from 'vue'
import Button from './Button.vue'

const props = withDefaults(
  defineProps<{
    title: string
    eyebrow?: string
    logoSrc?: string
    logoSrcset?: string
    subtitle?: string
    description?: string
    icon?: string
    oauthHref?: string
    oauthLabel?: string
    footerText?: string
  }>(),
  {
    eyebrow: '',
    logoSrc: '',
    logoSrcset: '',
    subtitle: '',
    description: '',
    icon: '',
    oauthHref: '',
    oauthLabel: '',
    footerText: '',
  },
)

const titleId = useId()
const hasBrand = computed(() => Boolean(props.logoSrc || props.icon || props.eyebrow))
const hasOAuth = computed(() => Boolean(props.oauthHref && props.oauthLabel))
const lead = computed(() => props.description || props.subtitle)
</script>
<template>
  <div class="auth-stage">
    <section class="auth-card" :aria-labelledby="titleId">
      <header class="auth-head">
        <div v-if="hasBrand" class="auth-brand">
          <img
            v-if="logoSrc"
            :src="logoSrc"
            :srcset="logoSrcset || undefined"
            alt=""
            width="24"
            height="24"
            class="auth-brand-mark"
          />
          <span v-else-if="icon" class="auth-brand-icon"><Icon :name="icon" /></span>
          <span v-if="eyebrow" class="auth-eyebrow">{{ eyebrow }}</span>
        </div>
        <h2 :id="titleId" class="auth-title">{{ title }}</h2>
        <p v-if="lead" class="auth-subtitle">{{ lead }}</p>
      </header>
      <div v-if="$slots.body" class="auth-body"><slot name="body" /></div>
      <div v-if="hasOAuth || $slots.default" class="auth-actions">
        <Button v-if="hasOAuth" :href="oauthHref" variant="primary" block>{{ oauthLabel }}</Button>
        <slot />
      </div>
      <footer v-if="$slots.footer || footerText" class="auth-foot">
        <slot name="footer"><p class="auth-foot-text">{{ footerText }}</p></slot>
      </footer>
    </section>
  </div>
</template>
