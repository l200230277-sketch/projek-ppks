import bgDinsos from '../assets/bg-dinsos.jpeg'

function ContactPage() {
  return (
    <section
      className="section section-alt"
      aria-labelledby="contact-heading"
      style={{ position: "relative", overflow: "hidden" }}
    >
      {/* Background Blur */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          backgroundImage: `url(${bgDinsos})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          filter: "blur(4px)",
          transform: "scale(1.1)",
          zIndex: 0
        }}
      />

      {/* Overlay supaya teks lebih jelas */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(0,0,0,0.4)",
          zIndex: 1
        }}
      />

      {/* Konten */}
      <div className="section-inner" style={{ position: "relative", zIndex: 2, color: "white" }}>
        <header className="section-header">
          <h2 id="contact-heading" className="section-title">
            Kontak Dinas Sosial Kabupaten Boyolali
          </h2>
        </header>

        <div className="contact-grid">
          <div className="contact-card">
            <h3>Nomor Telepon</h3>
            <p className="contact-main">
              <a href="tel:+62276321047" style={{ color: 'inherit', textDecoration: 'none', opacity: 0.85}}>
                (0276) 321047
              </a>
            </p>
          </div>

          <div className="contact-card">
            <h3>Alamat</h3>
            <p className="contact-main">
              <a href="https://maps.google.com/?q=Dinas+Sosial+Kabupaten+Boyolali"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'inherit', textDecoration: 'none', opacity: 0.85 }}>
              Tegalarum, Kemiri, Kec. Mojosongo, Kabupaten Boyolali, Jawa Tengah 57311, Indonesia
              </a>
            </p>
          </div>

          <div className="contact-card">
            <h3>Email Resmi</h3>
            <p className="contact-main">
              <a href="mailto:dinsos@boyolali.go.id" style={{ color: 'inherit', textDecoration: 'none', opacity: 0.85 }}>
                dinsos@boyolali.go.id
              </a>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default ContactPage
