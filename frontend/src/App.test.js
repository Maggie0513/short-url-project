// @vitest-environment jsdom

import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.vue'
import { createShortUrl } from './api/urlApi.js'

vi.mock('./api/urlApi.js', () => ({
  createShortUrl: vi.fn(),
}))

function deferred() {
  let resolve
  let reject
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })

  return { promise, resolve, reject }
}

describe('App URL creation form', () => {
  let clipboardWrite

  beforeEach(() => {
    vi.clearAllMocks()
    clipboardWrite = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: clipboardWrite,
      },
    })
    createShortUrl.mockResolvedValue({
      id: 1,
      originalUrl: 'https://example.com',
      shortCode: 'Ab12_cd3',
    })
  })

  it('rejects an empty destination URL without calling the API', async () => {
    const wrapper = mount(App)
    await wrapper.get('#destination-url').setValue('   ')

    await wrapper.get('form').trigger('submit')

    expect(wrapper.text()).toContain('請輸入網址')
    expect(createShortUrl).not.toHaveBeenCalled()
  })

  it.each(['not a url', 'ftp://example.com/file'])(
    'rejects invalid destination URL %s without calling the API',
    async (invalidUrl) => {
      const wrapper = mount(App)
      await wrapper.get('#destination-url').setValue(invalidUrl)

      await wrapper.get('form').trigger('submit')

      expect(wrapper.text()).toContain('請輸入有效的 HTTP 或 HTTPS 網址')
      expect(createShortUrl).not.toHaveBeenCalled()
    },
  )

  it('submits a trimmed destination URL from the create button', async () => {
    const wrapper = mount(App)
    await wrapper
      .get('#destination-url')
      .setValue('  https://example.com/articles/1  ')

    expect(wrapper.get('button[type="submit"]').text()).toBe('建立短網址')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(createShortUrl).toHaveBeenCalledTimes(1)
    expect(createShortUrl).toHaveBeenCalledWith(
      'https://example.com/articles/1',
    )
  })

  it('submits the destination URL when Enter is pressed', async () => {
    const wrapper = mount(App)
    const input = wrapper.get('#destination-url')
    await input.setValue('https://example.com/articles/1')

    await input.trigger('keydown.enter')
    await flushPromises()

    expect(createShortUrl).toHaveBeenCalledTimes(1)
  })

  it('submits the password when password protection is entered', async () => {
    const wrapper = mount(App)
    await wrapper.get('#destination-url').setValue('https://example.com/private')
    await wrapper.get('#password').setValue('secret-123')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(createShortUrl).toHaveBeenCalledWith(
      'https://example.com/private',
      'secret-123',
    )
  })

  it('disables submission and prevents duplicate requests while loading', async () => {
    const request = deferred()
    createShortUrl.mockReturnValue(request.promise)
    const wrapper = mount(App)
    const input = wrapper.get('#destination-url')
    await input.setValue('https://example.com/articles/1')

    await wrapper.get('form').trigger('submit')

    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBe('')
    await wrapper.get('form').trigger('submit')
    await input.trigger('keydown.enter')
    expect(createShortUrl).toHaveBeenCalledTimes(1)

    request.resolve({
      id: 1,
      originalUrl: 'https://example.com/articles/1',
      shortCode: 'Ab12_cd3',
    })
    await flushPromises()
  })

  it('displays the returned original URL and a same-origin short URL', async () => {
    createShortUrl.mockResolvedValue({
      id: 1,
      originalUrl: 'https://example.com/articles/1',
      shortCode: 'Ab12_cd3',
    })
    const wrapper = mount(App)
    await wrapper
      .get('#destination-url')
      .setValue('https://example.com/articles/1')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const originalUrl = wrapper.get('[data-testid="created-original-url"]')
    expect(originalUrl.text()).toBe('https://example.com/articles/1')
    expect(originalUrl.attributes('href')).toBe(
      'https://example.com/articles/1',
    )

    const shortUrl = wrapper.get('#short-url')
    expect(shortUrl.attributes('readonly')).toBe('')
    expect(shortUrl.element.value).toBe(
      new URL('/Ab12_cd3', window.location.origin).href,
    )
  })

  it('displays a non-empty backend error message', async () => {
    createShortUrl.mockRejectedValue({
      response: {
        data: {
          message: '網址無法連線，或回應狀態不是 200 到 399',
        },
      },
    })
    const wrapper = mount(App)
    await wrapper.get('#destination-url').setValue('https://example.com')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain(
      '網址無法連線，或回應狀態不是 200 到 399',
    )
    expect(wrapper.get('#short-url').element.value).toBe('')
  })

  it('displays the fallback message when the API error has no message', async () => {
    createShortUrl.mockRejectedValue(new Error('Network Error'))
    const wrapper = mount(App)
    await wrapper.get('#destination-url').setValue('https://example.com')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('建立短網址失敗，請稍後再試')
  })

  it('displays a connection message when the backend does not respond', async () => {
    createShortUrl.mockRejectedValue({ request: {} })
    const wrapper = mount(App)
    await wrapper.get('#destination-url').setValue('https://example.com')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('無法連線到後端服務，請確認後端已啟動')
  })

  it('uses plain text controls without SVG icons', () => {
    const wrapper = mount(App)

    expect(wrapper.findAll('svg')).toHaveLength(0)
  })

  it('clears a previous error when a new valid request starts', async () => {
    const request = deferred()
    createShortUrl.mockReturnValue(request.promise)
    const wrapper = mount(App)
    const input = wrapper.get('#destination-url')
    await input.setValue('not a url')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.text()).toContain('請輸入有效的 HTTP 或 HTTPS 網址')

    await input.setValue('https://example.com')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.text()).not.toContain('請輸入有效的 HTTP 或 HTTPS 網址')
    request.resolve({
      id: 1,
      originalUrl: 'https://example.com',
      shortCode: 'Ab12_cd3',
    })
    await flushPromises()
  })

  it('disables copying before a short URL is created', () => {
    const wrapper = mount(App)

    expect(
      wrapper.get('button[aria-label="複製短網址"]').attributes('disabled'),
    ).toBe('')
  })

  it('copies the complete short URL and reports success', async () => {
    const wrapper = mount(App)
    await wrapper.get('#destination-url').setValue('https://example.com')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const expectedShortUrl = new URL(
      '/Ab12_cd3',
      window.location.origin,
    ).href
    await wrapper.get('button[aria-label="複製短網址"]').trigger('click')
    await flushPromises()

    expect(clipboardWrite).toHaveBeenCalledWith(expectedShortUrl)
    expect(wrapper.text()).toContain('已複製短網址')
  })

  it('reports a clipboard failure without removing the result', async () => {
    clipboardWrite.mockRejectedValue(new Error('Clipboard unavailable'))
    const wrapper = mount(App)
    await wrapper.get('#destination-url').setValue('https://example.com')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    const shortUrl = wrapper.get('#short-url').element.value

    await wrapper.get('button[aria-label="複製短網址"]').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('無法複製短網址，請手動複製')
    expect(wrapper.get('#short-url').element.value).toBe(shortUrl)
    expect(
      wrapper.get('[data-testid="created-original-url"]').text(),
    ).toBe('https://example.com')
  })

  it('clears copy feedback when a new submission starts', async () => {
    const wrapper = mount(App)
    const input = wrapper.get('#destination-url')
    await input.setValue('https://example.com')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('button[aria-label="複製短網址"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('已複製短網址')

    await input.setValue('https://example.org')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.text()).not.toContain('已複製短網址')
  })
})
