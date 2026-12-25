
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
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 2,
    name: "Statement Necklace",
    category: "Necklaces",
    type: "Jewellery",
    description: "A beautiful finishing touch for your look.",
    image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 3,
    name: "Classic Nose Pin",
    category: "Nose Pins",
    type: "Jewellery",
    description: "Minimal style with a premium finish.",
    image: "https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 4,
    name: "Elegant Finger Rings",
    category: "Rings",
    type: "Jewellery",
    description: "Designed to complement your style.",
    image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 5,
    name: "Professional Ear Piercing",
    category: "Piercing",
    type: "Service",
    description: "Professional piercing with sterile, single-use supplies.",
    image: "https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: 6,
    name: "Premium Jewellery Collection",
    category: "Artificial Jewellery",
    type: "Jewellery",
    description: "Discover styles for every occasion.",
    image: "https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=900&q=85",
  },
];

const SERVICES = [
  { name: "Standard Lobe", description: "Professional ear lobe piercing." },
  { name: "Upper Lobe", description: "A stylish upper lobe piercing." },
  { name: "Helix", description: "Professional cartilage piercing." },
  { name: "Septum", description: "Professional septum piercing." },
];

export default function MarketplaceHome({
  listings = PRODUCTS,
  onSelectListing,
  onCreateListing,
  onBookPiercing,
  onCheckout,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [savedIds, setSavedIds] = useState(() => new Set());
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [cart, setCart] = useState([]);
  const [bookingService, setBookingService] = useState("");
  const [bookingDate, setBookingDate] = useState("");
  const [bookingName, setBookingName] = useState("");
  const [bookingPhone, setBookingPhone] = useState("");
  const [complaint, setComplaint] = useState("");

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

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const addToCart = (item) => {
    setCart((previous) => {
      const existing = previous.find((entry) => entry.id === item.id);

      if (existing) {
        return previous.map((entry) =>
          entry.id === item.id
            ? { ...entry, quantity: entry.quantity + 1 }
            : entry
        );
      }

      return [...previous, { ...item, quantity: 1 }];
    });

    setSelectedProduct(null);
    scrollTo("cart");
  };

  const removeFromCart = (id) => {
    setCart((previous) => previous.filter((item) => item.id !== id));
  };

  const selectProduct = (item) => {
    setSelectedProduct(item);
    if (onSelectListing) onSelectListing(item);
  };

  const submitBooking = (event) => {
    event.preventDefault();

    const booking = {
      service: bookingService,
      date: bookingDate,
      name: bookingName,
      phone: bookingPhone,
    };

    if (onBookPiercing) {
      onBookPiercing(booking);
      return;
    }

    alert("Website booking form ready. Booking backend is not connected yet.");
  };

  const submitCheckout = () => {
    if (cart.length === 0) return;

    if (onCheckout) {
      onCheckout(cart);
      return;
    }

    alert("Prepaid checkout is not connected yet. No order or payment has been created.");
  };

  const openComplaintWhatsApp = () => {
    if (!complaint.trim()) {
      alert("Please enter your complaint first.");
      return;
    }

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
      "MISHTIKA Complaint:\n" + complaint.trim()
    )}`;

    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="mishtika-home">
      <style>{`
        .mishtika-home {
          --gold:#d4af37;
          --light:#f3df9b;
          --black:#0b0b0b;
          --panel:#151515;
          background:var(--black);
          color:#fff;
          min-height:100vh;
          font-family:Arial,Helvetica,sans-serif;
        }
        .mishtika-home * {box-sizing:border-box}
        .ms-container {width:min(1180px,92%);margin:auto}
        .ms-header {
          position:sticky;top:0;z-index:20;
          background:rgba(11,11,11,.97);
          border-bottom:1px solid rgba(212,175,55,.25);
        }
        .ms-nav {
          min-height:70px;display:flex;align-items:center;
          justify-content:space-between;gap:15px;
        }
        .ms-logo {
          color:var(--gold);font-size:25px;font-weight:900;
          letter-spacing:3px;text-decoration:none;
        }
        .ms-logo small {
          display:block;color:#aaa;font-size:8px;
          letter-spacing:2px;text-align:center;margin-top:3px;
        }
        .ms-nav-links {display:flex;gap:20px;align-items:center}
        .ms-nav-links a {
          color:#ddd;text-decoration:none;font-size:13px;
        }
        .ms-nav-links a:hover {color:var(--gold)}
        .ms-gold-btn,.ms-outline-btn {
          border:0;border-radius:5px;padding:12px 18px;
          font-weight:800;cursor:pointer;
        }
        .ms-gold-btn {background:var(--gold);color:#111}
        .ms-gold-btn:hover {background:var(--light)}
        .ms-outline-btn {
          border:1px solid var(--gold);
          background:transparent;color:var(--gold);
        }
        .ms-hero {
          min-height:470px;display:flex;align-items:center;
          background:
          linear-gradient(90deg,rgba(0,0,0,.96),rgba(0,0,0,.65),rgba(0,0,0,.15)),
          url("https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1600&q=90") center/cover;
        }
        .ms-hero-content {width:min(1180px,92%);margin:auto;padding:65px 0}
        .ms-eyebrow {
          color:var(--gold);font-size:11px;font-weight:800;
          letter-spacing:3px;text-transform:uppercase;
        }
        .ms-hero h1 {
          max-width:620px;font-size:clamp(38px,6vw,67px);
          line-height:1.08;margin:17px 0;
        }
        .ms-hero h1 span {color:var(--gold)}
        .ms-hero p {max-width:470px;color:#ddd;line-height:1.8}
        .ms-hero-actions {display:flex;gap:12px;flex-wrap:wrap;margin-top:25px}
        .ms-section {padding:55px 0}
        .ms-section-heading {text-align:center;margin-bottom:28px}
        .ms-section-heading h2 {color:var(--gold);font-size:30px}
        .ms-section-heading p {color:#aaa;font-size:13px}
        .ms-search {
          width:100%;padding:14px;margin:10px 0 20px;
          background:#151515;color:white;border:1px solid #393328;
          border-radius:6px;
        }
        .ms-category-row {
          display:flex;gap:9px;overflow-x:auto;padding:4px 0 15px;
        }
        .ms-category {
          white-space:nowrap;border:1px solid #393328;
          border-radius:30px;padding:10px 16px;
          background:#151515;color:#ddd;cursor:pointer;
        }
        .ms-category.active {background:var(--gold);color:#111}
        .ms-grid {
          display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;
        }
        .ms-card {
          overflow:hidden;border:1px solid #302a1d;
          border-radius:9px;background:var(--panel);
        }
        .ms-card-image {height:245px;overflow:hidden;position:relative}
        .ms-card-image img {width:100%;height:100%;object-fit:cover}
        .ms-save {
          position:absolute;top:12px;right:12px;border:0;
          border-radius:30px;padding:8px 11px;
          background:rgba(0,0,0,.8);color:white;cursor:pointer;
        }
        .ms-save.saved {color:var(--gold)}
        .ms-card-body {padding:17px}
        .ms-tag {
          color:var(--gold);font-size:10px;
          text-transform:uppercase;letter-spacing:1.5px;
        }
        .ms-card h3 {font-size:16px;margin:9px 0}
        .ms-card p,.ms-service p {color:#aaa;font-size:12px;line-height:1.6}
        .ms-card-footer {
          display:flex;justify-content:space-between;
          align-items:center;gap:10px;margin-top:15px;
        }
        .ms-text-btn {
          border:0;background:transparent;color:var(--gold);
          font-weight:800;cursor:pointer;padding:8px 0;
        }
        .ms-service-grid {
          display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;
        }
        .ms-service {
          border:1px solid #393328;background:#151515;
          border-radius:8px;padding:20px;
        }
        .ms-service h3 {color:var(--gold);font-size:16px}
        .ms-panel {
          border:1px solid #493b20;background:#151515;
          border-radius:10px;padding:22px;margin-top:20px;
        }
        .ms-panel h2 {color:var(--gold)}
        .ms-field {
          width:100%;padding:13px;margin:8px 0 14px;
          border:1px solid #51452a;border-radius:5px;
          background:#0b0b0b;color:white;
        }
        .ms-product-detail {
          display:grid;grid-template-columns:1fr 1fr;
          gap:22px;align-items:center;
        }
        .ms-product-detail img {
          width:100%;max-height:350px;object-fit:cover;border-radius:8px;
        }
        .ms-cart-row {
          display:flex;justify-content:space-between;
          gap:12px;align-items:center;padding:13px 0;
          border-bottom:1px solid #393328;
        }
        .ms-promo {
          padding:35px 25px;text-align:center;
          border:1px solid rgba(212,175,55,.45);
          border-radius:10px;background:#15130e;
        }
        .ms-promo h2 {color:var(--gold)}
        .ms-footer {
          border-top:1px solid #302a1d;padding:30px 0;
          color:#999;font-size:12px;text-align:center;
        }
        .ms-empty {padding:25px;text-align:center;color:#aaa}
        @media(max-width:760px) {
          .ms-nav {min-height:64px}
          .ms-nav-links {display:none}
          .ms-hero {min-height:420px}
          .ms-grid {grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
          .ms-card-image {height:175px}
          .ms-card-body {padding:12px}
          .ms-service-grid {grid-template-columns:repeat(2,minmax(0,1fr))}
          .ms-product-detail {grid-template-columns:1fr}
        }
        @media(max-width:390px) {
          .ms-grid,.ms-service-grid {grid-template-columns:1fr}
          .ms-card-image {height:230px}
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
            <a href="#cart">Cart ({cart.reduce((sum, item) => sum + item.quantity, 0)})</a>
            <a href="#contact">Complaint</a>
          </nav>
          <button className="ms-gold-btn" onClick={() => scrollTo("booking")}>
            Book Now
          </button>
        </div>
      </header>

      <section className="ms-hero" id="home">
        <div className="ms-hero-content">
          <div className="ms-eyebrow">Discover the MISHTIKA experience</div>
          <h1>Your Style.<br />Your <span>Statement.</span></h1>
          <p>
            Explore beautiful artificial jewellery and professional piercing
            services. Discover your style with MISHTIKA.
          </p>
          <div className="ms-hero-actions">
            <button className="ms-gold-btn" onClick={() => scrollTo("shop")}>
              Explore Collection
            </button>
            <button className="ms-outline-btn" onClick={() => scrollTo("piercing")}>
              Explore Piercing
            </button>
          </div>
        </div>
      </section>

      <main>
        <section className="ms-section" id="shop">
          <div className="ms-container">
            <div className="ms-section-heading">
              <div className="ms-eyebrow">The MISHTIKA Collection</div>
              <h2>Jewellery & Piercing</h2>
              <p>Find your favourite style in one place.</p>
            </div>

            <input
              className="ms-search"
              type="search"
              placeholder="Search jewellery, earrings, rings..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />

            <div className="ms-category-row">
              {CATEGORIES.map((category) => (
                <button
                  key={category}
                  className={`ms-category ${selectedCategory === category ? "active" : ""}`}
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="ms-grid">
              {filteredProducts.length === 0 ? (
                <div className="ms-empty">No matching items found.</div>
              ) : (
                filteredProducts.map((item) => {
                  const isSaved = savedIds.has(item.id);
                  return (
                    <article className="ms-card" key={item.id}>
                      <div className="ms-card-image">
                        <img src={item.image} alt={item.name || item.title} loading="lazy" />
                        <button
                          className={`ms-save ${isSaved ? "saved" : ""}`}
                          onClick={() => toggleSave(item.id)}
                        >
                          {isSaved ? "♥ Saved" : "♡ Save"}
                        </button>
                      </div>
                      <div className="ms-card-body">
                        <div className="ms-tag">{item.type || "Jewellery"}</div>
                        <h3>{item.name || item.title}</h3>
                        <p>{item.description}</p>
                        <div className="ms-card-footer">
                          <span className="ms-tag">{item.category}</span>
                          <button className="ms-text-btn" onClick={() => selectProduct(item)}>
                            View Details →
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {selectedProduct && (
              <div className="ms-panel" id="product-details">
                <div className="ms-product-detail">
                  <img src={selectedProduct.image} alt={selectedProduct.name} />
                  <div>
                    <div className="ms-eyebrow">Product Details</div>
                    <h2>{selectedProduct.name || selectedProduct.title}</h2>
                    <p>{selectedProduct.description}</p>
                    <p>Category: {selectedProduct.category}</p>
                    <button className="ms-gold-btn" onClick={() => addToCart(selectedProduct)}>
                      Add to Cart
                    </button>
                    <button className="ms-text-btn" onClick={() => setSelectedProduct(null)}>
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="ms-section" id="cart">
          <div className="ms-container">
            <div className="ms-section-heading">
              <div className="ms-eyebrow">Your Shopping Bag</div>
              <h2>Shopping Cart</h2>
            </div>
            <div className="ms-panel">
              {cart.length === 0 ? (
                <p>Your cart is empty.</p>
              ) : (
                <>
                  {cart.map((item) => (
                    <div className="ms-cart-row" key={item.id}>
                      <div>
                        <strong>{item.name}</strong>
                        <p>Quantity: {item.quantity}</p>
                      </div>
                      <button className="ms-text-btn" onClick={() => removeFromCart(item.id)}>
                        Remove
                      </button>
                    </div>
                  ))}
                  <p>All India orders: prepaid only. COD is not available.</p>
                  <button className="ms-gold-btn" onClick={submitCheckout}>
                    Continue to Prepaid Checkout
                  </button>
                </>
              )}
            </div>
          </div>
        </section>

        <section className="ms-section" id="piercing">
          <div className="ms-container">
            <div className="ms-section-heading">
              <div className="ms-eyebrow">Professional Piercing</div>
              <h2>Make Your Statement</h2>
              <p>Professional service with sterile, single-use supplies.</p>
            </div>
            <div className="ms-service-grid">
              {SERVICES.map((service) => (
                <div className="ms-service" key={service.name}>
                  <h3>{service.name}</h3>
                  <p>{service.description}</p>
                  <button
                    className="ms-text-btn"
                    onClick={() => {
                      setBookingService(service.name);
                      scrollTo("booking");
                    }}
                  >
                    Book This Service →
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="ms-section" id="booking">
          <div className="ms-container">
            <div className="ms-section-heading">
              <div className="ms-eyebrow">MISHTIKA Appointment</div>
              <h2>Book Your Piercing</h2>
              <p>Submit your booking request through the website.</p>
            </div>
            <form className="ms-panel" onSubmit={submitBooking}>
              <label>Choose Service</label>
              <select
                className="ms-field"
                value={bookingService}
                onChange={(event) => setBookingService(event.target.value)}
                required
              >
                <option value="">Select piercing service</option>
                {SERVICES.map((service) => (
                  <option key={service.name} value={service.name}>{service.name}</option>
                ))}
              </select>
              <label>Preferred Date</label>
              <input
                className="ms-field"
                type="date"
                value={bookingDate}
                onChange={(event) => setBookingDate(event.target.value)}
                min={new Date().toISOString().split("T")[0]}
                required
              />
              <label>Your Name</label>
              <input
                className="ms-field"
                value={bookingName}
                onChange={(event) => setBookingName(event.target.value)}
                placeholder="Enter your name"
                required
              />
              <label>Phone Number</label>
              <input
                className="ms-field"
                type="tel"
                value={bookingPhone}
                onChange={(event) => setBookingPhone(event.target.value)}
                placeholder="Enter phone number"
                pattern="[0-9]{10}"
                required
              />
              <button className="ms-gold-btn" type="submit">
                Submit Booking Request
              </button>
            </form>
          </div>
        </section>

        <section className="ms-section" id="contact">
          <div className="ms-container">
            <div className="ms-promo">
              <div className="ms-eyebrow">Customer Support</div>
              <h2>Buy Jewellery Get Free Piercing</h2>
              <p>WhatsApp support is available only for complaints.</p>
              <textarea
                className="ms-field"
                rows="4"
                placeholder="Write your complaint here..."
                value={complaint}
                onChange={(event) => setComplaint(event.target.value)}
              />
              <br />
              <button className="ms-gold-btn" onClick={openComplaintWhatsApp}>
                Submit Complaint on WhatsApp
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="ms-footer">
        <div className="ms-container">
          <div className="ms-logo">MISHTIKA</div>
          <p>Artificial Jewellery & Professional Piercing</p>
          <p>© {new Date().getFullYear()} MISHTIKA. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
