/// <reference types="unplugin-icons/types/vue" />

import type { Component, InjectionKey } from 'vue'
import IconAddLine from '~icons/ri/add-line'
import IconAlertLine from '~icons/ri/alert-line'
import IconApps2Line from '~icons/ri/apps-2-line'
import IconArrowDownSLine from '~icons/ri/arrow-down-s-line'
import IconBookLine from '~icons/ri/book-line'
import IconBookOpenLine from '~icons/ri/book-open-line'
import IconCheckLine from '~icons/ri/check-line'
import IconCheckboxCircleLine from '~icons/ri/checkbox-circle-line'
import IconCloseLine from '~icons/ri/close-line'
import IconCodeSSlashLine from '~icons/ri/code-s-slash-line'
import IconCollapseDiagonalLine from '~icons/ri/collapse-diagonal-line'
import IconEqualizerLine from '~icons/ri/equalizer-line'
import IconErrorWarningLine from '~icons/ri/error-warning-line'
import IconExpandDiagonalLine from '~icons/ri/expand-diagonal-line'
import IconFileTextLine from '~icons/ri/file-text-line'
import IconFolderLine from '~icons/ri/folder-line'
import IconGlobalLine from '~icons/ri/global-line'
import IconGroupLine from '~icons/ri/group-line'
import IconInformationLine from '~icons/ri/information-line'
import IconKey2Line from '~icons/ri/key-2-line'
import IconKeyLine from '~icons/ri/key-line'
import IconLoader4Line from '~icons/ri/loader-4-line'
import IconMoonLine from '~icons/ri/moon-line'
import IconMore2Line from '~icons/ri/more-2-line'
import IconPlugLine from '~icons/ri/plug-line'
import IconServerLine from '~icons/ri/server-line'
import IconSettings3Line from '~icons/ri/settings-3-line'
import IconShieldCheckLine from '~icons/ri/shield-check-line'
import IconShieldLine from '~icons/ri/shield-line'
import IconShieldUserLine from '~icons/ri/shield-user-line'
import IconSideBarLine from '~icons/ri/side-bar-line'
import IconSunLine from '~icons/ri/sun-line'
import IconTerminalBoxLine from '~icons/ri/terminal-box-line'
import IconUserLine from '~icons/ri/user-line'

export const icons: Readonly<Record<string, Component>> = {
  'add-line': IconAddLine,
  'alert-line': IconAlertLine,
  'apps-2-line': IconApps2Line,
  'arrow-down-s-line': IconArrowDownSLine,
  'book-line': IconBookLine,
  'book-open-line': IconBookOpenLine,
  'check-line': IconCheckLine,
  'checkbox-circle-line': IconCheckboxCircleLine,
  'close-line': IconCloseLine,
  'code-s-slash-line': IconCodeSSlashLine,
  'collapse-diagonal-line': IconCollapseDiagonalLine,
  'equalizer-line': IconEqualizerLine,
  'error-warning-line': IconErrorWarningLine,
  'expand-diagonal-line': IconExpandDiagonalLine,
  'file-text-line': IconFileTextLine,
  'folder-line': IconFolderLine,
  'global-line': IconGlobalLine,
  'group-line': IconGroupLine,
  'information-line': IconInformationLine,
  'key-2-line': IconKey2Line,
  'key-line': IconKeyLine,
  'loader-4-line': IconLoader4Line,
  'moon-line': IconMoonLine,
  'more-2-line': IconMore2Line,
  'plug-line': IconPlugLine,
  'server-line': IconServerLine,
  'settings-3-line': IconSettings3Line,
  'shield-check-line': IconShieldCheckLine,
  'shield-line': IconShieldLine,
  'shield-user-line': IconShieldUserLine,
  'side-bar-line': IconSideBarLine,
  'sun-line': IconSunLine,
  'terminal-box-line': IconTerminalBoxLine,
  'user-line': IconUserLine,
}

/** Provides additional Remix Icon components to all shared icons in an application. */
export const iconComponents: InjectionKey<Readonly<Record<string, Component>>> =
  Symbol('center.icon-components')
