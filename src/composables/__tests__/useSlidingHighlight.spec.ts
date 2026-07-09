import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import NavSlidingHighlight from '@/components/NavSlidingHighlight.vue'

describe('useSlidingHighlight', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn().mockImplementation(() => ({
        observe: vi.fn(),
        disconnect: vi.fn(),
        unobserve: vi.fn(),
      })),
    )
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 80,
      height: 32,
      top: 0,
      left: 0,
      right: 80,
      bottom: 32,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('measures nav items while host is opacity 0 (tab shell enter fade)', async () => {
    const wrapper = mount(NavSlidingHighlight, {
      props: { activeKey: 'a', variant: 'primary' },
      attrs: { class: 'flex gap-1', style: 'opacity: 0' },
      slots: {
        default: () => [
          h('button', { type: 'button', 'data-nav-key': 'a', class: 'w-20 py-2' }, 'A'),
          h('button', { type: 'button', 'data-nav-key': 'b', class: 'w-20 py-2' }, 'B'),
        ],
      },
      attachTo: document.body,
    })

    await nextTick()
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    })

    const indicator = wrapper.find('.nav-sliding-indicator')
    expect(indicator.exists()).toBe(true)
    const style = indicator.attributes('style') ?? ''
    expect(style).toMatch(/width: 80px/)
    expect(style).toMatch(/height: 32px/)
    expect(style).toMatch(/opacity: 1/)
    expect(indicator.classes()).toContain('nav-sliding-indicator--instant')

    wrapper.unmount()
  })
})
