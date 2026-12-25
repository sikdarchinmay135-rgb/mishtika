import React, { useCallback, useState } from "react";
import MarketplaceHome from "./components/MarketplaceHome.jsx";
import OwnerAdminLogin from "./components/OwnerAdminLogin.jsx";
import OwnerAdminGate from "./components/OwnerAdminGate.jsx";
import { supabase } from "./lib/supabase.js";
import "./styles/marketplace.css";

function OwnerAdminApp() {
  const [adminReady, setAdminReady] = useState(false);

  const authorizeAdmin = useCallback(async () => {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) throw error;

    if (!session?.access_token) {
      throw new Error("Please sign in before requesting Owner Admin access.");
    }

    const response = await fetch("/api/admin/authorize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    const result = await response.json();

    if (!response.ok || result?.authorized !== true) {
      const messages = {
        ADMIN_SECURITY_NOT_CONFIGURED: "Staging Owner Admin security is not configured.",
        WRONG_SUPABASE_PROJECT: "Wrong Supabase project.",
        INVALID_ACCESS_TOKEN: "Please sign in again.",
        AAL2_REQUIRED: "Verified authenticator MFA is required.",
        OWNER_ADMIN_NOT_AUTHORIZED: "This account is not approved as Owner Admin.",
      };

      throw new Error(
        messages[result?.error] || "Owner Admin authorization failed."
      );
    }

    return result;
  }, []);

  if (!adminReady) {
    return (
      <OwnerAdminLogin
        supabase={supabase}
        authorizeAdmin={authorizeAdmin}
        onAdminReady={() => setAdminReady(true)}
      />
    );
  }

  return (
    <OwnerAdminGate
      supabase={supabase}
      authorizeAdmin={authorizeAdmin}
      fallback={
        <button onClick={() => setAdminReady(false)}>
          Return to Owner Admin Login
        </button>
      }
    >
      <main className="owner-admin-workspace">
        <h1>MISHTIKA Owner Admin</h1>
        <p>Identity and AAL2 security checks passed.</p>
        <p>Admin dashboard modules are not connected yet.</p>
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            setAdminReady(false);
          }}
        >
          Sign Out
        </button>
      </main>
    </OwnerAdminGate>
  );
}

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const isAdminRoute =
    path === "/owner-admin" || path === "/admin";

  return isAdminRoute ? <OwnerAdminApp /> : <MarketplaceHome />;
}
