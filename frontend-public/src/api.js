/**
 * Backend API client for public frontend (no auth).
 * Base URL: VITE_API_URL (e.g. http://localhost:8000)
 */

const BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

/** GET /api/statistik-desa -> [{ desa, kecamatan, total_ppks, kategori: {} }] */
export async function getStatistikDesa() {
  const res = await fetch(`${BASE_URL}/api/statistik-desa`)
  if (!res.ok) throw new Error(res.statusText)
  return res.json()
}
