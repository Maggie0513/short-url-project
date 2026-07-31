import { describe, expect, it } from 'vitest'
import viteConfig from './vite.config.js'

describe('Vite backend proxy', () => {
  it('proxies API and exact short-code paths to the backend', () => {
    expect(viteConfig.server.proxy).toMatchObject({
      '/api': {
        target: 'http://localhost:3000',
      },
      '^/[A-Za-z0-9_-]{8}$': {
        target: 'http://localhost:3000',
      },
      '^/[A-Za-z0-9_-]{8}/unlock$': {
        target: 'http://localhost:3000',
      },
    })
  })
})
