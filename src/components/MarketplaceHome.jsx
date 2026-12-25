
import React, { useMemo, useState } from "react";

const WHATSAPP_NUMBER = "918788115968";

const CATEGORIES = [
  "All",
  "Artificial Jewellery",
  "Earrings",
  "Nose Pins",
  "Rings",
  "Necklaces",
  "Piercing",
];

const PRODUCTS = [
  {
    id: 1,
    name: "Premium Gold Earrings",
    category: "Earrings",
    type: "Jewellery",
    description: "Elegant everyday artificial jewellery.",
    image:
      "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 2,
    name: "Statement Necklace",
    category: "Necklaces",
    type: "Jewellery",
    description: "A beautiful finishing touch for your look.",
    image:
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 3,
    name: "Classic Nose Pin",
    category: "Nose Pins",
    type: "Jewellery",
    description: "Minimal style with a premium finish.",
    image:
      "https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 4,
    name: "Elegant Finger Rings",
    category: "Rings",
    type: "Jewellery",
    description: "Designed to complement your style.",
    image:
      "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 5,
    name: "Professional Ear Piercing",
    category: "Piercing",
    type: "Service",
    description:
      "Professional piercing with sterile, single-use supplies.",
    image:
      "https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 6,
    name: "Premium Jewellery Collection",
    category: "Artificial Jewellery",
    type: "Jewellery",
    description: "Discover styles for every occasion.",
    image:
      "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=900&q=85",
  },
];

const SERVICES = [
  {
    name: "Standard Lobe",
    description: "Professional ear lobe piercing.",
  },
  {
    name: "Upper Lobe",
    description: "A stylish upper lobe piercing.",
  },
  {
    name: "Helix",
    description: "Professional cartilage piercing.",
  },
  {
    name: "Septum",
    description: "Professional septum piercing.",
  },
];

export default function MarketplaceHome({
  listings = PRODUCTS,
  onSelectListing,
  onCreateListing,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [savedIds, setSavedIds] = useState(() => new Set());

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return listings.filter((item) => {
      const category = item.category || "";
      const name = item.name || item.title || "";
      const description = item.description || "";

      const matchesCategory =
        selectedCategory === "All" ||
        category === selectedCategory ||
        (selectedCategory === "Artificial Jewellery" &&
          item.type === "Jewellery");

      const matchesSearch =
        !query ||
        name.toLowerCase().includes(query) ||
        category.toLowerCase().includes(query) ||
        description.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [listings, searchQuery, selectedCategory]);

  const toggleSave = (id) => {
    setSavedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openWhatsApp = (message) => {
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      message
    )}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const selectProduct = (item) => {
    if (onSelectListing) {
      onSelectListing(item);
      return;
    }

    openWhatsApp(
      `Hello MISHTIKA, I am interested in ${
        item.name || item.title
      }. Please share details.`
    );
  };

  return (
    <div className="mishtika-home">
      <style>{`
        .mishtika-home {
          --gold: #d4af37;
          --gold-light: #f3df9b;
          --black: #0b0b0b;
          --panel: #151515;
          --muted: #aaa;
          background: var(--black);
          color: #fff;
          min-height: 100vh;
          font-family: Arial, Helvetica, sans-serif;
        }
        .mishtika-home * { box-sizing: border-box; }
        .ms-container {
          width: min(1180px, 92%);
          margin: auto;
        }
        .ms-header {
          position: sticky;
          top: 0;
          z-index: 20;
          background: rgba(11,11,11,.96);
          border-bottom: 1px solid rgba(212,175,55,.25);
          backdrop-filter: blur(12px);
        }
        .ms-nav {
          min-height: 70px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .ms-logo {
          color: var(--gold);
          font-size: 25px;
          font-weight: 900;
          letter-spacing: 3px;
          text-decoration: none;
        }
        .ms-logo small {
          display: block;
          color: #aaa;
          font-size: 8px;
          letter-spacing: 2px;
          text-align: center;
          margin-top: 3px;
        }
        .ms-nav-links {
          display: flex;
          align-items: center;
          gap: 23px;
        }
        .ms-nav-links a {
          color: #ddd;
          text-decoration: none;
          font-size: 13px;
        }
        .ms-nav-links a:hover { color: var(--gold); }
        .ms-gold-btn {
          border: 0;
          border-radius: 5px;
          background: var(--gold);
          color: #111;
          padding: 12px 18px;
          font-weight: 800;
          cursor: pointer;
          transition: .2s;
        }
        .ms-gold-btn:hover {
          background: var(--gold-light);
          transform: translateY(-1px);
        }
        .ms-hero {
          position: relative;
          min-height: 470px;
          display: flex;
          align-items: center;
          overflow: hidden;
          background:
            linear-gradient(90deg, rgba(0,0,0,.96) 0%, rgba(0,0,0,.78) 48%, rgba(0,0,0,.2) 100%),
            url("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1600&q=90") center 35% / cover;
          border-bottom: 1px solid rgba(212,175,55,.2);
        }
        .ms-hero-content {
          width: min(1180px, 92%);
          margin: auto;
          padding: 65px 0;
          position: relative;
        }
        .ms-eyebrow {
          color: var(--gold);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 3px;
          text-transform: uppercase;
        }
        .ms-hero h1 {
          max-width: 620px;
          font-size: clamp(38px, 6vw, 67px);
          line-height: 1.08;
          margin: 17px 0;
          letter-spacing: -1.5px;
        }
        .ms-hero h1 span { color: var(--gold); }
        .ms-hero p {
          max-width: 470px;
          color: #ddd;
          font-size: 15px;
          line-height: 1.8;
        }
        .ms-hero-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin-top: 27px;
        }
        .ms-outline-btn {
          border: 1px solid var(--gold);
          border-radius: 5px;
          padding: 12px 18px;
          background: transparent;
          color: var(--gold);
          font-weight: 700;
          cursor: pointer;
        }
        .ms-section { padding: 55px 0; }
        .ms-section-heading {
          text-align: center;
          margin-bottom: 28px;
        }
        .ms-section-heading h2 {
          color: var(--gold);
          font-size: clamp(25px, 4vw, 34px);
          margin: 9px 0;
        }
        .ms-section-heading p {
          color: var(--muted);
          font-size: 13px;
        }
        .ms-category-row {
          display: flex;
          gap: 9px;
          overflow-x: auto;
          padding: 4px 0 15px;
          scrollbar-width: thin;
        }
        .ms-category {
          white-space: nowrap;
          border: 1px solid #393328;
          border-radius: 30px;
          padding: 10px 16px;
          background: #151515;
          color: #ddd;
          cursor: pointer;
          font-size: 12px;
        }
        .ms-category.active {
          background: var(--gold);
          border-color: var(--gold);
          color: #111;
          font-weight: 800;
        }
        .ms-search {
          width: 100%;
          margin: 10px 0 20px;
          padding: 14px 16px;
          border: 1px solid #393328;
          border-radius: 6px;
          outline: none;
          background: #151515;
          color: white;
          font-size: 14px;
        }
        .ms-search:focus { border-color: var(--gold); }
        .ms-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 20px;
        }
        .ms-card {
          overflow: hidden;
          border: 1px solid #302a1d;
          border-radius: 9px;
          background: var(--panel);
          transition: .25s;
        }
        .ms-card:hover {
          border-color: var(--gold);
          transform: translateY(-4px);
        }
        .ms-card-image {
          position: relative;
          height: 245px;
          background: #222;
          overflow: hidden;
        }
        .ms-card-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform .4s;
        }
        .ms-card:hover .ms-card-image img { transform: scale(1.05); }
        .ms-save {
          position: absolute;
          top: 12px;
          right: 12px;
          border: 0;
          border-radius: 30px;
          padding: 8px 11px;
          background: rgba(0,0,0,.8);
          color: white;
          cursor: pointer;
        }
        .ms-save.saved { color: var(--gold); }
        .ms-card-body { padding: 17px; }
        .ms-tag {
          color: var(--gold);
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          font-weight: 800;
        }
        .ms-card h3 {
          font-size: 16px;
          margin: 9px 0;
        }
        .ms-card p {
          color: #aaa;
          font-size: 12px;
          line-height: 1.6;
          min-height: 38px;
        }
        .ms-card-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          margin-top: 15px;
        }
        .ms-text-btn {
          border: 0;
          background: transparent;
          color: var(--gold);
          font-weight: 800;
          cursor: pointer;
          padding: 8px 0;
        }
        .ms-service-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }
        .ms-service {
          border: 1px solid #393328;
          background: #151515;
          border-radius: 8px;
          padding: 20px;
        }
        .ms-service h3 {
          color: var(--gold);
          font-size: 16px;
          margin: 0 0 9px;
        }
        .ms-service p {
          color: #aaa;
          font-size: 12px;
          line-height: 1.6;
          min-height: 38px;
        }
        .ms-promo {
          padding: 35px 25px;
          text-align: center;
          border: 1px solid rgba(212,175,55,.45);
          border-radius: 10px;
          background: linear-gradient(120deg, #19160d, #111);
        }
        .ms-promo h2 {
          color: var(--gold);
          font-size: clamp(22px, 4vw, 32px);
          margin: 0 0 10px;
        }
        .ms-promo p {
          color: #ccc;
          font-size: 13px;
          line-height: 1.7;
        }
        .ms-footer {
          border-top: 1px solid #302a1d;
          padding: 30px 0;
          color: #999;
          font-size: 12px;
          text-align: center;
        }
        .ms-empty {
          grid-column: 1 / -1;
          padding: 35px;
          text-align: center;
          color: #aaa;
          border: 1px dashed #51452a;
          border-radius: 8px;
        }
        @media (max-width: 760px) {
          .ms-nav { min-height: 64px; }
          .ms-nav-links { display: none; }
          .ms-hero { min-height: 420px; background-position: 60% center; }
          .ms-hero h1 { max-width: 430px; }
          .ms-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
          .ms-card-image { height: 175px; }
          .ms-card-body { padding: 12px; }
          .ms-card h3 { font-size: 14px; }
          .ms-service-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ms-section { padding: 40px 0; }
        }
        @media (max-width: 390px) {
          .ms-grid { grid-template-columns: 1fr; }
          .ms-card-image { height: 230px; }
          .ms-hero { min-height: 390px; }
          .ms-service-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <header className="ms-header">
        <div className="ms-container ms-nav">
          <a className="ms-logo" href="#home">
            MISHTIKA
            <small>BEAUTY • STYLE • PIERCING</small>
          </a>

          <nav className="ms-nav-links">
            <a href="#home">Home</a>
            <a href="#shop">Jewellery</a>
            <a href="#piercing">Piercing</a>
            <a href="#contact">Contact</a>
          </nav>

          <button
            className="ms-gold-btn"
            onClick={() =>
              openWhatsApp("Hello MISHTIKA, I want to make a booking.")
            }
          >
            Book Now
          </button>
        </div>
      </header>

      <section className="ms-hero" id="home">
        <div className="ms-hero-content">
          <div className="ms-eyebrow">
            Discover the MISHTIKA experience
          </div>
          <h1>
            Your Style.
            <br />
            Your <span>Statement.</span>
          </h1>
          <p>
            Explore beautiful artificial jewellery and professional
            piercing services. Discover your style with MISHTIKA.
          </p>

          <div className="ms-hero-actions">
            <button
              className="ms-gold-btn"
              onClick={() =>
                document
                  .getElementById("shop")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              Explore Collection
            </button>
            <button
              className="ms-outline-btn"
              onClick={() =>
                document
                  .getElementById("piercing")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              Explore Piercing
            </button>
          </div>
        </div>
      </section>

      <main>
        <section className="ms-section" id="shop">
          <div className="ms-container">
            <div className="ms-section-heading">
              <div className="ms-eyebrow">
                The MISHTIKA Collection
              </div>
              <h2>Jewellery & Piercing</h2>
              <p>Find your favourite style in one place.</p>
            </div>

            <input
              className="ms-search"
              type="search"
              placeholder="Search jewellery, earrings, rings..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Search MISHTIKA products"
            />

            <div className="ms-category-row">
              {CATEGORIES.map((category) => (
                <button
                  key={category}
                  className={`ms-category ${
                    selectedCategory === category ? "active" : ""
                  }`}
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="ms-grid">
              {filteredProducts.length === 0 ? (
                <div className="ms-empty">
                  No matching items found. Try another search.
                </div>
              ) : (
                filteredProducts.map((item) => {
                  const isSaved = savedIds.has(item.id);

                  return (
                    <article className="ms-card" key={item.id}>
                      <div className="ms-card-image">
                        <img
                          src={item.image}
                          alt={item.name || item.title}
                          loading="lazy"
                        />
                        <button
                          className={`ms-save ${
                            isSaved ? "saved" : ""
                          }`}
                          aria-label={
                            isSaved ? "Remove saved item" : "Save item"
                          }
                          onClick={() => toggleSave(item.id)}
                        >
                          {isSaved ? "♥ Saved" : "♡ Save"}
                        </button>
                      </div>

                      <div className="ms-card-body">
                        <div className="ms-tag">
                          {item.type || "Jewellery"}
                        </div>
                        <h3>{item.name || item.title}</h3>
                        <p>{item.description}</p>

                        <div className="ms-card-footer">
                          <span className="ms-tag">
                            {item.category}
                          </span>
                          <button
                            className="ms-text-btn"
                            onClick={() => selectProduct(item)}
                          >
                            Enquire →
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </section>

        <section className="ms-section" id="piercing">
          <div className="ms-container">
            <div className="ms-section-heading">
              <div className="ms-eyebrow">
                Professional Piercing
              </div>
              <h2>Make Your Statement</h2>
              <p>
                Professional service with sterile, single-use supplies.
              </p>
            </div>

            <div className="ms-service-grid">
              {SERVICES.map((service) => (
                <div className="ms-service" key={service.name}>
                  <h3>{service.name}</h3>
                  <p>{service.description}</p>
                  <button
                    className="ms-text-btn"
                    onClick={() =>
                      openWhatsApp(
                        `Hello MISHTIKA, I want to enquire about ${service.name} piercing.`
                      )
                    }
                  >
                    Enquire & Book →
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="ms-section" id="contact">
          <div className="ms-container">
            <div className="ms-promo">
              <div className="ms-eyebrow">Your MISHTIKA Journey</div>
              <h2>Buy Jewellery Get Free Piercing</h2>
              <p>
                Contact MISHTIKA to ask about jewellery and piercing
                availability and booking details.
              </p>
              <button
                className="ms-gold-btn"
                onClick={() =>
                  openWhatsApp(
                    "Hello MISHTIKA, please share jewellery and piercing details."
                  )
                }
              >
                Chat on WhatsApp
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="ms-footer">
        <div className="ms-container">
          <div className="ms-logo">MISHTIKA</div>
          <p>Artificial Jewellery & Professional Piercing</p>
          <p>
            © {new Date().getFullYear()} MISHTIKA. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
