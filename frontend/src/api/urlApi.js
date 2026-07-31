import axios from 'axios'

export async function createShortUrl(originalUrl, password) {
  const payload = { originalUrl }

  if (typeof password === 'string' && password.trim()) {
    payload.password = password
  }

  const response = await axios.post('/api/urls', payload)

  return response.data
}

export async function updateUrlStatus(shortCode, isEnabled) {
  const response = await axios.patch(`/api/urls/${shortCode}`, { isEnabled })

  return response.data
}
