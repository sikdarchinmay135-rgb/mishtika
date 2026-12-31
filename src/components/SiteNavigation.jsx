import React, { useEffect, useState } from "react";

export default function SiteNavigation() {
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  useEffect(() => {
    const updateNavigation = () => {
      setCanGoBack(window.history.state?.mishtikaCanGoBack === true);
      setCanGoForward(window.history.state?.mishtikaCanGoForward === true);
    };

    window.addEventListener("popstate", updateNavigation);
    window.addEventListener("pageshow", updateNavigation);
    updateNavigation();

    return () => {
      window.removeEventListener("popstate", updateNavigation);
      window.removeEventListener("pageshow", updateNavigation);
    };
  }, []);

  return (
    <nav
      aria-label="MISHTIKA page navigation"
      style={{
        position: "fixed",
        bottom: "16px",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 9999,
        display: "flex",
        gap: "12px",
        padding: "10px",
        border: "1px solid #D4AF37",
        borderRadius: "40px",
        background: "#0b0b0b",
        boxShadow: "0 4px 20px rgba(0,0,0,0.45)",
      }}
    >
      <button
        type="button"
        onClick={() => window.history.back()}
        disabled={!canGoBack}
        style={buttonStyle(!canGoBack)}
      >
        ← Back
      </button>

      <button
        type="button"
        onClick={() => window.history.forward()}
        disabled={!canGoForward}
        style={buttonStyle(!canGoForward)}
      >
        Next →
      </button>
    </nav>
  );
}

function buttonStyle(disabled) {
  return {
    minWidth: "90px",
    padding: "11px 18px",
    border: "1px solid #D4AF37",
    borderRadius: "25px",
    background: disabled ? "#252525" : "#D4AF37",
    color: disabled ? "#888888" : "#0b0b0b",
    fontSize: "14px",
    fontWeight: 700,
    cursor: disabled ? "not-allowed" : "pointer",
  };
}
