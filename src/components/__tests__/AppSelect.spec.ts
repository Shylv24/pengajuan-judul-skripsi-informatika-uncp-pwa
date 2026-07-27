import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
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
})
