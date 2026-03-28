/**
 * Backend API client for public frontend.
 * Base URL: VITE_API_URL (e.g. http://localhost:8000)
 */

const BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

function getToken() {
  return sessionStorage.getItem('accessToken')
}

function setToken(access, refresh) {
  if (access) sessionStorage.setItem('accessToken', access)
  if (refresh) sessionStorage.setItem('refreshToken', refresh)
}

function clearToken() {
  sessionStorage.removeItem('accessToken')
  sessionStorage.removeItem('refreshToken')
}

async function request(path, options = {}) {
  const url = `${BASE_URL}/api/${path}`
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(url, { ...options, headers })
  if (res.status === 401) clearToken()
  if (!res.ok) {
    const err = new Error(res.statusText)
    err.status = res.status
    try {
      err.body = await res.json()
    } catch {
      err.body = { detail: await res.text() }
    }
    throw err
  }
  const contentType = res.headers.get('content-type')
  if (contentType && contentType.includes('application/json')) return res.json()
  return res
}

export const api = {
  getToken,
  setToken,
  clearToken,

  /** GET /api/statistik-desa -> [{ desa, kecamatan, total_ppks, kategori: {} }] */
  getStatistikDesa() {
    return request('statistik-desa')
  },

  /** POST /api/auth/login -> { access, refresh, user } */
  async login(nip, password) {
    const data = await request('auth/login', {
      method: 'POST',
      body: JSON.stringify({ nip, password }),
    })
    setToken(data.access, data.refresh)
    return data
  },

  /** GET /api/ppks-by-desa?desa=&page= (JWT required) */
  getPPKSByDesa(params = {}) {
    const q = new URLSearchParams()
    if (params.desa) q.set('desa', params.desa)
    if (params.page) q.set('page', params.page)
    const query = q.toString()
    return request(`ppks-by-desa${query ? `?${query}` : ''}`)
  },
}