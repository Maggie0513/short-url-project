import { beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'
import { createShortUrl } from './urlApi.js'

vi.mock('axios', () => ({
  default: {
    post: vi.fn(),
    patch: vi.fn(),
  },
}))

describe('createShortUrl', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('posts the original URL and returns the created record', async () => {
    const createdUrl = {
      id: 1,
      originalUrl: 'https://example.com/articles/1',
      shortCode: 'Ab12_cd3',
    }
    axios.post.mockResolvedValue({ data: createdUrl })

    await expect(
      createShortUrl('https://example.com/articles/1'),
    ).resolves.toEqual(createdUrl)
    expect(axios.post).toHaveBeenCalledWith('/api/urls', {
      originalUrl: 'https://example.com/articles/1',
    })
  })

  it('posts a non-empty password with the original URL', async () => {
    axios.post.mockResolvedValue({
      data: {
        id: 1,
        originalUrl: 'https://example.com',
        shortCode: 'Ab12_cd3',
        passwordProtected: true,
      },
    })

    await createShortUrl('https://example.com', 'secret-123')

    expect(axios.post).toHaveBeenCalledWith('/api/urls', {
      originalUrl: 'https://example.com',
      password: 'secret-123',
    })
  })

  it('omits a blank password from the request', async () => {
    axios.post.mockResolvedValue({ data: { id: 1, originalUrl: 'https://example.com', shortCode: 'Ab12_cd3', passwordProtected: false } })

    await createShortUrl('https://example.com', '   ')

    expect(axios.post).toHaveBeenCalledWith('/api/urls', {
      originalUrl: 'https://example.com',
    })
  })

  it('rejects with the Axios error', async () => {
    const error = new Error('Network Error')
    axios.post.mockRejectedValue(error)

    await expect(createShortUrl('https://example.com')).rejects.toBe(error)
  })
})

describe('updateUrlStatus', () => {
  it('updates the enabled state for a short code', async () => {
    axios.patch.mockResolvedValue({
      data: { shortCode: 'Ab12_cd3', isEnabled: false },
    })

    const { updateUrlStatus } = await import('./urlApi.js')
    await expect(updateUrlStatus('Ab12_cd3', false)).resolves.toEqual({
      shortCode: 'Ab12_cd3',
      isEnabled: false,
    })
    expect(axios.patch).toHaveBeenCalledWith('/api/urls/Ab12_cd3', {
      isEnabled: false,
    })
  })
})
