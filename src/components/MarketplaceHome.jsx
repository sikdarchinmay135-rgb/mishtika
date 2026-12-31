
import React, { useMemo, useState } from "react";

const WHATSAPP_NUMBER = "918788115968";

const CATEGORIES = ["All", "Artificial Jewellery"];

const PRODUCTS = [];

const MALE_MODEL =
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=1000&q=90";

const FEMALE_MODEL =
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1000&q=90";

function getLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isAtLeast18(dateOfBirth) {
  if (!dateOfBirth) return false;

  const birth = new Date(`${dateOfBirth}T00:00:00`);
  const today = new Date();

  if (Number.isNaN(birth.getTime())) return false;

  let age = today.getFullYear() - birth.getFullYear();
  const monthDifference = today.getMonth() - birth.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birth.getDate())
  ) {
    age--;
  }

  return age >= 18;
}

export default function MarketplaceHome({
  listings = PRODUCTS,
  categories = CATEGORIES,
  piercingServices = [],
  serviceLoadError = "",
  onSelectListing,
  onCheckout,
  onBookPiercing,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [cart, setCart] = useState([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [complaint, setComplaint] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingMessage, setBookingMessage] = useState("");

  const [booking, setBooking] = useState({
    name: "",
    phone: "",
    date: "",
    time: "",
    dateOfBirth: "",
    address: "",
    pinCode: "",
    ageAttested: false,
    consentAccepted: false,
    customerNotes: "",
  });

  const availableCategories = useMemo(() => {
    const source = Array.isArray(categories) ? categories : CATEGORIES;

    const normalized = source
      .map((category) =>
        typeof category === "string"
          ? category
          : category?.name || category?.title || ""
      )
      .filter(Boolean);

    return normalized.includes("All")
      ? normalized
      : ["All", ...normalized];
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return (Array.isArray(listings) ? listings : []).filter((item) => {
      const category = item.category || "";
      const name = item.name || item.title || "";
      const description = item.description || "";

      const matchesCategory =
        selectedCategory === "All" ||
        category === selectedCategory;

      const matchesSearch =
        !query ||
        name.toLowerCase().includes(query) ||
        category.toLowerCase().includes(query) ||
        description.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [listings, searchQuery, selectedCategory]);

  const cartTotal = useMemo(
    () =>
      cart.reduce((total, item) => {
        const price = Number(item.price ?? item.selling_price ?? 0);
        return total + (Number.isFinite(price) ? price : 0) * item.quantity;
      }, 0),
    [cart]
  );

  const hasCartPrices =
    cart.length > 0 &&
    cart.every((item) => {
      const price = item.price ?? item.selling_price;
      return (
        price != null &&
        Number.isFinite(Number(price)) &&
        Number(price) >= 0
      );
    });

  const selectedService = piercingServices.find(
    (service) => service.id === selectedServiceId
  );

  // MISHTIKA internal navigation: add each in-page destination to browser history.
  const scrollTo = (id) => {
    const target = document.getElementById(id);
    if (!target) return;

    const nextHash = `#${id}`;
    const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;

    if (window.location.hash !== nextHash) {
      window.history.pushState(
        {
          ...(window.history.state || {}),
          mishtikaInternalNavigation: true,
        },
        "",
        nextUrl
      );

      window.dispatchEvent(new Event("mishtika:navigate"));
    }

    target.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const updateBooking = (field, value) => {
    setBooking((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const selectProduct = (item) => {
    setSelectedProduct(item);
    onSelectListing?.(item);

    window.setTimeout(() => scrollTo("product-details"), 50);
  };

  const addToCart = (item) => {
    setCart((previous) => {
      const existing = previous.find(
        (product) => product.id === item.id
      );

      if (existing) {
        return previous.map((product) =>
          product.id === item.id
            ? { ...product, quantity: product.quantity + 1 }
            : product
        );
      }

      return [...previous, { ...item, quantity: 1 }];
    });

    setSelectedProduct(null);
    window.setTimeout(() => scrollTo("cart"), 50);
  };

  const updateQuantity = (id, amount) => {
    setCart((previous) =>
      previous
        .map((item) =>
          item.id === id
            ? { ...item, quantity: item.quantity + amount }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const submitCheckout = () => {
    if (!cart.length) {
      alert("Your cart is empty.");
      return;
    }

    if (!hasCartPrices) {
      alert("Product prices are not available.");
      return;
    }

    if (!onCheckout) {
      alert(
        "Secure prepaid checkout is not connected yet. No order has been placed."
      );
      return;
    }

    onCheckout(cart);
  };

  const submitBooking = async (event) => {
    event.preventDefault();
    setBookingMessage("");

    if (!onBookPiercing) {
      setBookingMessage(
        "Online booking is not connected. Your request was not submitted."
      );
      return;
    }

    if (!selectedService) {
      setBookingMessage("Please select an active piercing service.");
      return;
    }

    if (!/^[0-9]{10}$/.test(booking.phone)) {
      setBookingMessage("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (!/^[0-9]{6}$/.test(booking.pinCode)) {
      setBookingMessage("Please enter a valid 6-digit Indian PIN code.");
      return;
    }

    if (booking.date < getLocalDate()) {
      setBookingMessage("Please select a future booking date.");
      return;
    }

    if (!booking.time) {
      setBookingMessage("Please select a booking time.");
      return;
    }

    if (!isAtLeast18(booking.dateOfBirth)) {
      setBookingMessage("Piercing booking requires the customer to be at least 18 years old.");
      return;
    }

    if (!booking.ageAttested) {
      setBookingMessage("Please confirm your age.");
      return;
    }

    if (!booking.consentAccepted) {
      setBookingMessage("Please accept the booking consent.");
      return;
    }

    setBookingLoading(true);

    try {
      const result = await onBookPiercing({
        name: booking.name.trim(),
        phone: booking.phone.trim(),
        address: booking.address.trim(),
        date: booking.date,
        time: booking.time,
        serviceId: selectedService.id,
        pinCode: booking.pinCode.trim(),
        dateOfBirth: booking.dateOfBirth,
        ageAttested: booking.ageAttested,
        consentAccepted: booking.consentAccepted,
        customerNotes: booking.customerNotes.trim(),
      });

      if (!result?.booking_id) {
        throw new Error(
          "Booking reference was not returned. Please contact MISHTIKA support before submitting again."
        );
      }

      setBookingMessage(
        `Booking request received. Reference: ${result.booking_id}`
      );

      setBooking({
        name: "",
        phone: "",
        date: "",
        time: "",
        dateOfBirth: "",
        address: "",
        pinCode: "",
        ageAttested: false,
        consentAccepted: false,
        customerNotes: "",
      });

      setSelectedServiceId("");
    } catch (error) {
      setBookingMessage(
        error?.message || "Booking request failed. Please try again."
      );
    } finally {
      setBookingLoading(false);
    }
  };

  const submitComplaint = () => {
    if (!complaint.trim()) {
      alert("Please write your complaint first.");
      return;
    }

    const message = encodeURIComponent(
      `MISHTIKA Customer Complaint:\n\n${complaint.trim()}`
    );

    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${message}`,
      "_blank",
      "noopener,noreferrer"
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
          background: rgba(11,11,11,.97);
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
        }

        .ms-gold-btn:hover { background: var(--gold-light); }
        .ms-gold-btn:disabled { opacity: .5; cursor: not-allowed; }

        .ms-outline-btn {
          border: 1px solid var(--gold);
          border-radius: 5px;
          padding: 12px 18px;
          background: transparent;
          color: var(--gold);
          font-weight: 700;
          cursor: pointer;
        }

        .ms-hero {
          position: relative;
          min-height: 540px;
          display: flex;
          align-items: center;
          overflow: hidden;
          isolation: isolate;
          background: #080808;
        }

        .ms-hero-models {
          position: absolute;
          inset: 0;
          z-index: -2;
          display: grid;
          grid-template-columns: 1fr 1fr;
        }

        .ms-hero-models img {
          width: 100%;
          height: 100%;
          min-height: 540px;
          object-fit: cover;
          object-position: center 30%;
        }

        .ms-hero::after {
          content: "";
          position: absolute;
          inset: 0;
          z-index: -1;
          background: linear-gradient(
            90deg,
            rgba(0,0,0,.96) 0%,
            rgba(0,0,0,.82) 35%,
            rgba(0,0,0,.35) 75%,
            rgba(0,0,0,.55) 100%
          );
        }

        .ms-hero-content {
          width: min(1180px,92%);
          margin: auto;
          padding: 85px 0;
        }

        .ms-eyebrow {
          color: var(--gold);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 3px;
          text-transform: uppercase;
        }

        .ms-hero h1 {
          font-size: clamp(38px,6vw,67px);
          line-height: 1.08;
          margin: 17px 0;
          max-width: 650px;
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

        .ms-section {
          padding: 55px 0;
          scroll-margin-top: 85px;
        }

        .ms-section-heading {
          text-align: center;
          margin-bottom: 28px;
        }

        .ms-section-heading h2 {
          color: var(--gold);
          font-size: clamp(25px,4vw,34px);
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
        }

        .ms-category {
          white-space: nowrap;
          border: 1px solid #393328;
          border-radius: 30px;
          padding: 10px 16px;
          background: #151515;
          color: #ddd;
          cursor: pointer;
        }

        .ms-category.active {
          background: var(--gold);
          color: #111;
          font-weight: 800;
        }

        .ms-search, .ms-field {
          width: 100%;
          margin: 7px 0;
          padding: 14px;
          border: 1px solid #393328;
          border-radius: 6px;
          background: #151515;
          color: white;
          font-size: 14px;
        }

        .ms-search:focus, .ms-field:focus {
          outline: 1px solid var(--gold);
          border-color: var(--gold);
        }

        .ms-grid {
          display: grid;
          grid-template-columns: repeat(3,minmax(0,1fr));
          gap: 20px;
        }

        .ms-card {
          overflow: hidden;
          border: 1px solid #302a1d;
          border-radius: 9px;
          background: var(--panel);
        }

        .ms-card-image {
          height: 245px;
          overflow: hidden;
          background: #202020;
        }

        .ms-card-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform .3s ease;
        }

        .ms-card:hover .ms-card-image img { transform: scale(1.04); }

        .ms-card-body { padding: 17px; }

        .ms-tag {
          color: var(--gold);
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 1.5px;
          font-weight: 800;
        }

        .ms-card h3 { font-size: 16px; margin: 9px 0; }

        .ms-card p, .ms-service p {
          color: #aaa;
          font-size: 12px;
          line-height: 1.6;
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

        .ms-price {
          color: var(--gold);
          font-weight: 800;
          font-size: 15px;
        }

        .ms-service-grid {
          display: grid;
          grid-template-columns: repeat(4,minmax(0,1fr));
          gap: 14px;
        }

        .ms-service, .ms-panel {
          border: 1px solid #393328;
          background: #151515;
          border-radius: 8px;
          padding: 20px;
        }

        .ms-service h3 { color: var(--gold); }

        .ms-panel {
          margin-top: 22px;
          scroll-margin-top: 90px;
        }

        .ms-panel h2 { color: var(--gold); }

        .ms-form {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
          gap: 12px;
        }

        .ms-form button { grid-column: 1 / -1; }

        .ms-check {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          color: #ddd;
          font-size: 13px;
          line-height: 1.5;
          padding: 8px 0;
          grid-column: 1 / -1;
        }

        .ms-check input {
          accent-color: var(--gold);
          margin-top: 3px;
        }

        .ms-message {
          grid-column: 1 / -1;
          padding: 12px;
          border: 1px solid #66551f;
          border-radius: 6px;
          color: var(--gold-light);
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .ms-empty {
          grid-column: 1 / -1;
          padding: 35px;
          text-align: center;
          color: #aaa;
        }

        .ms-promo {
          padding: 35px 25px;
          text-align: center;
          border: 1px solid rgba(212,175,55,.45);
          border-radius: 10px;
          background: #15130e;
        }

        .ms-promo h2 { color: var(--gold); }

        .ms-cart-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 12px 0;
          border-bottom: 1px solid #302a1d;
        }

        .ms-quantity-controls {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .ms-cart-total {
          display: flex;
          justify-content: space-between;
          margin-top: 20px;
          padding-top: 15px;
          border-top: 1px solid var(--gold);
          font-weight: 800;
          color: var(--gold);
        }

        .ms-footer {
          border-top: 1px solid #302a1d;
          padding: 30px 0;
          color: #999;
          font-size: 12px;
          text-align: center;
        }

        @media(max-width:760px) {
          .ms-nav { min-height: 64px; }
          .ms-nav-links { display: none; }
          .ms-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
            gap: 12px;
          }
          .ms-card-image { height: 175px; }
          .ms-service-grid {
            grid-template-columns: repeat(2,minmax(0,1fr));
          }
          .ms-section { padding: 40px 0; }
          .ms-hero { min-height: 470px; }
          .ms-hero-models img { min-height: 470px; }
          .ms-hero-content { padding: 65px 0; }
        }

        @media(max-width:390px) {
          .ms-grid, .ms-service-grid, .ms-form {
            grid-template-columns: 1fr;
          }
          .ms-card-image { height: 230px; }
          .ms-hero { min-height: 440px; }
          .ms-hero-models img { min-height: 440px; }
          .ms-hero h1 { font-size: 38px; }
        }

        @media(prefers-reduced-motion: reduce) {
          .mishtika-home *, .mishtika-home *::before,
          .mishtika-home *::after {
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
          }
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
            onClick={() => scrollTo("booking")}
          >
            Book Now
          </button>
        </div>
      </header>

      <section className="ms-hero" id="home">
        <div className="ms-hero-models" aria-hidden="true">
          <img src={MALE_MODEL} alt="" loading="eager" />
          <img src={FEMALE_MODEL} alt="" loading="eager" />
        </div>

        <div className="ms-hero-content">
          <div className="ms-eyebrow">Discover the MISHTIKA Experience</div>
          <h1>Your Style.<br />Your <span>Statement.</span></h1>
          <p>
            Explore beautiful artificial jewellery and professional
            piercing services with MISHTIKA.
          </p>

          <div className="ms-hero-actions">
            <button className="ms-gold-btn" onClick={() => scrollTo("shop")}>
              Explore Jewellery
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
              <h2>Artificial Jewellery</h2>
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
              {availableCategories.map((category) => (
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
                  const price = item.price ?? item.selling_price;

                  return (
                    <article className="ms-card" key={item.id}>
                      <div className="ms-card-image">
                        <img
                          src={item.image || item.image_url}
                          alt={item.name || item.title || "Jewellery"}
                          loading="lazy"
                        />
                      </div>

                      <div className="ms-card-body">
                        <div className="ms-tag">{item.category}</div>
                        <h3>{item.name || item.title}</h3>
                        <p>{item.description}</p>

                        <div className="ms-card-footer">
                          {price != null ? (
                            <span className="ms-price">
                              ₹{Number(price).toLocaleString("en-IN")}
                            </span>
                          ) : (
                            <span className="ms-tag">Jewellery</span>
                          )}

                          <button className="ms-text-btn" onClick={() => selectProduct(item)}>
                            Product Details →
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
                <div className="ms-eyebrow">Product Information</div>
                <h2>{selectedProduct.name || selectedProduct.title}</h2>

                {(selectedProduct.image || selectedProduct.image_url) && (
                  <div className="ms-card-image">
                    <img
                      src={selectedProduct.image || selectedProduct.image_url}
                      alt={selectedProduct.name || selectedProduct.title || "Jewellery"}
                    />
                  </div>
                )}

                <p>{selectedProduct.description}</p>

                {(selectedProduct.price != null || selectedProduct.selling_price != null) && (
                  <h3 className="ms-price">
                    ₹{Number(selectedProduct.price ?? selectedProduct.selling_price).toLocaleString("en-IN")}
                  </h3>
                )}

                <button className="ms-gold-btn" onClick={() => addToCart(selectedProduct)}>
                  Add to Cart
                </button>

                <button className="ms-text-btn" onClick={() => setSelectedProduct(null)}>
                  Close
                </button>
              </div>
            )}

            <div className="ms-panel" id="cart">
              <div className="ms-eyebrow">Shopping Cart</div>
              <h2>Your Cart</h2>

              {cart.length === 0 ? (
                <p>Your cart is empty.</p>
              ) : (
                cart.map((item) => (
                  <div key={item.id} className="ms-cart-row">
                    <div>
                      <strong>{item.name || item.title}</strong>
                      {(item.price != null || item.selling_price != null) && (
                        <p className="ms-price">
                          ₹{Number(item.price ?? item.selling_price).toLocaleString("en-IN")}
                        </p>
                      )}
                    </div>

                    <div className="ms-quantity-controls">
                      <button
                        className="ms-text-btn"
                        onClick={() => updateQuantity(item.id, -1)}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <strong>{item.quantity}</strong>
                      <button
                        className="ms-text-btn"
                        onClick={() => updateQuantity(item.id, 1)}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}

              {cart.length > 0 && (
                hasCartPrices ? (
                  <div className="ms-cart-total">
                    <span>Subtotal</span>
                    <span>₹{cartTotal.toLocaleString("en-IN")}</span>
                  </div>
                ) : (
                  <p>Complete product pricing is not available yet.</p>
                )
              )}

              <p>All India jewellery orders: prepaid payment only. COD is not available.</p>
              <p>Prepaid checkout is not active yet. No order or payment will be created.</p>

              <button
                className="ms-gold-btn"
                onClick={submitCheckout}
                disabled={!cart.length || !hasCartPrices || !onCheckout}
              >
                Prepaid Checkout (Not Yet Available)
              </button>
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

            {serviceLoadError && (
              <div className="ms-message" role="alert">
                {serviceLoadError}
              </div>
            )}

            <div className="ms-service-grid">
              {piercingServices.length === 0 ? (
                <div className="ms-empty">
                  No active piercing services are currently available.
                </div>
              ) : (
                piercingServices.map((service) => (
                  <div className="ms-service" key={service.id}>
                    <h3>{service.name}</h3>
                    <p>{service.category || "Professional piercing"}</p>
                    {service.duration_minutes ? (
                      <p>Duration: {service.duration_minutes} minutes</p>
                    ) : null}

                    <button
                      className="ms-text-btn"
                      onClick={() => {
                        setSelectedServiceId(service.id);
                        scrollTo("booking");
                      }}
                    >
                      Select Service →
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <section className="ms-section" id="booking">
          <div className="ms-container">
            <div className="ms-section-heading">
              <div className="ms-eyebrow">MISHTIKA Booking</div>
              <h2>Book Your Piercing</h2>
              <p>Send your booking request through the website.</p>
            </div>

            <form className="ms-panel ms-form" onSubmit={submitBooking}>
              <input
                className="ms-field"
                placeholder="Full Name"
                autoComplete="name"
                required
                value={booking.name}
                onChange={(event) => updateBooking("name", event.target.value)}
              />

              <input
                className="ms-field"
                placeholder="10-digit Mobile Number"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                required
                value={booking.phone}
                onChange={(event) =>
                  updateBooking("phone", event.target.value.replace(/\D/g, "").slice(0, 10))
                }
              />

              <select
                className="ms-field"
                required
                value={selectedServiceId}
                onChange={(event) => setSelectedServiceId(event.target.value)}
              >
                <option value="">Select Piercing Service</option>
                {piercingServices.map((service) => (
                  <option key={service.id} value={service.id}>
                    {service.name}
                  </option>
                ))}
              </select>

              <input
                className="ms-field"
                type="date"
                required
                min={getLocalDate()}
                value={booking.date}
                onChange={(event) => updateBooking("date", event.target.value)}
              />

              <input
                className="ms-field"
                type="time"
                required
                min="09:00"
                max="17:30"
                value={booking.time}
                onChange={(event) => updateBooking("time", event.target.value)}
              />

              <input
                className="ms-field"
                type="date"
                required
                max={getLocalDate()}
                value={booking.dateOfBirth}
                onChange={(event) => updateBooking("dateOfBirth", event.target.value)}
              />

              <input
                className="ms-field"
                placeholder="6-digit PIN Code"
                inputMode="numeric"
                autoComplete="postal-code"
                required
                value={booking.pinCode}
                onChange={(event) =>
                  updateBooking("pinCode", event.target.value.replace(/\D/g, "").slice(0, 6))
                }
              />

              <input
                className="ms-field"
                placeholder="Service Address"
                autoComplete="street-address"
                required
                value={booking.address}
                onChange={(event) => updateBooking("address", event.target.value)}
              />

              <textarea
                className="ms-field"
                rows="3"
                placeholder="Additional notes (optional)"
                value={booking.customerNotes}
                onChange={(event) => updateBooking("customerNotes", event.target.value)}
              />

              <label className="ms-check">
                <input
                  type="checkbox"
                  checked={booking.ageAttested}
                  onChange={(event) => updateBooking("ageAttested", event.target.checked)}
                />
                I confirm that I am at least 18 years old.
              </label>

              <label className="ms-check">
                <input
                  type="checkbox"
                  checked={booking.consentAccepted}
                  onChange={(event) => updateBooking("consentAccepted", event.target.checked)}
                />
                I have read and accept the piercing booking consent and understand that my request is subject to confirmation.
              </label>

              {bookingMessage && (
                <div className="ms-message" role="status" aria-live="polite">
                  {bookingMessage}
                </div>
              )}

              <button
                className="ms-gold-btn"
                type="submit"
                disabled={bookingLoading || piercingServices.length === 0}
              >
                {bookingLoading ? "Submitting Request..." : "Submit Booking Request"}
              </button>
            </form>
          </div>
        </section>

        <section className="ms-section" id="contact">
          <div className="ms-container">
            <div className="ms-promo">
              <div className="ms-eyebrow">Your MISHTIKA Journey</div>
              <h2>Buy Jewellery Get Free Piercing</h2>
              <p>Explore our jewellery and professional piercing services.</p>
              <button className="ms-gold-btn" onClick={() => scrollTo("booking")}>
                Book Through Website
              </button>
            </div>

            <div className="ms-panel" id="complaint">
              <h2>Customer Complaint</h2>
              <p>WhatsApp support is available only for customer complaints.</p>

              <textarea
                className="ms-field"
                rows="4"
                placeholder="Write your complaint here..."
                value={complaint}
                onChange={(event) => setComplaint(event.target.value)}
              />

              <button className="ms-gold-btn" onClick={submitComplaint}>
                Submit Complaint on WhatsApp
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="ms-footer">
        <div className="ms-container">
          <div className="ms-logo">MISHTIKA</div>
          <p>MISHTIKA ARTIFICIAL JEWELLERY AND PIERCING</p>
          <p>Artificial Jewellery & Professional Piercing</p>
          <p>© {new Date().getFullYear()} MISHTIKA. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
