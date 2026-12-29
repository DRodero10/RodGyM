/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BACKGROUND, resolveTheme, THEME_KEY, themePref } from './theme'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

describe('tema', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('es claro salvo que se haya elegido otra cosa', () => {
    for (const [saved, expected] of [[null, 'light'], ['raro', 'light'], ['dark', 'dark'], ['system', 'system']] as const) {
      vi.stubGlobal('localStorage', { getItem: () => saved })
      expect(themePref()).toBe(expected)
    }
  })

  it('"según el móvil" sigue al sistema y el resto lo ignora', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('index.html e index.css usan la misma clave y los mismos fondos', () => {
    const html = read('../index.html')
    expect(html).toContain(THEME_KEY)
    for (const color of Object.values(BACKGROUND)) {
      expect(html).toContain(color)
      expect(read('./index.css')).toContain(`--bg: ${color};`)
    }
  })
})
