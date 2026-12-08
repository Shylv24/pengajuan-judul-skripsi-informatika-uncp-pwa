import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import AppSelect from '../AppSelect.vue'

describe('AppSelect', () => {
  const options = [
    { value: null, label: '— pilih —' },
    { value: 'a', label: 'Opsi A' },
    { value: 'b', label: 'Opsi B' },
  ]

  it('shows placeholder when value is not in options', () => {
    const wrapper = mount(AppSelect, {
      props: {
        modelValue: null,
        options: [
          { value: 'a', label: 'Opsi A' },
          { value: 'b', label: 'Opsi B' },
        ],
        placeholder: 'Pilih…',
      },
    })
    expect(wrapper.text()).toContain('Pilih…')
  })

  it('shows selected option label', () => {
    const wrapper = mount(AppSelect, {
      props: {
        modelValue: 'a',
        options,
        placeholder: 'Pilih…',
      },
    })
    expect(wrapper.text()).toContain('Opsi A')
  })

  it('renders label when provided', () => {
    const wrapper = mount(AppSelect, {
      props: {
        modelValue: null,
        options,
        label: 'Semester',
      },
    })
    expect(wrapper.text()).toContain('Semester')
    expect(wrapper.get('label').attributes('for')).toBe(wrapper.get('button').attributes('id'))
  })

  it('shows the option description in the button and list while preserving the external help', async () => {
    const wrapper = mount(AppSelect, {
      props: {
        modelValue: 'a',
        options: [
          { value: 'a', label: 'Dosen dengan Nama dan Gelar Panjang', description: '3 mahasiswa' },
          { value: 'b', label: 'Dosen Kedua', description: '0 mahasiswa' },
        ],
        label: 'Pembimbing I',
        describedBy: 'period-help',
      },
      attachTo: document.body,
    })

    try {
      const button = wrapper.get('button')
      expect(button.text()).toContain('Dosen dengan Nama dan Gelar Panjang')
      expect(button.text()).toContain('3 mahasiswa')
      const description = wrapper.get('.sr-only')
      expect(button.attributes('aria-describedby')).toBe(`period-help ${description.attributes('id')}`)
      expect(description.text()).toBe('Dosen dengan Nama dan Gelar Panjang, 3 mahasiswa')

      await button.trigger('click')
      const items = Array.from(document.body.querySelectorAll('[role="option"]'))
      expect(items[1]?.textContent).toMatch(/Dosen Kedua\s*0 mahasiswa/)
    } finally {
      wrapper.unmount()
    }
  })

  it('emits update when option selected', async () => {
    const wrapper = mount(AppSelect, {
      props: {
        modelValue: null,
        options,
        placeholder: 'Pilih…',
      },
      attachTo: document.body,
    })

    await wrapper.find('button').trigger('click')
    const items = document.body.querySelectorAll('[role="option"]')
    expect(items.length).toBeGreaterThan(0)

    await (items[1] as HTMLElement).click()
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['a'])

    wrapper.unmount()
  })

  it('removes dropdown listeners and options on repeated cached tab switches', async () => {
    const addListener = vi.spyOn(window, 'addEventListener')
    const removeListener = vi.spyOn(window, 'removeEventListener')
    const chooser = defineComponent({
      components: { AppSelect },
      setup: () => ({ options }),
      template: '<AppSelect model-value="a" :options="options" />',
    })
    const other = defineComponent({ template: '<p>Tab lain</p>' })
    const harness = defineComponent({
      props: { showChooser: Boolean },
      setup: () => ({ chooser, other }),
      template: '<KeepAlive><component :is="showChooser ? chooser : other" /></KeepAlive>',
    })
    const wrapper = mount(harness, { props: { showChooser: true }, attachTo: document.body })
    try {
      for (let i = 0; i < 4; i += 1) {
        await wrapper.get('button').trigger('click')
        expect(document.body.querySelector('[role="option"]')).not.toBeNull()
        await wrapper.setProps({ showChooser: false })
        expect(document.body.querySelector('[role="option"]')).toBeNull()
        await wrapper.setProps({ showChooser: true })
      }
      const handlers = addListener.mock.calls.filter(([name, , capture]) => String(name) === 'scroll' && capture === true)
      expect(handlers).toHaveLength(4)
      for (const call of handlers) expect(removeListener).toHaveBeenCalledWith(...call)
    } finally {
      wrapper.unmount()
      addListener.mockRestore()
      removeListener.mockRestore()
    }
  })
})
