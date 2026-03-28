import bgDinsos from '../assets/bg-dinsos.jpeg'
import { useLocation, useNavigate } from "react-router-dom"
import { useEffect, useState } from "react"
import * as XLSX from "xlsx"
import { api } from '../api'

export default function DataWarga() {
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const desa = params.get("desa")
  const [search, setSearch] = useState("")
  const navigate = useNavigate()
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    const token = api.getToken()
    if (!token) {
      navigate(`/login?desa=${encodeURIComponent(desa || '')}`)
      return
    }

    // Kalau desa kosong/null, stop duluan
    if (!desa) {
      setError("Parameter desa tidak ditemukan.")
      setLoading(false)
      return
    }

    let cancelled = false
    const run = async () => {
      setLoading(true)
      setError("")
      try {
        const all = []
        let page = 1
        const MAX_PAGES = 50 // safety guard biar gak infinite loop

        while (page <= MAX_PAGES) {
          const payload = await api.getPPKSByDesa({ desa, page })

          // Debug — hapus kalau sudah confirmed working
          console.log(`[DataWarga] Page ${page} response:`, payload)

          // Handle 2 kemungkinan format response:
          // 1. Array langsung  → [{ nama, nik, ... }, ...]
          // 2. DRF pagination  → { count, next, previous, results: [...] }
          const isPlainArray = Array.isArray(payload)
          const results = isPlainArray ? payload : (payload?.results ?? [])

          if (!Array.isArray(results) || results.length === 0) break

          all.push(...results)

          // Kalau plain array → tidak ada pagination, langsung stop
          if (isPlainArray) break

          // Kalau DRF pagination → cek field next
          if (!payload?.next) break

          page += 1
        }

        console.log(`[DataWarga] Total rows fetched: ${all.length}`)

        const mapped = all.map((row, idx) => ({
          id: idx + 1,
          nama: row.nama,
          nik: row.nik,
          jk: row.jenis_kelamin || '',
          kode_pmks: row.kode_pm || '',
          jenis_pmks: row.kategori || '',
          kecamatan: row.kecamatan,
          desa: row.desa,
          alamat: row.alamat || '',
        }))

        if (!cancelled) setData(mapped)
      } catch (err) {
        console.error('[DataWarga] Fetch error:', err)
        if (!cancelled) {
          if (err.status === 401) {
            navigate(`/login?desa=${encodeURIComponent(desa || '')}`)
            return
          }
          setError("Gagal mengambil data. Coba login ulang.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    run()
    return () => { cancelled = true }
  }, [desa, navigate])

  // Filter hanya berdasarkan search — tidak perlu filter desa lagi
  // karena API sudah filter by desa
  const filtered = data.filter(d =>
    d.nama.toLowerCase().includes(search.toLowerCase()) ||
    d.nik.includes(search) ||
    d.alamat.toLowerCase().includes(search.toLowerCase()) ||
    d.jenis_pmks.toLowerCase().includes(search.toLowerCase())
  )

  const downloadExcel = () => {
    const worksheetData = filtered.map((d) => ({
      ID: d.id, Nama: d.nama, NIK: d.nik,
      "Jenis Kelamin": d.jk, "Kode PMKS": d.kode_pmks,
      "Jenis PMKS": d.jenis_pmks, Kecamatan: d.kecamatan,
      Desa: d.desa, Alamat: d.alamat
    }))
    const ws = XLSX.utils.json_to_sheet(worksheetData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Data Warga")
    XLSX.writeFile(wb, `data_warga_${desa || "semua"}.xlsx`)
  }

  return (
    <section className="datawarga-section" style={{ paddingTop: '88px' }}>
      <div className="datawarga-bg" style={{ backgroundImage: `url(${bgDinsos})` }} />
      <div className="datawarga-overlay" />

      <div className="datawarga-content">
        <h2 className="datawarga-title">Data Warga Desa {desa}</h2>

        <div className="datawarga-toolbar">
          <input
            type="text"
            placeholder="Cari..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="datawarga-search"
          />
          <button onClick={downloadExcel} className="modal-warga-download-btn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </button>
        </div>

        {loading && <p>Memuat data...</p>}
        {error && <p style={{ color: '#ff6b6b' }}>{error}</p>}
        {!loading && !error && filtered.length === 0 && <p>Tidak ada data ditemukan.</p>}

        <div className="datawarga-table-wrap">
          <table className="datawarga-table">
            <thead>
              <tr>
                {['ID','Nama','NIK','Jenis Kelamin','Kode PMKS','Jenis PMKS','Kecamatan','Desa','Alamat'].map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id}>
                  <td>{d.id}</td>
                  <td>{d.nama}</td>
                  <td>{d.nik}</td>
                  <td>{d.jk}</td>
                  <td>{d.kode_pmks}</td>
                  <td>{d.jenis_pmks}</td>
                  <td>{d.kecamatan}</td>
                  <td>{d.desa}</td>
                  <td>{d.alamat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}