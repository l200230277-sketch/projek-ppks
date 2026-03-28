import { useEffect, useRef, useState } from 'react'
import heroBackground from '../assets/bg-dinsos.jpeg'
import { api } from '../api'

function formatTanggal(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${String(d.getDate()).padStart(2,'0')}-${String(d.getMonth()+1).padStart(2,'0')}-${d.getFullYear()}`
}

export default function KelolaPPKSPage() {
  const fileInputRef = useRef(null)
  const [docs, setDocs] = useState([])
  const [search, setSearch] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)

  const loadHistory = async () => {
    const all = []
    let page = 1
    for (;;) {
      const payload = await api.getUploadHistory({ page })
      const results = payload?.results ?? payload
      if (Array.isArray(results)) all.push(...results)
      if (!payload?.next) break
      page += 1
    }
    setDocs(all.map((h) => ({
      id:          h.id,
      nama:        h.file_name,
      ukuran:      h.total_rows ? `${h.total_rows.toLocaleString('id-ID')} rows` : '-',
      terakhir:    formatTanggal(h.uploaded_at),
      uploader:    h.uploaded_by_nama ?? 'Unknown',   
      email:       h.uploaded_by_nip  ?? '-',         
      avatar:      h.uploaded_by_nama
                    ? h.uploaded_by_nama.slice(0, 2).toUpperCase()
                    : '??',
      avatarColor: h.status === 'failed' ? '#9d0808' : '#27ae60',
      status:      h.status,
    })))
  }

  useEffect(() => { loadHistory().catch(() => setDocs([])) }, [])

  const handleFile = async (file) => {
    if (!file) return
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
    if (!['.xls', '.xlsx'].includes(ext)) {
      alert('Hanya file .xls atau .xlsx yang diperbolehkan.')
      return
    }
    setUploading(true)
    try {
      const result = await api.uploadExcel(file)
      alert(`Impor berhasil: ${result.created ?? 0} data baru, ${result.relations ?? 0} relasi kategori.`)
      await loadHistory()
    } catch (err) {
      const msg = err.body?.error || err.body?.detail || err.message || 'Gagal mengunggah file.'
      alert(msg)
      await loadHistory()
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDownload = async (doc) => {
    try {
      const blob = await api.downloadFile(doc.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = doc.nama
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch {
      alert('Gagal mendownload file. File mungkin tidak tersedia.')
    }
  }

  const handleDelete = (id) => {
    if (!confirm('Hapus dokumen ini?')) return
    api.deleteUploadHistory(id)
      .then(() => setDocs((prev) => prev.filter((d) => d.id !== id)))
      .catch((err) => {
        const msg = err.body?.error || err.body?.detail || err.message || 'Gagal menghapus.'
        alert(`Gagal menghapus: ${msg}`)
      })
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    handleFile(e.dataTransfer.files[0])
  }

  const filtered = docs.filter((d) => d.nama.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="kelola-page" style={{ backgroundImage: `url(${heroBackground})` }}>
      <div className="kelola-overlay" />
      <div className="kelola-heading"><h1>Kelola PPKS</h1></div>

      <div className="kelola-container">
        <div className="kelola-glass-card">

          <div
            className={`kelola-upload-area${dragOver ? ' drag-over' : ''}${uploading ? ' uploading' : ''}`}
            onClick={() => !uploading && fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <div className="kelola-upload-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#113371" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <line x1="9" y1="15" x2="15" y2="15" />
              </svg>
            </div>
            <p className="kelola-upload-label">
              {uploading
                ? <strong>Sedang mengunggah...</strong>
                : <><strong>Klik disini</strong> untuk unggah dokumen data PPKS</>
              }
            </p>
            <p className="kelola-upload-hint">format Excel .xls/.xlsx</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xls,.xlsx"
              style={{ display: 'none' }}
              onChange={(e) => handleFile(e.target.files[0])}
            />
          </div>

          <div className="kelola-table-card">
            <div className="kelola-table-header">
              <div className="kelola-table-title">
                <span>Data PPKS</span>
                <span className="kelola-table-badge">{docs.length} Dokumen</span>
              </div>
              <div className="kelola-search-box">
                <input
                  type="text"
                  placeholder="Cari..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>
            </div>

            <div className="kelola-table-scroll">
              <table className="kelola-table">
                <colgroup>
                  <col style={{ width: '220px' }} />
                  <col style={{ width: '100px' }} />
                  <col style={{ width: '150px' }} />
                  <col style={{ width: '230px' }} />
                  <col style={{ width: '100px' }} />
                </colgroup>
                <thead>
                  <tr>
                    {['Nama Dokumen','Ukuran','Terakhir Perbarui','Diunggah oleh','Aksi'].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr><td colSpan={5} className="kelola-table-empty">Tidak ada dokumen ditemukan.</td></tr>
                  ) : filtered.map((doc, i) => (
                    <tr key={doc.id} style={{ borderBottom: i < filtered.length - 1 ? '1px solid rgba(255,255,255,0.08)' : 'none' }}>
                      <td className="col-name">{doc.nama}</td>
                      <td>{doc.ukuran}</td>
                      <td>{doc.terakhir}</td>
                      <td className="col-uploader">
                        <div className="kelola-uploader-cell">
                          <div className="kelola-avatar" style={{ background: doc.avatarColor }}>{doc.avatar}</div>
                          <div>
                            <div className="kelola-uploader-name">{doc.uploader}</div>
                            <div className="kelola-uploader-email">{doc.email}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="kelola-action-cell">
                          <button className="kelola-btn-delete" onClick={() => handleDelete(doc.id)}>hapus</button>
                          <button className="kelola-btn-download" onClick={() => handleDownload(doc)} aria-label="Download">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="7 10 12 15 17 10" />
                              <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}