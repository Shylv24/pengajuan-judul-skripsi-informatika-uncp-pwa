import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  toValue,
  watch,
  type CSSProperties,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'

interface HighlightMetrics {
  x: number
  y: number
  width: number
  height: number
  opacity: number
}

const EMPTY: HighlightMetrics = { x: 0, y: 0, width: 0, height: 0, opacity: 0 }

function findNavItem(container: HTMLElement, key: string): HTMLElement | null {
  return container.querySelector(`[data-nav-key="${key}"]`)
}

function isMeasurable(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect()
  if (rect.width < 1 || rect.height < 1) return false
  const style = getComputedStyle(el)
  // Do not gate on opacity: tab-shell enter fades use opacity 0 while layout is
  // already stable; rejecting here delays the indicator until after the fade ends.
  return style.display !== 'none' && style.visibility !== 'hidden'
}

function scheduleMeasure(measure: () => void) {
  requestAnimationFrame(() => {
    requestAnimationFrame(measure)
  })
}

/** Tracks active nav item position and exposes a GPU-friendly transform for a floating indicator. */
export function useSlidingHighlight(
  containerRef: Ref<HTMLElement | null | undefined>,
  activeKey: MaybeRefOrGetter<string>,
) {
  const metrics = ref<HighlightMetrics>({ ...EMPTY })
  const instant = ref(true)

  const ready = computed(
    () =>
      metrics.value.opacity > 0 && metrics.value.width > 0 && metrics.value.height > 0,
  )

  const indicatorStyle = computed<CSSProperties>(() => ({
    transform: `translate3d(${metrics.value.x}px, ${metrics.value.y}px, 0)`,
    width: `${metrics.value.width}px`,
    height: `${metrics.value.height}px`,
    opacity: metrics.value.opacity,
  }))

  // Keep last position while re-measuring so the pill slides instead of flashing hidden.
  function measure() {
    const container = containerRef.value
    const key = toValue(activeKey)
    if (!container || !key || !isMeasurable(container)) {
      metrics.value = { ...EMPTY }
      return
    }

    const el = findNavItem(container, key)
    if (!el || !isMeasurable(el)) {
      return
    }

    const cRect = container.getBoundingClientRect()
    const eRect = el.getBoundingClientRect()
    metrics.value = {
      x: eRect.left - cRect.left + container.scrollLeft,
      y: eRect.top - cRect.top + container.scrollTop,
      width: eRect.width,
      height: eRect.height,
      opacity: 1,
    }
    if (instant.value) {
      requestAnimationFrame(() => {
        instant.value = false
      })
    }
  }

  function bindContainer(container: HTMLElement) {
    const ro = new ResizeObserver(() => scheduleMeasure(measure))
    ro.observe(container)

    const observed = new WeakSet<Element>()

    function observeNavItems() {
      for (const el of container.querySelectorAll('[data-nav-key]')) {
        if (!observed.has(el)) {
          ro.observe(el)
          observed.add(el)
        }
      }
    }

    observeNavItems()

    const mo = new MutationObserver(() => {
      observeNavItems()
      scheduleMeasure(measure)
    })
    mo.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-current'] })

    const onScroll = () => measure()
    container.addEventListener('scroll', onScroll, { passive: true })

    const sidebar = container.closest('.desktop-sidebar')
    const onSidebarExpand = () => scheduleMeasure(measure)
    sidebar?.addEventListener('mouseenter', onSidebarExpand)
    sidebar?.addEventListener('focusin', onSidebarExpand)

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              if (entries.some((e) => e.isIntersecting)) scheduleMeasure(measure)
            },
            { root: null, threshold: 0 },
          )
        : null
    io?.observe(container)

    return () => {
      ro.disconnect()
      mo.disconnect()
      io?.disconnect()
      container.removeEventListener('scroll', onScroll)
      sidebar?.removeEventListener('mouseenter', onSidebarExpand)
      sidebar?.removeEventListener('focusin', onSidebarExpand)
    }
  }

  let unbind: (() => void) | null = null
  let mqCleanup: (() => void) | null = null

  watch(
    () => containerRef.value,
    (container) => {
      unbind?.()
      unbind = null
      instant.value = true
      if (container) {
        unbind = bindContainer(container)
        scheduleMeasure(measure)
      } else {
        metrics.value = { ...EMPTY }
      }
    },
    { flush: 'post' },
  )

  watch(
    () => toValue(activeKey),
    async () => {
      await nextTick()
      scheduleMeasure(measure)
    },
    { immediate: true },
  )

  onMounted(() => {
    scheduleMeasure(measure)
    window.addEventListener('resize', measure, { passive: true })
    const mq = window.matchMedia('(min-width: 1024px)')
    const onMq = () => scheduleMeasure(measure)
    mq.addEventListener('change', onMq)
    mqCleanup = () => mq.removeEventListener('change', onMq)
  })

  onUnmounted(() => {
    unbind?.()
    mqCleanup?.()
    window.removeEventListener('resize', measure)
  })

  return { indicatorStyle, ready, instant, remeasure: measure }
}
