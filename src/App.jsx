import React from "react";
import MarketplaceHome from "./components/MarketplaceHome";
import OwnerAdminGate from "./components/OwnerAdminGate";
import OwnerAdminLogin from "./components/OwnerAdminLogin";
import MFAEnrollment from "./components/MFAEnrollment";
import MFAVerification from "./components/MFAVerification";
import { supabase } from "./lib/supabase";
import "./styles/marketplace.css";

function AdminRoute() {
  return (
    <OwnerAdminGate
      supabase={supabase}
      OwnerAdminLogin={OwnerAdminLogin}
      MFAEnrollment={MFAEnrollment}
      MFAVerification={MFAVerification}
    />
  );
}

export default function App() {
  const isAdminRoute =
    window.location.hash === "#admin" ||
    window.location.pathname === "/admin" ||
    window.location.pathname === "/admin/";

  if (isAdminRoute) {
    return <AdminRoute />;
  }

  return <MarketplaceHome />;
}
