
import React, { useMemo, useState } from "react";

const PRODUCTS = [
  {
    id: 1,
    name: "Premium Jewellery",
    category: "Jewellery",
    price: null,
    image: "",
    description: "Premium artificial jewellery collection.",
  },
  {
    id: 2,
    name: "Earrings Collection",
    category: "Earrings",
    price: null,
    image: "",
    description: "Elegant earrings for every occasion.",
  },
  {
    id: 3,
    name: "Necklace Collection",
    category: "Necklaces",
    price: null,
    image: "",
    description: "Beautiful necklace designs.",
  },
  {
    id: 4,
    name: "Piercing Jewellery",
    category: "Piercing",
    price: null,
    image: "",
    description: "Jewellery for professional piercing.",
  },
];

const WHATSAPP_NUMBER = "918788115968";

export default function JewelleryShop({ products = PRODUCTS, onCheckout }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [cart, setCart] = useState([]);
  const [showCart, setShowCart] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [customer, setCustomer] = useState({
    name: "",
    phone: "",
    address: "",
    pinCode: "",
  });

  const categories = useMemo(
    () => ["All", ...new Set(products.map((item) => item.category))],
    [products]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((item) => {
      const matchesCategory =
        category === "All" || item.category === category;
      const matchesSearch = item.name
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [products, category, search]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const cartTotal = cart.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * item.quantity,
    0
  );

  const addToCart = (product) => {
    setCart((previous) => {
      const existing = previous.find((item) => item.id === product.id);

      if (existing) {
        return previous.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...previous, { ...product, quantity: 1 }];
    });
  };

  const updateQuantity = (id, change) => {
    setCart((previous) =>
      previous
        .map((item) =>
          item.id === id
            ? { ...item, quantity: item.quantity + change }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const openWhatsApp = (product) => {
    const message = encodeURIComponent(
      `Hello MISHTIKA, I want to enquire about ${product.name}.`
    );

    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${message}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const submitCheckout = (event) => {
    event.preventDefault();

    if (!onCheckout) return;

    onCheckout({
      customer,
      items: cart,
      total: cartTotal,
      paymentMethod: "PREPAID",
    });
  };

  const styles = {
    page: {
      minHeight: "100vh",
      background: "#0b0b0b",
      color: "#f5f0df",
      padding: "20px 14px 50px",
      fontFamily: "Arial, sans-serif",
    },
    heading: {
      color: "#D4AF37",
      textAlign: "center",
      fontSize: "28px",
      margin: "12px 0",
    },
    subtitle: {
      textAlign: "center",
      color: "#b8b09a",
      fontSize: "13px",
      marginBottom: "24px",
    },
    input: {
      width: "100%",
      boxSizing: "border-box",
      padding: "13px",
      background: "#171717",
      border: "1px solid #66521f",
      borderRadius: "8px",
      color: "#fff",
      marginBottom: "12px",
      fontSize: "15px",
    },
    button: {
      background: "#D4AF37",
      color: "#111",
      border: "none",
      borderRadius: "7px",
      padding: "11px 15px",
      fontWeight: "bold",
      cursor: "pointer",
    },
    secondary: {
      background: "#191919",
      color: "#D4AF37",
      border: "1px solid #D4AF37",
      borderRadius: "7px",
      padding: "10px 13px",
      cursor: "pointer",
    },
    grid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
      gap: "13px",
      marginTop: "18px",
    },
    card: {
      background: "#151515",
      border: "1px solid #39301a",
      borderRadius: "10px",
      padding: "11px",
      minWidth: 0,
    },
    image: {
      width: "100%",
      height: "145px",
      objectFit: "cover",
      borderRadius: "7px",
      background: "#242018",
    },
  };

  return (
    <main style={styles.page}>
      <h1 style={styles.heading}>MISHTIKA</h1>
      <p style={styles.subtitle}>
        Premium Artificial Jewellery Collection
      </p>

      <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>
        <button
          style={{ ...styles.button, flex: 1 }}
          onClick={() => {
            setShowCart(true);
            setShowCheckout(false);
          }}
        >
          Cart ({cartCount})
        </button>

        <button
          style={{ ...styles.secondary, flex: 1 }}
          onClick={() => {
            setShowCart(false);
            setShowCheckout(false);
            setSelectedProduct(null);
          }}
        >
          Continue Shopping
        </button>
      </div>

      {!showCart && !showCheckout && !selectedProduct && (
        <>
          <input
            style={styles.input}
            placeholder="Search jewellery..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <div
            style={{
              display: "flex",
              gap: 8,
              overflowX: "auto",
              paddingBottom: 8,
            }}
          >
            {categories.map((item) => (
              <button
                key={item}
                style={
                  category === item
                    ? styles.button
                    : styles.secondary
                }
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <div style={styles.grid}>
            {filteredProducts.map((product) => (
              <article key={product.id} style={styles.card}>
                {product.image ? (
                  <img
                    src={product.image}
                    alt={product.name}
                    style={styles.image}
                  />
                ) : (
                  <div
                    style={{
                      ...styles.image,
                      display: "grid",
                      placeItems: "center",
                      color: "#D4AF37",
                      fontSize: 13,
                    }}
                  >
                    MISHTIKA
                  </div>
                )}

                <h3 style={{ color: "#D4AF37", fontSize: 15 }}>
                  {product.name}
                </h3>

                <p style={{ color: "#aaa", fontSize: 12 }}>
                  {product.description}
                </p>

                <p style={{ fontSize: 13 }}>
                  {product.price == null
                    ? "Price coming soon"
                    : `₹${product.price}`}
                </p>

                <button
                  style={{ ...styles.secondary, width: "100%", marginBottom: 8 }}
                  onClick={() => setSelectedProduct(product)}
                >
                  View Details
                </button>

                <button
                  style={{ ...styles.button, width: "100%", marginBottom: 8 }}
                  onClick={() => addToCart(product)}
                >
                  Add to Cart
                </button>

                <button
                  style={{ ...styles.secondary, width: "100%" }}
                  onClick={() => openWhatsApp(product)}
                >
                  Enquire
                </button>
              </article>
            ))}
          </div>
        </>
      )}

      {selectedProduct && !showCart && !showCheckout && (
        <section style={styles.card}>
          <button
            style={styles.secondary}
            onClick={() => setSelectedProduct(null)}
          >
            Back to Shop
          </button>

          <h2 style={{ color: "#D4AF37" }}>
            {selectedProduct.name}
          </h2>

          {selectedProduct.image && (
            <img
              src={selectedProduct.image}
              alt={selectedProduct.name}
              style={{ ...styles.image, height: 240 }}
            />
          )}

          <p>{selectedProduct.description}</p>

          <p>
            {selectedProduct.price == null
              ? "Price coming soon"
              : `Price: ₹${selectedProduct.price}`}
          </p>

          <button
            style={styles.button}
            onClick={() => addToCart(selectedProduct)}
          >
            Add to Cart
          </button>

          <button
            style={{ ...styles.secondary, marginLeft: 8 }}
            onClick={() => openWhatsApp(selectedProduct)}
          >
            Enquire on WhatsApp
          </button>
        </section>
      )}

      {showCart && (
        <section>
          <h2 style={{ color: "#D4AF37" }}>Your Cart</h2>

          {cart.length === 0 && <p>Your cart is empty.</p>}

          {cart.map((item) => (
            <article
              key={item.id}
              style={{ ...styles.card, marginBottom: 12 }}
            >
              <h3>{item.name}</h3>
              <p>
                {item.price == null
                  ? "Price not available"
                  : `₹${item.price}`}
              </p>

              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <button
                  style={styles.secondary}
                  onClick={() => updateQuantity(item.id, -1)}
                >
                  −
                </button>

                <strong>{item.quantity}</strong>

                <button
                  style={styles.secondary}
                  onClick={() => updateQuantity(item.id, 1)}
                >
                  +
                </button>
              </div>
            </article>
          ))}

          <h3>Total: ₹{cartTotal}</h3>

          <p style={{ color: "#b8b09a", fontSize: 13 }}>
            All-India jewellery orders are prepaid only. Cash on Delivery
            is not available.
          </p>

          <button
            style={styles.button}
            disabled={
              cart.length === 0 ||
              cart.some((item) => item.price == null)
            }
            onClick={() => setShowCheckout(true)}
          >
            Continue to Checkout
          </button>
        </section>
      )}

      {showCheckout && (
        <section>
          <h2 style={{ color: "#D4AF37" }}>Checkout</h2>

          <form onSubmit={submitCheckout}>
            <input
              required
              style={styles.input}
              placeholder="Full Name"
              value={customer.name}
              onChange={(event) =>
                setCustomer({ ...customer, name: event.target.value })
              }
            />

            <input
              required
              type="tel"
              style={styles.input}
              placeholder="Mobile Number"
              value={customer.phone}
              onChange={(event) =>
                setCustomer({ ...customer, phone: event.target.value })
              }
            />

            <textarea
              required
              style={{ ...styles.input, minHeight: 85 }}
              placeholder="Full Delivery Address"
              value={customer.address}
              onChange={(event) =>
                setCustomer({ ...customer, address: event.target.value })
              }
            />

            <input
              required
              maxLength={6}
              inputMode="numeric"
              style={styles.input}
              placeholder="6-digit PIN Code"
              value={customer.pinCode}
              onChange={(event) =>
                setCustomer({
                  ...customer,
                  pinCode: event.target.value.replace(/\D/g, "").slice(0, 6),
                })
              }
            />

            <p>Payment method: Prepaid only</p>
            <p>Cash on Delivery: Not available</p>
            <p>Total: ₹{cartTotal}</p>

            <button
              type="submit"
              style={styles.button}
              disabled={!onCheckout || cart.length === 0}
            >
              {onCheckout
                ? "Submit Prepaid Order"
                : "Online Checkout Not Connected"}
            </button>
          </form>
        </section>
      )}
    </main>
  );
}
