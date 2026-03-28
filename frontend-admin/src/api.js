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

  async login(nip, password) {
    const data = await request('auth/login', {
      method: 'POST',
      body: JSON.stringify({ nip, password }),  
    })
    setToken(data.access, data.refresh)
    return data
  },

  async getPPKS(params = {}) {
    const q = new URLSearchParams()
    if (params.search) q.set('search', params.search)
    if (params.desa) q.set('desa', params.desa)
    if (params.page) q.set('page', params.page)
    const query = q.toString()
    return request(`ppks${query ? `?${query}` : ''}`)
  },

  async getStatistikDesa() {
    return request('statistik-desa')
  },

  async getStatistikKecamatan() {
    return request('statistik-kecamatan')
  },

  async getPPKSByDesa(params = {}) {
    const q = new URLSearchParams()
    if (params.desa) q.set('desa', params.desa)
    if (params.page) q.set('page', params.page)
    const query = q.toString()
    return request(`ppks-by-desa${query ? `?${query}` : ''}`)
  },

  async getUploadHistory(params = {}) {
    const q = new URLSearchParams()
    if (params.page) q.set('page', params.page)
    const query = q.toString()
    return request(`upload-history${query ? `?${query}` : ''}`)
  },

  async updateUploadHistory(id, patch) {
    return request(`upload-history/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch || {}),
    })
  },

  async deleteUploadHistory(id) {
    return request(`upload-history/${id}`, { method: 'DELETE' })
  },

  async uploadExcel(file) {
    const formData = new FormData()
    formData.append('file', file)
    const token = getToken()
    const res = await fetch(`${BASE_URL}/api/upload-excel`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    })
    if (!res.ok) {
      const err = new Error(res.statusText)
      err.status = res.status
      try { err.body = await res.json() }
      catch { err.body = { error: await res.text() } }
      throw err
    }
    return res.json()
  },

  async downloadFile(id) {
    const token = getToken()
    const res = await fetch(`${BASE_URL}/api/download-file/${id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!res.ok) {
      const err = new Error(res.statusText)
      err.status = res.status
      try { err.body = await res.json() }
      catch { err.body = { error: await res.text() } }
      throw err
    }
    return res.blob()
  },

  async downloadRekap(desa) {
    const q = desa ? `?desa=${encodeURIComponent(desa)}` : ''
    const token = getToken()
    const res = await fetch(`${BASE_URL}/api/download-rekap${q}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!res.ok) throw new Error(res.statusText)
    return res.blob()
  },
}