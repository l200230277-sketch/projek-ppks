import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet'
import { useEffect, useState, useRef, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import * as XLSX from 'xlsx'
import heroBackground from '../assets/bg-dinsos.jpeg'
import { api } from '../api'

const BOYOLALI_CENTER = [-7.5299, 110.5955]

function ModalDataWarga({ desa, onClose }) {
  const [search, setSearch] = useState('')
  const [data, setData] = useState([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let cancelled = false
    api.getPPKS({ desa: desa || undefined }).then((payload) => {
      if (cancelled) return
      const results = payload.results ?? payload
      setData(Array.isArray(results) ? results : [])
    }).catch(() => setData([])).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [desa])

  const filtered = data
    .filter(d => !desa || d.desa.toLowerCase() === desa.toLowerCase())
    .filter(d =>
      d.nama.toLowerCase().includes(search.toLowerCase()) ||
      d.nik.includes(search) ||
      d.alamat.toLowerCase().includes(search.toLowerCase()) ||
      d.jenis_pmks.toLowerCase().includes(search.toLowerCase())
    )

  const downloadExcel = () => {
    const worksheetData = filtered.map((d) => ({
      ID: d.id,
      Nama: d.nama,
      NIK: d.nik,
      'Jenis Kelamin': d.jk,
      'Kode PMKS': d.kode_pmks,
      'Jenis PMKS': d.jenis_pmks,
      Kecamatan: d.kecamatan,
      Desa: d.desa,
      Alamat: d.alamat,
    }))
    const worksheet = XLSX.utils.json_to_sheet(worksheetData)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Data Warga')
    XLSX.writeFile(workbook, `data_warga_${desa || 'semua'}.xlsx`)
  }

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '5px 40px',
      }}
    >
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: `url(${heroBackground})`,
        backgroundSize: 'cover', backgroundPosition: 'center',
        filter: 'blur(4px)', transform: 'scale(1.1)', zIndex: 0,
      }} />
      <div style={{
        position: 'absolute', inset: 0,
        background: 'rgba(0,0,0,0.4)', zIndex: 1,
      }} />
      <div style={{
        position: 'relative', zIndex: 2,
        color: '#fbfeff', textAlign: 'center',
        width: '100%', maxWidth: '1100px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '4px' }}>
          <button
            onClick={onClose}
            style={{
              background: '#182229', color: '#fff', border: 'none',
              borderRadius: '6px', padding: '6px 14px', cursor: 'pointer',
              fontSize: '0.9rem', fontWeight: 600,
            }}
          >✕ Tutup</button>
        </div>
        <h2 style={{ position: 'relative', top: '0px', marginBottom: '12px' }}>
          Data Warga Desa {desa}
        </h2>
        {loading && (
          <p style={{ position: 'relative', marginBottom: '12px' }}>Memuat data...</p>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px', gap: '10px' }}>
          <input
            type="text"
            placeholder="Cari...."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              padding: '10px', borderRadius: '6px', border: 'none', outline: 'none',
              width: '230px', maxWidth: '100%',
              backgroundColor: '#182229', color: '#fff',
            }}
          />
          <button
            onClick={downloadExcel}
            style={{
              padding: '10px', background: '#182229', color: 'white',
              border: 'none', borderRadius: '6px', cursor: 'pointer',
            }}
          >Download</button>
        </div>
        <div style={{
          maxHeight: '500px', overflowY: 'auto', overflowX: 'auto',
          marginTop: '10px', borderRadius: '8px',
        }}>
          <table style={{
            width: '100%', color: 'black', borderCollapse: 'collapse',
            boxShadow: '0 2px 8px rgba(0,0,0,0.2)', fontSize: '12px',
          }}>
            <thead style={{
              background: '#6f7578', color: 'white',
              position: 'sticky', top: 0, borderTop: '2px solid #555',
            }}>
              <tr>
                {['ID','Nama','NIK','Jenis Kelamin','Kode PMKS','Jenis PMKS','Kecamatan','Desa','Alamat'].map(h => (
                  <th key={h} style={{ border: '1px solid #555', padding: '8px', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody style={{ background: '#acb0b3' }}>
              {filtered.length === 0 ? (
                <tr><td colSpan="9" style={{ padding: '1.5rem', textAlign: 'center', color: '#333' }}>Data tidak ditemukan.</td></tr>
              ) : filtered.map((d, i) => (
                <tr
                  key={d.id}
                  onMouseEnter={(e) => e.currentTarget.style.background = '#9aa0a3'}
                  onMouseLeave={(e) => e.currentTarget.style.background = '#acb0b3'}
                >
                  <td style={{ border: '1px solid #555', padding: '8px' }}>{i + 1}</td>
                  <td style={{ border: '1px solid #555', padding: '8px' }}>{d.nama}</td>
                  <td style={{ border: '1px solid #555', padding: '8px' }}>{d.nik}</td>
                  <td style={{ border: '1px solid #555', padding: '8px' }}>{d.jk}</td>
                  <td style={{ border: '1px solid #555', padding: '8px' }}>{d.kode_pmks}</td>
                  <td style={{ border: '1px solid #555', padding: '8px' }}>{d.jenis_pmks}</td>
                  <td style={{ border: '1px solid #555', padding: '8px' }}>{d.kecamatan}</td>
                  <td style={{ border: '1px solid #555', padding: '8px' }}>{d.desa}</td>
                  <td style={{ border: '1px solid #555', padding: '8px' }}>{d.alamat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function FlyAndPopup({ desaGeojson, desaTarget, jumlahPPKSByDesaRef, onHighlight, onJumlahClick }) {
  const map = useMap()
  useEffect(() => {
    if (!desaGeojson || !desaTarget) return
    const feature = desaGeojson.features.find((f) =>
      (f.properties?.NAME_4 || '').toLowerCase() === desaTarget.toLowerCase()
    )
    if (!feature) return
    const layer = L.geoJSON(feature)
    const bounds = layer.getBounds()
    const center = bounds.getCenter()
    map.flyToBounds(bounds, { duration: 1.5, padding: [40, 40] })
    setTimeout(() => {
      const namaDesa = feature.properties?.NAME_4 || 'Desa'
      const kecamatan = feature.properties?.NAME_3 || 'Kecamatan'
      const jumlah = jumlahPPKSByDesaRef.current[namaDesa.toLowerCase()] ?? 0
      L.popup()
        .setLatLng(center)
        .setContent(`
          <strong>Desa:</strong> ${namaDesa}<br/>
          <strong>Kecamatan:</strong> ${kecamatan}<br/>
          <strong>Jumlah PPKS:</strong>
          <span class="jumlah-link"
            style="color:#0c6624;font-weight:bold;cursor:pointer;text-decoration:underline;">
            ${jumlah} orang
          </span>
        `)
        .openOn(map)
      onHighlight(feature)
      setTimeout(() => {
        const btn = document.querySelector('.jumlah-link')
        if (btn) {
          btn.onclick = () => {
            map.closePopup()
            onJumlahClick(namaDesa)
          }
        }
      }, 300)
    }, 1800)
  }, [desaTarget, desaGeojson, map, jumlahPPKSByDesaRef, onHighlight, onJumlahClick])
  return null
}

function HighlightLayer({ feature, onLayerReady }) {
  const map = useMap()
  useEffect(() => {
    if (!feature) return
    const layer = L.geoJSON(feature, {
      style: { color: '#facc15', weight: 3.5, fillColor: '#facc15', fillOpacity: 0.25, dashArray: '6 4' },
    }).addTo(map)
    onLayerReady(layer)
    return () => { map.removeLayer(layer) }
  }, [feature, map, onLayerReady])
  return null
}

function FlyToSearch({ data, searchTerm }) {
  const map = useMap()
  useEffect(() => {
    if (!data || !searchTerm) return
    const filtered = data.features.filter((f) => {
      const nama = f.properties?.NAME_4 || f.properties?.NAME_3 || f.properties?.name || ''
      return nama.toLowerCase().includes(searchTerm.toLowerCase())
    })
    if (filtered.length > 0) {
      const layer = L.geoJSON({ type: 'FeatureCollection', features: filtered })
      map.flyToBounds(layer.getBounds(), { duration: 1.5, padding: [20, 20] })
    }
  }, [data, searchTerm, map])
  return null
}

function GeoJSONWithClick({ data, jumlahPPKSByDesaRef, onFeatureClick, getColor, maxPPKS }) {
  const map = useMap()
  return (
    <GeoJSON
      key={data?.features?.length}
      data={data}
      style={(feature) => {
        const namaDesa = feature.properties?.NAME_4?.toLowerCase() || ''
        const jumlah = jumlahPPKSByDesaRef.current[namaDesa] || 0
        return {
          color: '#0c6624',
          weight: 1.5,
          fillColor: getColor(jumlah, maxPPKS),
          fillOpacity: 0.7,
        }
      }}
      onEachFeature={(_feature, layer) => {
        const namaDesa = _feature.properties?.NAME_4 || 'Desa'
        const kecamatan = _feature.properties?.NAME_3 || 'Kecamatan'
        layer.bindTooltip(
          `<span style="font-size:0.8rem"><strong>${namaDesa}</strong><br/>Kec. ${kecamatan}</span>`,
          { sticky: true, direction: 'top', offset: [0, -4] }
        )
        layer.on('mouseover', () => { layer.setStyle({ weight: 2.5, fillOpacity: 0.8 }); layer.bringToFront() })
        layer.on('mouseout', () => { layer.setStyle({ weight: 1.5, fillOpacity: 0.6 }) })
        layer.on('click', () => { onFeatureClick(_feature, map, jumlahPPKSByDesaRef) })
      }}
    />
  )
}

function PPKSMapPage() {
  const [desaGeojson, setDesaGeojson] = useState(null)
  const [statistikDesa, setStatistikDesa] = useState([])
  const [searchKec, setSearchKec] = useState('')
  const [desaTarget, setDesaTarget] = useState(null)
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [highlightFeature, setHighlightFeature] = useState(null)
  const [isMobile, setIsMobile] = useState(window.innerWidth < 900)
  const [selectedKecamatan, setSelectedKecamatan] = useState(null)
  const [modalDesaWarga, setModalDesaWarga] = useState(null)
  const navigate = useNavigate()

  const jumlahPPKSByDesaRef = useRef({})

  const { jumlahPPKSByDesa, jumlahPPKSByKecamatan, dataPPKSDetail, totalPPKS, jenisPPKSList } = useMemo(() => {
    const byDesa = {}
    const byKec = {}
    const detail = {}
    const kategoriSet = new Set()

    statistikDesa.forEach((row) => {
      const d = (row.desa || '').trim().toLowerCase()
      const k = (row.kecamatan || '').trim().toLowerCase()

      if (d) byDesa[d] = (byDesa[d] || 0) + (row.total_ppks || 0)
      if (k) byKec[k] = (byKec[k] || 0) + (row.total_ppks || 0)

      if (k && row.kategori) {
        if (!detail[k]) detail[k] = {}
        Object.entries(row.kategori).forEach(([nama, cnt]) => {
          detail[k][nama] = (detail[k][nama] || 0) + cnt
          kategoriSet.add(nama)
        })
      }
    })

    return {
      jumlahPPKSByDesa: byDesa,
      jumlahPPKSByKecamatan: byKec,
      dataPPKSDetail: detail,
      totalPPKS: Object.values(byKec).reduce((a, b) => a + b, 0),
      jenisPPKSList: [...kategoriSet].sort(),
    }
  }, [statistikDesa])

  // ✅ FIX: maxPPKS dihitung dari jumlahPPKSByDesa (state/memo), bukan dari ref
  const maxPPKS = useMemo(() => {
    const values = Object.values(jumlahPPKSByDesa)
    return values.length > 0 ? Math.max(...values, 1) : 1
  }, [jumlahPPKSByDesa])

  useEffect(() => {
    jumlahPPKSByDesaRef.current = jumlahPPKSByDesa
  }, [jumlahPPKSByDesa])

  const highlightLayerRef = useRef(null)
  const location = useLocation()
  const queryParams = new URLSearchParams(location.search)
  const searchTerm = (queryParams.get('search') || '').trim()
  const mapRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    api.getStatistikDesa().then(setStatistikDesa).catch(() => setStatistikDesa([]))
  }, [])

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 900)
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    const loadGeojson = async () => {
      try {
        let res = await fetch('/boyolali-desa.geojson')
        if (!res.ok) res = await fetch('/data/boyolali-desa.geojson')
        const data = await res.json()
        setDesaGeojson(data)
      } catch (err) {
        console.error('Gagal memuat GeoJSON:', err)
        setDesaGeojson(null)
      }
    }
    loadGeojson()
  }, [])

  useEffect(() => {
    if (!desaGeojson || !mapRef.current) return
    const geoLayer = L.geoJSON(desaGeojson)
    mapRef.current.fitBounds(geoLayer.getBounds())
  }, [desaGeojson])

  const kecamatanDariGeoJSON = desaGeojson
    ? Array.from(new Set(desaGeojson.features.map(f => f.properties?.NAME_3)))
    : []

  const desaDariGeoJSON = desaGeojson
    ? desaGeojson.features
        .map(f => ({ nama: f.properties?.NAME_4 || '', kecamatan: f.properties?.NAME_3 || '' }))
        .filter(d => d.nama)
    : []

  const handleFeatureClick = (feature, map, ppksByDesaRef) => {
    const namaDesa = feature.properties?.NAME_4 || 'Desa'
    const kecamatan = feature.properties?.NAME_3 || 'Kecamatan'
    const jumlah = ppksByDesaRef.current[namaDesa.toLowerCase()] ?? 0

    setHighlightFeature(feature)
    setSearchKec(namaDesa)
    setDesaTarget(null)
    setSuggestions([])
    setShowSuggestions(false)

    const geoLayer = L.geoJSON(feature)
    const bounds = geoLayer.getBounds()
    const center = bounds.getCenter()
    map.flyToBounds(bounds, { duration: 1.2, padding: [40, 40] })

    setTimeout(() => {
      L.popup()
        .setLatLng(center)
        .setContent(`
          <strong>Desa:</strong> ${namaDesa}<br/>
          <strong>Kecamatan:</strong> ${kecamatan}<br/>
          <strong>Jumlah PPKS:</strong>
          <span class="jumlah-link"
            style="color:#0c6624;font-weight:bold;cursor:pointer;text-decoration:underline;">
            ${jumlah} orang
          </span>
        `)
        .openOn(map)
      setTimeout(() => {
        const btn = document.querySelector('.jumlah-link')
        if (btn) {
          btn.onclick = () => {
            map.closePopup()
            navigate(`/data-warga?desa=${encodeURIComponent(namaDesa)}`)
          }
        }
      }, 100)
    }, 1300)
  }

  const handleSearchChange = (e) => {
    const val = e.target.value
    setSearchKec(val)
    setDesaTarget(null)
    setHighlightFeature(null)
    if (!val.trim()) { setSuggestions([]); setShowSuggestions(false); return }
    const matchDesa = desaDariGeoJSON.filter(d => d.nama.toLowerCase().includes(val.toLowerCase())).slice(0, 6)
    setSuggestions(matchDesa)
    setShowSuggestions(matchDesa.length > 0)
  }

  const handleSelectDesa = (desa) => {
    setSearchKec(desa.nama)
    setDesaTarget(desa.nama)
    setHighlightFeature(null)
    setSuggestions([])
    setShowSuggestions(false)
  }

  const handleReset = () => {
    setSearchKec('')
    setDesaTarget(null)
    setHighlightFeature(null)
    setSuggestions([])
    setShowSuggestions(false)
  }

  const filteredKecamatan = kecamatanDariGeoJSON.filter(kec =>
    kec.toLowerCase().includes(searchKec.toLowerCase())
  )

  const getColor = (jumlah, max) => {
    if (!max || max <= 0) return '#4ade80'
    if (jumlah === 0) return '#25d63f'
    const ratio = jumlah / max
    if (ratio > 0.90) return '#bc1212'
    if (ratio > 0.80) return '#de3a3a'
    if (ratio > 0.70) return '#d85936'
    if (ratio > 0.60) return '#fa8015'
    if (ratio > 0.50) return '#dfa000'
    if (ratio > 0.40) return '#e7cc00'
    if (ratio > 0.30) return '#facc15'
    if (ratio > 0.20) return '#6dea00'
    if (ratio > 0.10) return '#34fa15'
    return '#4ade80'
  }

  return (
    <section
      aria-labelledby="ppks-heading"
      className={`ppksmap-section${isMobile ? ' is-mobile' : ''}`}
      style={{ backgroundImage: `url(${heroBackground})` }}
    >
      <div className="ppksmap-overlay" />

      {modalDesaWarga && (
        <ModalDataWarga
          desa={modalDesaWarga}
          onClose={() => setModalDesaWarga(null)}
        />
      )}

      {selectedKecamatan && (
        <div
          className="ppks-detail-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setSelectedKecamatan(null) }}
        >
          <div className="ppks-detail-card">
            <div className="ppks-detail-header">
              <h3>Detail PPKS Kecamatan {selectedKecamatan}</h3>
              <button onClick={() => setSelectedKecamatan(null)}>✕</button>
            </div>
            <div className="ppks-table-scroll">
              <table className="ppks-detail-table">
                <thead>
                  <tr>
                    <th>Jenis PPKS</th>
                    <th>Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  {jenisPPKSList.length === 0 ? (
                    <tr>
                      <td colSpan="2" style={{ padding: '1rem', textAlign: 'center', color: '#666' }}>
                        Memuat kategori...
                      </td>
                    </tr>
                  ) : (
                    jenisPPKSList.map((jenis, i) => (
                      <tr key={i}>
                        <td>{jenis}</td>
                        <td>{dataPPKSDetail[selectedKecamatan.toLowerCase()]?.[jenis] || 0}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <div className={`section-inner ppksmap-inner`}>
        <header className="section-header">
          <h2 id="ppks-heading" className="section-title">
            PETA SEBARAN DAFTAR PPKS KAB. BOYOLALI
          </h2>
        </header>

        <div className={`ppksmap-layout${isMobile ? ' is-mobile' : ''}`}>

          <div
            className={`ppksmap-map-card${isMobile ? ' is-mobile' : ''}`}
            style={{ position: 'relative' }}>
            <MapContainer
              center={BOYOLALI_CENTER}
              zoom={11}
              scrollWheelZoom={false}
              className={`ppksmap-leaflet${isMobile ? ' is-mobile' : ''}`}
              whenCreated={(mapInstance) => (mapRef.current = mapInstance)}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {desaGeojson && (
                <>
                  <FlyToSearch data={desaGeojson} searchTerm={searchTerm} />
                  <FlyAndPopup
                    desaGeojson={desaGeojson}
                    desaTarget={desaTarget}
                    jumlahPPKSByDesaRef={jumlahPPKSByDesaRef}
                    onHighlight={(feature) => setHighlightFeature(feature)}
                    onJumlahClick={(namaDesa) => navigate(`/data-warga?desa=${encodeURIComponent(namaDesa)}`)}
                  />
                  {highlightFeature && (
                    <HighlightLayer
                      feature={highlightFeature}
                      onLayerReady={(layer) => { highlightLayerRef.current = layer }}
                    />
                  )}
                  <GeoJSONWithClick
                    data={{
                      ...desaGeojson,
                      features: !searchTerm
                        ? desaGeojson.features
                        : desaGeojson.features.filter((f) => {
                            const nama = f.properties?.NAME_4 ?? f.properties?.NAME_3 ?? ''
                            return nama.toLowerCase().includes(searchTerm.toLowerCase())
                          }),
                    }}
                    jumlahPPKSByDesaRef={jumlahPPKSByDesaRef}
                    onFeatureClick={handleFeatureClick}
                    getColor={getColor}
                    maxPPKS={maxPPKS}
                  />
                </>
              )}
            </MapContainer>
            <div style={{
              position: 'absolute',
              bottom: '15px',
              right: '15px',
              background: 'rgba(33, 31, 31, 0.75)',
              padding: '12px 14px',
              borderRadius: '10px',
              color: '#fff',
              fontSize: '11px',
              lineHeight: '1.7',
              zIndex: 1000,
              minWidth: '140px'
            }}>
              <div style={{ fontWeight: 'bold', marginBottom: '-2px' }}>
                Angka Fakir Miskin
              </div>
              <div><span style={{ color: '#bc1212' }}>■</span> &gt; 90%</div>
              <div><span style={{ color: '#de3a3a' }}>■</span> 80% – 90%</div>
              <div><span style={{ color: '#d85936' }}>■</span> 70% – 80%</div>
              <div><span style={{ color: '#fa8015' }}>■</span> 60% – 70%</div>
              <div><span style={{ color: '#dfa000' }}>■</span> 50% – 60%</div>
              <div><span style={{ color: '#e7cc00' }}>■</span> 40% – 50%</div>
              <div><span style={{ color: '#facc15' }}>■</span> 30% – 40%</div>
              <div><span style={{ color: '#6dea00' }}>■</span> 20% – 30%</div>
              <div><span style={{ color: '#34fa15' }}>■</span> 10% – 20%</div>
              <div><span style={{ color: '#4ade80' }}>■</span> 0% – 10%</div>
            </div>
          </div>

          <aside
            aria-label="Tabel data PPKS"
            className={`ppksmap-aside${isMobile ? ' is-mobile' : ''}`}
          >
            <div className="ppksmap-aside-header">
              <h3 className="ppksmap-aside-title">Data Wilayah per Kecamatan</h3>
              <p className="ppksmap-aside-total">
                Total PPKS: <strong>{totalPPKS.toLocaleString('id-ID')}</strong> orang
              </p>
            </div>

            <div className="ppksmap-search-wrap">
              <div className={`ppksmap-search-bar${showSuggestions ? ' has-suggestions' : ''}`}>
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Cari kecamatan / desa..."
                  value={searchKec}
                  onChange={handleSearchChange}
                  onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                  className="ppksmap-search-input"
                />
                {searchKec && (
                  <button onClick={handleReset} className="ppksmap-search-clear">✕</button>
                )}
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>
              {showSuggestions && (
                <div className="ppksmap-suggestions">
                  <div className="ppksmap-suggestions-label">klik untuk ke peta</div>
                  {suggestions.map((d, i) => (
                    <div key={i} className="ppksmap-suggestion-item" onMouseDown={() => handleSelectDesa(d)}>
                      <span className="ppksmap-suggestion-name"> {d.nama}</span>
                      <span className="ppksmap-suggestion-kec">Kec. {d.kecamatan}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="ppksmap-table-scroll">
              <table className="ppksmap-table">
                <thead>
                  <tr>
                    <th>Kecamatan</th>
                    <th>Jumlah</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredKecamatan.length > 0 ? (
                    filteredKecamatan.map((kec, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? 'row-even' : 'row-odd'}>
                        <td
                          style={{ cursor: 'pointer', color: '#e9e9e9', fontWeight: 600 }}
                          onClick={() => setSelectedKecamatan(kec)}
                        >
                          {kec}
                        </td>
                        <td>{jumlahPPKSByKecamatan[kec.toLowerCase()] ?? 0}</td>
                      </tr>
                    ))
                  ) : kecamatanDariGeoJSON.length === 0 ? (
                    <tr><td colSpan="2" className="ppksmap-table-empty">Memuat data...</td></tr>
                  ) : (
                    <tr><td colSpan="2" className="ppksmap-table-empty">Kecamatan tidak ditemukan</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </aside>

        </div>
      </div>
    </section>
  )
}

export default PPKSMapPage