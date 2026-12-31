
import React, { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "mishtika-site-navigation-v2";

function getCurrentPageKey() {
  const safeHash = /^#[a-zA-Z][a-zA-Z0-9_-]*$/.test(
    window.location.hash
  )
    ? window.location.hash
    : "";

  return `${window.location.pathname}${safeHash}`;
}

function readNavigation() {
  try {
    const saved = JSON.parse(
      window.sessionStorage.getItem(STORAGE_KEY) || "null"
    );

    if (
      saved &&
      Array.isArray(saved.entries) &&
      Number.isInteger(saved.index)
    ) {
      return saved;
    }
  } catch {
    // Start a fresh navigation history if saved data is invalid.
  }

  return null;
}

function saveNavigation(entries, index) {
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ entries, index })
    );
  } catch {
    // Navigation still works for the current page.
  }
}

export default function SiteNavigation() {
  const [navigation, setNavigation] = useState({
    entries: [],
    index: 0,
    ready: false,
  });

  const syncNavigation = useCallback(() => {
    const currentKey = getCurrentPageKey();

    setNavigation((previous) => {
      if (!previous.ready) {
        return previous;
      }

      const entries = [...previous.entries];
      let index = previous.index;

      if (entries[index + 1] === currentKey) {
        index += 1;
      } else if (entries[index - 1] === currentKey) {
        index -= 1;
      } else if (entries[index] !== currentKey) {
        entries.splice(index + 1);
        entries.push(currentKey);
        index = entries.length - 1;
      }

      saveNavigation(entries, index);

      return {
        entries,
        index,
        ready: true,
      };
    });
  }, []);

  useEffect(() => {
    const currentKey = getCurrentPageKey();
    const saved = readNavigation();

    let entries = [currentKey];
    let index = 0;

    if (saved && saved.entries.length > 0) {
      const savedIndex = Math.min(
        Math.max(saved.index, 0),
        saved.entries.length - 1
      );

      if (saved.entries[savedIndex] === currentKey) {
        entries = saved.entries;
        index = savedIndex;
      } else {
        const matchingIndex =
          saved.entries.lastIndexOf(currentKey);

        if (matchingIndex >= 0) {
          entries = saved.entries;
          index = matchingIndex;
        } else {
          const sameOriginReferrer =
            document.referrer &&
            new URL(document.referrer).origin ===
              window.location.origin;

          if (sameOriginReferrer) {
            entries = saved.entries.slice(0, savedIndex + 1);
            entries.push(currentKey);
            index = entries.length - 1;
          }
        }
      }
    }

    saveNavigation(entries, index);

    setNavigation({
      entries,
      index,
      ready: true,
    });

    window.addEventListener("popstate", syncNavigation);
    window.addEventListener("hashchange", syncNavigation);
    window.addEventListener("pageshow", syncNavigation);

    return () => {
      window.removeEventListener("popstate", syncNavigation);
      window.removeEventListener("hashchange", syncNavigation);
      window.removeEventListener("pageshow", syncNavigation);
    };
  }, [syncNavigation]);

  const canGoBack =
    navigation.ready && navigation.index > 0;

  const canGoForward =
    navigation.ready &&
    navigation.index < navigation.entries.length - 1;

  const handleBack = () => {
    if (canGoBack) {
      window.history.back();
    }
  };

  const handleForward = () => {
    if (canGoForward) {
      window.history.forward();
    }
  };

  const buttonStyle = (disabled) => ({
    minWidth: "90px",
    padding: "11px 18px",
    border: "1px solid #D4AF37",
    borderRadius: "25px",
    background: disabled ? "#252525" : "#D4AF37",
    color: disabled ? "#888888" : "#0b0b0b",
    fontSize: "14px",
    fontWeight: 700,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.65 : 1,
    transition: "all 0.2s ease",
  });

  return (
    <nav
      aria-label="MISHTIKA page navigation"
      style={{
        position: "fixed",
        bottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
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
        onClick={handleBack}
        disabled={!canGoBack}
        aria-label="Go to previous MISHTIKA page"
        style={buttonStyle(!canGoBack)}
      >
        ← Back
      </button>

      <button
        type="button"
        onClick={handleForward}
        disabled={!canGoForward}
        aria-label="Go to next MISHTIKA page"
        style={buttonStyle(!canGoForward)}
      >
        Next →
      </button>
    </nav>
  );
}
