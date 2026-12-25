import React, { useState } from "react";

const sections = [
  { id: "dashboard", label: "Dashboard", icon: "⌂" },
  { id: "products", label: "Products & Stock", icon: "◇" },
  { id: "orders", label: "Orders", icon: "▤" },
  { id: "bookings", label: "Piercing Bookings", icon: "✦" },
  { id: "customers", label: "Customers", icon: "♙" },
  { id: "artists", label: "Artists & Dealers", icon: "♧" },
  { id: "payments", label: "Payments", icon: "₹" },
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
    notice: {
      background: "#171717",
      border: "1px solid #3b321b",
      borderRadius: "10px",
      padding: "18px",
      marginTop: "22px",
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
                    <span style={styles.status}>Not Connected</span>
                  </button>
                ))}
              </div>

              <div style={styles.notice}>
                <h3 style={{ color: "#D4AF37", fontSize: "15px" }}>
                  Security Status
                </h3>
                <p style={styles.muted}>
                  Owner identity and MFA verification are handled by the
                  existing security gate.
                </p>
                <span style={styles.status}>Dashboard modules pending</span>
              </div>
            </>
          ) : (
            <>
              <h2 style={styles.heading}>{activeModule.title}</h2>
              <p style={styles.muted}>{activeModule.description}</p>

              <div style={styles.notice}>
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
