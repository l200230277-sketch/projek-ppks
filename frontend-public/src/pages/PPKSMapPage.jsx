import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet'
import { useEffect, useState, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import L from 'leaflet'
import bgDinsos from '../assets/bg-dinsos.jpeg'
import { api } from '../api'

const BOYOLALI_CENTER = [-7.5299, 110.5955]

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
  const [selectedKecamatan, setSelectedKecamatan] = useState(null)
  const [highlightFeature, setHighlightFeature] = useState(null)
  const [searchKec, setSearchKec] = useState('')
  const [desaTarget, setDesaTarget] = useState(null)
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [jumlahPPKSByKecamatan, setJumlahPPKSByKecamatan] = useState({})
  const [jumlahPPKSByDesa, setJumlahPPKSByDesa] = useState({}) 
  const [totalPPKS, setTotalPPKS] = useState(0)
  const [jenisPPKSList, setJenisPPKSList] = useState([])
  const [dataPPKSDetail, setDataPPKSDetail] = useState({})
  const jumlahPPKSByDesaRef = useRef({})
  const highlightLayerRef = useRef(null)
  const mapRef = useRef(null)
  const inputRef = useRef(null)
  const location = useLocation()
  const navigate = useNavigate()
  const queryParams = new URLSearchParams(location.search)
  const searchTerm = (queryParams.get('search') || '').trim()

  useEffect(() => {
    if (searchTerm) navigate(location.pathname, { replace: true })
  }, [searchTerm, navigate, location.pathname])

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
    api.getStatistikDesa()
      .then((rows) => {
        const byKec = {}
        const byDesa = {}
        const detail = {}
        const kategoriSet = new Set()
        rows.forEach((row) => {
          const k = (row.kecamatan || '').trim().toLowerCase()
          const d = (row.desa || '').trim().toLowerCase()
          if (k) byKec[k] = (byKec[k] || 0) + (row.total_ppks || 0)
          if (d) byDesa[d] = (byDesa[d] || 0) + (row.total_ppks || 0)
          if (k && row.kategori) {
            if (!detail[k]) detail[k] = {}
            Object.entries(row.kategori).forEach(([nama, cnt]) => {
              detail[k][nama] = (detail[k][nama] || 0) + cnt
              kategoriSet.add(nama)
            })
          }
        })
        jumlahPPKSByDesaRef.current = byDesa
        setJumlahPPKSByDesa(byDesa) 
        setJumlahPPKSByKecamatan(byKec)
        setDataPPKSDetail(detail)
        setTotalPPKS(Object.values(byKec).reduce((a, b) => a + b, 0))
        if (kategoriSet.size > 0) setJenisPPKSList([...kategoriSet].sort())
      })
      .catch(() => {
        setJumlahPPKSByKecamatan({})
        setJumlahPPKSByDesa({})
        setDataPPKSDetail({})
      })
  }, [])

  useEffect(() => {
    if (!desaGeojson || !mapRef.current) return
    const geoLayer = L.geoJSON(desaGeojson)
    mapRef.current.fitBounds(geoLayer.getBounds(), { padding: [0, 0] })
  }, [desaGeojson])

  const maxPPKS = Math.max(...Object.values(jumlahPPKSByDesa), 1)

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
            navigate(`/login?desa=${encodeURIComponent(namaDesa)}`)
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
      className="section section-alt"
      aria-labelledby="ppks-heading"
      style={{ position: 'relative', overflow: 'hidden' }}
    >
      <div
        style={{
          position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
          backgroundImage: `url(${bgDinsos})`,
          backgroundSize: 'cover', backgroundPosition: 'center',
          filter: 'blur(3px)', transform: 'scale(1.1)',
          zIndex: 0, pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute', inset: 0,
          background: 'rgba(0, 0, 0, 0.48)',
          zIndex: 0, pointerEvents: 'none',
        }}
      />

      <div className="section-inner" style={{ position: 'relative', zIndex: 1 }}>
        <header className="section-header">
          <h2 id="ppks-heading" className="section-title">
            PETA SEBARAN DAFTAR PPKS KAB. BOYOLALI
          </h2>
        </header>

        <div className="map-layout">
          {selectedKecamatan && (
            <div className="ppks-detail-overlay" onClick={(e) => { if (e.target === e.currentTarget) setSelectedKecamatan(null) }}>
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
                        <tr><td colSpan="2" style={{ padding: '1rem', textAlign: 'center' }}>Memuat kategori...</td></tr>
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

          <div className="map-card">
            <div className="map-surface map-surface--with-leaflet">
              <MapContainer
                center={BOYOLALI_CENTER}
                zoom={11}
                scrollWheelZoom={false}
                className="leaflet-map"
                whenCreated={(mapInstance) => (mapRef.current = mapInstance)}
              >
                <TileLayer
                  attribution="&copy; OpenStreetMap"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {desaGeojson && (
                  <>
                    <FlyAndPopup
                      desaGeojson={desaGeojson}
                      desaTarget={desaTarget}
                      jumlahPPKSByDesaRef={jumlahPPKSByDesaRef}
                      onHighlight={(feature) => setHighlightFeature(feature)}
                      onJumlahClick={(namaDesa) => navigate(`/login?desa=${encodeURIComponent(namaDesa)}`)}
                    />
                    {highlightFeature && (
                      <HighlightLayer
                        feature={highlightFeature}
                        onLayerReady={(layer) => { highlightLayerRef.current = layer }}
                      />
                    )}
                    <GeoJSONWithClick
                      data={{ ...desaGeojson, features: desaGeojson.features }}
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
          </div>

          <aside className="ppks-table-card" aria-label="Tabel data PPKS">
            <div className="ppks-table-header">
              <h3>Data Wilayah per Kecamatan</h3>
              <p>Total PPKS: <strong>{totalPPKS.toLocaleString('id-ID')}</strong> orang</p>
            </div>

            <div className="ppksmap-search-wrap" style={{ margin: '8px 0' }}>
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
                      <span className="ppksmap-suggestion-name">{d.nama}</span>
                      <span className="ppksmap-suggestion-kec">Kec. {d.kecamatan}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="ppks-table-wrapper">
              <table className="ppks-table">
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
                        <td>{jumlahPPKSByKecamatan[kec.toLowerCase().trim()] ?? 0}</td>
                      </tr>
                    ))
                  ) : kecamatanDariGeoJSON.length === 0 ? (
                    <tr><td colSpan="2" style={{ textAlign: 'center' }}>Memuat data...</td></tr>
                  ) : (
                    <tr><td colSpan="2" style={{ textAlign: 'center' }}>Kecamatan tidak ditemukan</td></tr>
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