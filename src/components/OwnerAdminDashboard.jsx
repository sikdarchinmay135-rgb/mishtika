
import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";
import ArtistsDealersAdmin from "./ArtistsDealersAdmin.jsx";

const sections = [
  { id: "dashboard", label: "Dashboard", icon: "⌂" },
  { id: "products", label: "Products & Stock", icon: "◇" },
  { id: "orders", label: "Orders", icon: "▤" },
  { id: "bookings", label: "Piercing Bookings", icon: "✦" },
  { id: "customers", label: "Customers", icon: "♙" },
  { id: "artists", label: "Artists & Dealers", icon: "♧" },
  { id: "payments", label: "Payments", icon: "₹" },
  { id: "reviews", label: "Reviews", icon: "★" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

const modules = {
  products: {
    title: "Products & Stock",
    description: "Manage jewellery products and inventory.",
  },
  orders: {
    title: "Orders",
    description: "Customer orders and order management.",
  },
  bookings: {
    title: "Piercing Bookings",
    description: "Manage piercing appointments and service requests.",
  },
  customers: {
    title: "Customers",
    description: "Customer information and account management.",
  },
  artists: {
    title: "Artists & Dealers",
    description: "Artist profiles, service areas and dealer management.",
  },
  payments: {
    title: "Payments",
    description: "Payment records and transaction management.",
  },
  settings: {
    title: "Settings",
    description: "MISHTIKA store and administration settings.",
  },
};

const statusOptions = ["pending", "published", "rejected", "all"];

function ReviewQueue() {
  const [status, setStatus] = useState("pending");
  const [artistReviews, setArtistReviews] = useState([]);
  const [productReviews, setProductReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke("owner-change-approval", {
          body: {
            action: "list_review_moderation_queue",
            status,
            limit: 25,
            offset: 0,
          },
        });

      if (functionError) {
        throw new Error(
          functionError.message || "Review queue request failed."
        );
      }

      if (!data?.ok) {
        throw new Error(
          data?.error || data?.message || "Unable to load reviews."
        );
      }

      setArtistReviews(data.artist_service_reviews || []);
      setProductReviews(data.storefront_product_reviews || []);
      setLoaded(true);
    } catch (err) {
      setArtistReviews([]);
      setProductReviews([]);
      setError(err?.message || "Review queue could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const cardStyle = {
    background: "#151515",
    border: "1px solid #35302a",
    borderRadius: "10px",
    padding: "15px",
    marginTop: "12px",
  };

  const muted = {
    color: "#aaa",
    fontSize: "12px",
    lineHeight: 1.6,
    overflowWrap: "anywhere",
  };

  const renderReview = (review, type) => (
    <article key={`${type}-${review.id}`} style={cardStyle}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "10px",
          flexWrap: "wrap",
        }}
      >
        <strong style={{ color: "#D4AF37", fontSize: "13px" }}>
          {type === "artist" ? "Piercing Service Review" : "Product Review"}
        </strong>

        <span
          style={{
            color: "#e5c76b",
            border: "1px solid #665526",
            borderRadius: "20px",
            padding: "3px 8px",
            fontSize: "10px",
          }}
        >
          {review.moderation_status || "unknown"}
        </span>
      </div>

      <h4 style={{ color: "#fff", margin: "12px 0 5px" }}>
        {review.title ||
          review.service_name_snapshot ||
          review.product_name_snapshot ||
          "Customer review"}
      </h4>

      <div style={{ color: "#D4AF37", fontSize: "15px" }}>
        {"★".repeat(Math.max(0, Math.min(5, Number(review.rating) || 0)))}
        <span style={{ color: "#777" }}>
          {"☆".repeat(
            5 - Math.max(0, Math.min(5, Number(review.rating) || 0))
          )}
        </span>
      </div>

      <p style={{ color: "#ddd", fontSize: "13px", lineHeight: 1.6 }}>
        {review.review_text || "No written review."}
      </p>

      <div style={muted}>
        {type === "artist" && (
          <div>Artist: {review.artist_name_snapshot || "Not available"}</div>
        )}
        {type === "product" && (
          <div>Product: {review.product_name_snapshot || "Not available"}</div>
        )}
        <div>
          Verified:{" "}
          {review.verified_booking === true ||
          review.verified_purchase === true
            ? "Yes"
            : "Not confirmed"}
        </div>
        <div>Review ID: {review.id}</div>
        {review.created_at && (
          <div>
            Submitted: {new Date(review.created_at).toLocaleString("en-IN")}
          </div>
        )}
      </div>
    </article>
  );

  return (
    <section>
      <h2 style={{ color: "#D4AF37", fontSize: "23px" }}>
        Review Moderation
      </h2>

      <p style={muted}>
        Customer product and piercing reviews. Only verified Owner sessions
        can access this queue. This screen is read-only.
      </p>

      <div
        style={{
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
          alignItems: "center",
          margin: "18px 0",
        }}
      >
        <label htmlFor="review-status" style={muted}>
          Review status
        </label>

        <select
          id="review-status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          style={{
            background: "#171717",
            color: "#D4AF37",
            border: "1px solid #665526",
            borderRadius: "7px",
            padding: "10px",
          }}
        >
          {statusOptions.map((item) => (
            <option key={item} value={item}>
              {item.toUpperCase()}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={loadReviews}
          disabled={loading}
          style={{
            background: "#292313",
            color: "#D4AF37",
            border: "1px solid #806923",
            borderRadius: "7px",
            padding: "10px 14px",
            cursor: loading ? "wait" : "pointer",
          }}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            background: "#2a1717",
            color: "#ffb5b5",
            border: "1px solid #663333",
            borderRadius: "8px",
            padding: "12px",
            fontSize: "12px",
          }}
        >
          {error}
        </div>
      )}

      {!error && loading && <p style={muted}>Loading review queue...</p>}

      {!loading && !error && loaded && (
        <>
          <div style={cardStyle}>
            <strong style={{ color: "#D4AF37" }}>
              Piercing reviews: {artistReviews.length}
            </strong>
            <span style={{ color: "#888", margin: "0 12px" }}>|</span>
            <strong style={{ color: "#D4AF37" }}>
              Product reviews: {productReviews.length}
            </strong>
          </div>

          <h3 style={{ color: "#D4AF37", marginTop: "24px" }}>
            Piercing Service Reviews
          </h3>

          {artistReviews.length ? (
            artistReviews.map((review) => renderReview(review, "artist"))
          ) : (
            <p style={muted}>No reviews in this status.</p>
          )}

          <h3 style={{ color: "#D4AF37", marginTop: "28px" }}>
            Storefront Product Reviews
          </h3>

          {productReviews.length ? (
            productReviews.map((review) => renderReview(review, "product"))
          ) : (
            <p style={muted}>No reviews in this status.</p>
          )}
        </>
      )}

      <div
        style={{
          ...cardStyle,
          borderColor: "#665526",
          color: "#c8b77d",
          fontSize: "12px",
          lineHeight: 1.6,
        }}
      >
        Approve/Reject is intentionally unavailable here. The existing
        Owner approval and OTP delivery workflow must be verified first.
        No review is changed by viewing this queue.
      </div>
    </section>
  );
}

export default function OwnerAdminDashboard({ onSignOut }) {
  const [activeSection, setActiveSection] = useState("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);

  const activeModule = modules[activeSection];

  const styles = {
    page: {
      minHeight: "100vh",
      background: "#0b0b0b",
      color: "#f5f5f5",
      fontFamily: "Arial, sans-serif",
    },
    header: {
      background: "#111",
      borderBottom: "1px solid #3b321b",
      padding: "16px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "12px",
    },
    brand: {
      color: "#D4AF37",
      fontSize: "19px",
      fontWeight: "800",
      letterSpacing: "1px",
      margin: 0,
    },
    subtitle: {
      color: "#999",
      fontSize: "11px",
      marginTop: "5px",
    },
    layout: {
      display: "flex",
      minHeight: "calc(100vh - 65px)",
    },
    sidebar: {
      width: "235px",
      flexShrink: 0,
      background: "#101010",
      borderRight: "1px solid #292929",
      padding: "18px 12px",
    },
    navButton: (active) => ({
      width: "100%",
      display: "flex",
      alignItems: "center",
      gap: "12px",
      padding: "13px 12px",
      marginBottom: "5px",
      border: active ? "1px solid #806923" : "1px solid transparent",
      borderRadius: "8px",
      background: active ? "#292313" : "transparent",
      color: active ? "#D4AF37" : "#ccc",
      textAlign: "left",
      fontSize: "13px",
      cursor: "pointer",
    }),
    main: {
      flex: 1,
      minWidth: 0,
      padding: "22px",
    },
    heading: {
      color: "#D4AF37",
      fontSize: "23px",
      margin: "0 0 8px",
    },
    muted: {
      color: "#999",
      fontSize: "13px",
      lineHeight: 1.6,
    },
    grid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
      gap: "14px",
      marginTop: "24px",
    },
    card: {
      background: "#151515",
      border: "1px solid #35302a",
      borderRadius: "10px",
      padding: "18px",
      textAlign: "left",
      color: "#fff",
      cursor: "pointer",
      minHeight: "105px",
    },
    cardTitle: {
      color: "#D4AF37",
      fontSize: "14px",
      fontWeight: "700",
      marginBottom: "12px",
    },
    status: {
      display: "inline-block",
      color: "#aaa",
      fontSize: "11px",
      border: "1px solid #444",
      borderRadius: "20px",
      padding: "5px 9px",
    },
    signOut: {
      background: "transparent",
      border: "1px solid #806923",
      borderRadius: "7px",
      color: "#D4AF37",
      padding: "9px 13px",
      cursor: "pointer",
      fontSize: "12px",
    },
    mobileMenu: {
      display: "none",
      background: "#292313",
      color: "#D4AF37",
      border: "1px solid #806923",
      borderRadius: "7px",
      padding: "8px 11px",
      cursor: "pointer",
    },
  };

  return (
    <div style={styles.page}>
      <style>{`
        @media (max-width: 700px) {
          .admin-layout { display: block !important; }
          .admin-sidebar {
            display: none;
            width: 100% !important;
            border-right: 0 !important;
            border-bottom: 1px solid #292929;
          }
          .admin-sidebar.open { display: block; }
          .admin-main { padding: 18px 14px !important; }
          .admin-mobile-menu { display: block !important; }
        }
      `}</style>

      <header style={styles.header}>
        <div>
          <h1 style={styles.brand}>MISHTIKA</h1>
          <div style={styles.subtitle}>OWNER ADMIN PANEL</div>
        </div>

        <div style={{ display: "flex", gap: "9px", alignItems: "center" }}>
          <button
            className="admin-mobile-menu"
            style={styles.mobileMenu}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? "Close Menu" : "Menu"}
          </button>

          <button
            style={styles.signOut}
            onClick={() => onSignOut?.()}
          >
            Sign Out
          </button>
        </div>
      </header>

      <div className="admin-layout" style={styles.layout}>
        <aside
          className={`admin-sidebar ${menuOpen ? "open" : ""}`}
          style={styles.sidebar}
        >
          <div style={styles.subtitle}>ADMINISTRATION</div>

          <nav style={{ marginTop: "15px" }}>
            {sections.map((section) => (
              <button
                key={section.id}
                style={styles.navButton(activeSection === section.id)}
                onClick={() => {
                  setActiveSection(section.id);
                  setMenuOpen(false);
                }}
              >
                <span style={{ fontSize: "17px" }}>{section.icon}</span>
                {section.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="admin-main" style={styles.main}>
          {activeSection === "dashboard" ? (
            <>
              <h2 style={styles.heading}>Owner Dashboard</h2>
              <p style={styles.muted}>
                Welcome to MISHTIKA administration.
              </p>

              <div style={styles.grid}>
                {sections.slice(1).map((section) => (
                  <button
                    key={section.id}
                    style={styles.card}
                    onClick={() => setActiveSection(section.id)}
                  >
                    <div style={styles.cardTitle}>
                      {section.icon} {section.label}
                    </div>
                    <span style={styles.status}>
                      {section.id === "reviews"
                        ? "Review Queue"
                        : section.id === "artists"
                        ? "Artists & Dealers"
                        : "Not Connected"}
                    </span>
                  </button>
                ))}
              </div>

              <div
                style={{
                  background: "#171717",
                  border: "1px solid #3b321b",
                  borderRadius: "10px",
                  padding: "18px",
                  marginTop: "22px",
                }}
              >
                <h3 style={{ color: "#D4AF37", fontSize: "15px" }}>
                  Security Status
                </h3>
                <p style={styles.muted}>
                  Owner identity and MFA verification are handled by the
                  existing security gate.
                </p>
                <span style={styles.status}>
                  Dashboard modules pending
                </span>
              </div>
            </>
          ) : activeSection === "reviews" ? (
            <ReviewQueue />
          ) : activeSection === "artists" ? (
            <ArtistsDealersAdmin />
          ) : (
            <>
              <h2 style={styles.heading}>{activeModule.title}</h2>
              <p style={styles.muted}>{activeModule.description}</p>

              <div
                style={{
                  background: "#171717",
                  border: "1px solid #3b321b",
                  borderRadius: "10px",
                  padding: "18px",
                  marginTop: "22px",
                }}
              >
                <h3 style={{ color: "#D4AF37", fontSize: "15px" }}>
                  Module Not Connected
                </h3>
                <p style={styles.muted}>
                  This section is currently a dashboard placeholder.
                  No customer records, orders, bookings, payments or stock
                  data are being displayed or changed.
                </p>
                <span style={styles.status}>Read-only placeholder</span>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
