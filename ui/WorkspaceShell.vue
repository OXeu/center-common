<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'
import Button from './Button.vue'
import NavigationLink from './NavigationLink.vue'

type WorkspaceLink = {
  href: string
  label: string
  icon: string
  current?: boolean
}

const props = withDefaults(
  defineProps<{
    mode?: 'workspace' | 'docs' | 'auth'
    brand?: string
    brandHref?: string
    brandIcon?: string
    links?: readonly WorkspaceLink[]
    navLabel?: string
    secondaryLinks?: readonly WorkspaceLink[]
    secondaryNavLabel?: string
    secondaryTitle?: string
    sidebarStorageKey?: string
    collapseLabel?: string
    expandLabel?: string
  }>(),
  {
    mode: 'workspace',
    sidebarStorageKey: 'center-workspace-sidebar-collapsed',
    navLabel: 'Main navigation',
    secondaryNavLabel: 'Documentation',
    collapseLabel: 'Collapse sidebar',
    expandLabel: 'Expand sidebar',
  },
)
const collapsed = ref(false)
const navId = useId()

onMounted(() => {
  try {
    collapsed.value = window.localStorage.getItem(props.sidebarStorageKey) === 'true'
  } catch {
    // Storage may be unavailable in embedded or restricted contexts.
  }
})

function toggleSidebar() {
  collapsed.value = !collapsed.value
  try {
    window.localStorage.setItem(props.sidebarStorageKey, String(collapsed.value))
  } catch {
    // The current view retains the local preference when storage is unavailable.
  }
}
</script>

<template>
  <div class="workspace-shell" :data-mode="mode" :data-sidebar-collapsed="collapsed">
    <header v-if="mode !== 'auth'" class="workspace-sidebar">
      <div class="workspace-sidebar-header">
        <div class="workspace-brand">
          <slot name="brand">
            <NavigationLink v-if="brandHref" :href="brandHref" class="workspace-brand-link">
              <span v-if="brandIcon" class="workspace-brand-mark" aria-hidden="true">
                <i :class="brandIcon" />
              </span>
              <span>{{ brand }}</span>
            </NavigationLink>
            <span v-else class="workspace-brand-link">
              <span v-if="brandIcon" class="workspace-brand-mark" aria-hidden="true">
                <i :class="brandIcon" />
              </span>
              <span>{{ brand }}</span>
            </span>
          </slot>
        </div>
        <div class="workspace-sidebar-toggle">
          <Button
            size="sm"
            variant="ghost"
            content="icon"
            icon="ri-side-bar-line"
            :aria-label="collapsed ? expandLabel : collapseLabel"
            :aria-controls="navId"
            :aria-expanded="!collapsed"
            @click="toggleSidebar"
          />
        </div>
      </div>

      <nav :id="navId" class="workspace-nav" :aria-label="navLabel">
        <slot name="nav">
          <NavigationLink
            v-for="link in links"
            :key="link.href"
            class="workspace-nav-link"
            :href="link.href"
            v-bind="link.current ? { 'aria-current': 'page' } : {}"
          >
            <i :class="link.icon" aria-hidden="true" />
            <span class="workspace-nav-label">{{ link.label }}</span>
          </NavigationLink>
        </slot>
      </nav>

      <div v-if="$slots.utilities || $slots.account" class="workspace-sidebar-footer">
        <div v-if="$slots.utilities" class="workspace-utilities"><slot name="utilities" /></div>
        <div v-if="$slots.account" class="workspace-account"><slot name="account" /></div>
      </div>
    </header>

    <template v-if="mode === 'docs'">
      <aside v-if="secondaryLinks?.length || $slots['secondary-nav']" class="workspace-docs-nav">
        <h2 v-if="secondaryTitle" class="workspace-docs-title">{{ secondaryTitle }}</h2>
        <nav class="workspace-docs-links" :aria-label="secondaryNavLabel">
          <slot name="secondary-nav">
            <NavigationLink
              v-for="link in secondaryLinks"
              :key="link.href"
              class="workspace-docs-link"
              :href="link.href"
              v-bind="link.current ? { 'aria-current': 'page' } : {}"
            >
              <i :class="link.icon" aria-hidden="true" />
              <span>{{ link.label }}</span>
            </NavigationLink>
          </slot>
        </nav>
        <footer v-if="$slots['secondary-footer']" class="workspace-docs-footer">
          <slot name="secondary-footer" />
        </footer>
      </aside>
    </template>

    <main v-if="mode === 'workspace'" class="workspace-content">
      <div class="workspace-body"><slot /></div>
    </main>
    <template v-else-if="mode === 'auth'">
      <div v-if="$slots.utilities" class="workspace-utilities workspace-auth-utilities">
        <slot name="utilities" />
      </div>
      <main class="auth-page workspace-auth-stage"><slot /></main>
    </template>
    <slot v-else />
  </div>
</template>
