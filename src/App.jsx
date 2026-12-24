import React from "react";
import MarketplaceHome from "./components/MarketplaceHome.jsx";
import OwnerAdminGate from "./components/OwnerAdminGate.jsx";
import OwnerAdminLogin from "./components/OwnerAdminLogin.jsx";
import MFAEnrollment from "./components/MFAEnrollment.jsx";
import MFAVerification from "./components/MFAVerification.jsx";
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
    window.location.pathname === "/admin";

  return isAdminRoute ? <AdminRoute /> : <MarketplaceHome />;
}
