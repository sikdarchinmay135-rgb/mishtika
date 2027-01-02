
import React, { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "mishtika-site-navigation-v4";
const ENTRY_MARKER = "mishtikaInternalNavigation";

function getCurrentPageKey() {
  const path =
    window.location.pathname.replace(/\/+$/, "") || "/";

  const hash = /^#[a-zA-Z][a-zA-Z0-9_-]*$/.test(
    window.location.hash
  )
    ? window.location.hash
    : "";

  return `${path}${hash}`;
}

function readNavigation() {
  try {
    const saved = JSON.parse(
      window.sessionStorage.getItem(STORAGE_KEY) || "null"
    );

    if (
      saved &&
      Array.isArray(saved.entries) &&
      Number.isInteger(saved.index) &&
      saved.entries.length > 0 &&
      saved.entries.every(
        (entry) => typeof entry === "string"
      ) &&
      saved.index >= 0 &&
      saved.index < saved.entries.length
    ) {
      return saved;
    }
  } catch {
    // Ignore invalid storage.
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
    // Navigation remains usable for the current session.
  }
}

function markCurrentEntry() {
  const state = window.history.state || {};

  if (state[ENTRY_MARKER] === true) {
    return true;
  }

  window.history.replaceState(
    {
      ...state,
      [ENTRY_MARKER]: true,
    },
    "",
    window.location.href
  );

  return false;
}

export default function SiteNavigation() {
  const [navigation, setNavigation] = useState({
    entries: [],
    index: 0,
    ready: false,
  });

  const syncNavigation = useCallback((eventType) => {
    // Native hash navigation must also be marked as MISHTIKA
    // navigation before synchronizing the navigation history.
    if (eventType === "hashchange") {
      markCurrentEntry();
    }

    const currentKey = getCurrentPageKey();

    setNavigation((previous) => {
      if (!previous.ready) return previous;

      let entries = [...previous.entries];
      let index = previous.index;

      if (eventType === "mishtika:navigate") {
        if (entries[index] !== currentKey) {
          entries = entries.slice(0, index + 1);
          entries.push(currentKey);
          index = entries.length - 1;
        }
      } else if (
        eventType === "popstate" ||
        eventType === "hashchange"
      ) {
        if (entries[index] === currentKey) {
          // Already synchronized.
        } else if (entries[index - 1] === currentKey) {
          index--;
        } else if (entries[index + 1] === currentKey) {
          index++;
        } else {
          // Never guess when history is unknown.
          entries = [currentKey];
          index = 0;
        }
      } else if (eventType === "pageshow") {
        if (entries[index] !== currentKey) {
          entries = [currentKey];
          index = 0;
        }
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

    // Check whether this exact browser entry was previously
    // managed by MISHTIKA before trusting saved history.
    const wasManagedEntry = markCurrentEntry();

    const saved = readNavigation();

    let entries = [currentKey];
    let index = 0;

    if (
      wasManagedEntry &&
      saved &&
      saved.entries[saved.index] === currentKey
    ) {
      entries = saved.entries;
      index = saved.index;
    }

    saveNavigation(entries, index);

    setNavigation({
      entries,
      index,
      ready: true,
    });

    const handlePopState = () =>
      syncNavigation("popstate");

    const handleHashChange = () =>
      syncNavigation("hashchange");

    const handlePageShow = () =>
      syncNavigation("pageshow");

    const handleInternalNavigation = () =>
      syncNavigation("mishtika:navigate");

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("hashchange", handleHashChange);
    window.addEventListener("pageshow", handlePageShow);

    window.addEventListener(
      "mishtika:navigate",
      handleInternalNavigation
    );

    return () => {
      window.removeEventListener(
        "popstate",
        handlePopState
      );

      window.removeEventListener(
        "hashchange",
        handleHashChange
      );

      window.removeEventListener(
        "pageshow",
        handlePageShow
      );

      window.removeEventListener(
        "mishtika:navigate",
        handleInternalNavigation
      );
    };
  }, [syncNavigation]);

  const currentEntryManaged =
    window.history.state?.[ENTRY_MARKER] === true;

  const canGoBack =
    navigation.ready &&
    currentEntryManaged &&
    navigation.index > 0;

  const canGoForward =
    navigation.ready &&
    currentEntryManaged &&
    navigation.index < navigation.entries.length - 1;

  const handleBack = () => {
    if (!canGoBack) return;

    window.history.back();
  };

  const handleForward = () => {
    if (!canGoForward) return;

    window.history.forward();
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
