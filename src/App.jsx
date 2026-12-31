
import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

import MarketplaceHome from "./components/MarketplaceHome.jsx";
import ArtistRegistration from "./components/ArtistRegistration.jsx";
import OwnerAdminLogin from "./components/OwnerAdminLogin.jsx";
import OwnerAdminGate from "./components/OwnerAdminGate.jsx";
import OwnerAdminDashboard from "./components/OwnerAdminDashboard.jsx";
import FirstOwnerSetup from "./components/FirstOwnerSetup.jsx";

import { supabase } from "./lib/supabase.js";
import "./styles/marketplace.css";

function OwnerAdminApp() {
  const [adminReady, setAdminReady] = useState(false);

  const authorizeAdmin = useCallback(async () => {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) {
      throw error;
    }

    if (!session?.access_token) {
      throw new Error(
        "Please sign in before requesting Owner Admin access."
      );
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
        ADMIN_SECURITY_NOT_CONFIGURED:
          "Staging Owner Admin security is not configured.",
        WRONG_SUPABASE_PROJECT:
          "Wrong Supabase project.",
        INVALID_ACCESS_TOKEN:
          "Please sign in again.",
        AAL2_REQUIRED:
          "Verified authenticator MFA is required.",
        OWNER_ADMIN_NOT_AUTHORIZED:
          "This account is not approved as Owner Admin.",
      };

      throw new Error(
        messages[result?.error] ||
          "Owner Admin authorization failed."
      );
    }

    return result;
  }, []);

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();

    setAdminReady(false);

    if (error) {
      throw error;
    }
  };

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
        <button
          type="button"
          onClick={() => setAdminReady(false)}
        >
          Return to Owner Admin Login
        </button>
      }
    >
      <OwnerAdminDashboard onSignOut={handleSignOut} />
    </OwnerAdminGate>
  );
}

function CustomerMarketplace() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([
    "All",
    "Artificial Jewellery",
  ]);
  const [piercingServices, setPiercingServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [serviceLoadError, setServiceLoadError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadMarketplace() {
      setLoading(true);
      setLoadError("");
      setServiceLoadError("");

      try {
        const {
          data: categoryRows,
          error: categoryError,
        } = await supabase
          .from("categories")
          .select("id, name, category_type, parent_id, sort_order")
          .eq("active", true)
          .eq("category_type", "product")
          .order("sort_order", { ascending: true });

        if (categoryError) {
          throw categoryError;
        }

        const allCategories = categoryRows || [];

        const categoryById = new Map(
          allCategories.map((category) => [
            category.id,
            category,
          ])
        );

        const getCategoryPath = (
          categoryId,
          visited = new Set()
        ) => {
          const category = categoryById.get(categoryId);

          if (!category || visited.has(categoryId)) {
            return "Uncategorized";
          }

          const nextVisited = new Set(visited);
          nextVisited.add(categoryId);

          const ownName =
            category.name?.trim().toLowerCase() === "jewellery"
              ? "Artificial Jewellery"
              : category.name?.trim();

          if (!category.parent_id) {
            return ownName || "Uncategorized";
          }

          const parentPath = getCategoryPath(
            category.parent_id,
            nextVisited
          );

          return `${parentPath} > ${
            ownName || "Uncategorized"
          }`;
        };

        const categoryIds = allCategories.map(
          (category) => category.id
        );

        const categoryNameById = new Map(
          allCategories.map((category) => [
            category.id,
            getCategoryPath(category.id),
          ])
        );

        const categoryButtons = [
          "All",
          ...allCategories
            .map((category) => getCategoryPath(category.id))
            .filter(Boolean),
        ];

        const uniqueCategoryButtons = [
          ...new Set(categoryButtons),
        ];

        const {
          data: productRows,
          error: productError,
        } = await supabase
          .from("products")
          .select(
            "id, category_id, name, description, price, stock, image_url, active"
          )
          .eq("active", true)
          .in("category_id", categoryIds)
          .order("created_at", { ascending: false });

        if (productError) {
          throw productError;
        }

        const marketplaceProducts = (productRows || []).map(
          (product) => {
            const categoryPath =
              categoryNameById.get(product.category_id) ||
              "Uncategorized";

            const topLevelCategory =
              categoryPath.split(" > ")[0];

            return {
              id: product.id,
              name: product.name,
              title: product.name,
              category: categoryPath,
              type: topLevelCategory,
              description: product.description || "",
              price: Number(product.price),
              selling_price: Number(product.price),
              stock: product.stock,
              image: product.image_url || "",
              image_url: product.image_url || "",
            };
          }
        );

        const {
          data: serviceRows,
          error: serviceError,
        } = await supabase
          .from("piercing_services")
          .select("id, name, category, duration_minutes")
          .eq("active", true)
          .order("name", { ascending: true });

        if (cancelled) {
          return;
        }

        setCategories(uniqueCategoryButtons);
        setProducts(marketplaceProducts);

        if (serviceError) {
          setPiercingServices([]);
          setServiceLoadError(
            "Piercing services could not be loaded. Online booking is temporarily unavailable."
          );
        } else {
          setPiercingServices(serviceRows || []);
        }
      } catch (error) {
        console.error(
          "MISHTIKA marketplace loading error:",
          error
        );

        if (!cancelled) {
          setLoadError(
            error?.message ||
              "Unable to load the product catalogue."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadMarketplace();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleBookPiercing = useCallback(
    async (formData) => {
      if (!piercingServices.length) {
        throw new Error(
          "No active piercing services are available for booking."
        );
      }

      const selectedService = piercingServices.find(
        (service) => service.id === formData.serviceId
      );

      if (!selectedService) {
        throw new Error(
          "Please select a valid active piercing service."
        );
      }

      const bookingBody = {
        customer_name: formData.name.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        booking_date: formData.date,
        booking_time: formData.time,
        services: [
          {
            service_id: selectedService.id,
            quantity: 1,
          },
        ],
        pincode: formData.pinCode.trim(),
        date_of_birth: formData.dateOfBirth,
        age_attested: formData.ageAttested === true,
        consent_accepted: formData.consentAccepted === true,
      };

      if (formData.customerNotes?.trim()) {
        bookingBody.customer_notes =
          formData.customerNotes.trim();
      }

      const { data, error } = await supabase.functions.invoke(
        "create-piercing-booking",
        {
          body: bookingBody,
        }
      );

      if (error) {
        let detail = error.message || "Booking request failed.";

        if (error.context) {
          try {
            const responseBody =
              typeof error.context.json === "function"
                ? await error.context.json()
                : null;

            if (responseBody?.error) {
              detail = responseBody.error;
            } else if (responseBody?.message) {
              detail = responseBody.message;
            }
          } catch {
            // Keep the original Supabase function error message.
          }
        }

        throw new Error(detail);
      }

      if (!data || !data.booking_id) {
        throw new Error(
          "The server did not return a booking reference. Please contact MISHTIKA support before submitting again."
        );
      }

      return data;
    },
    [piercingServices]
  );

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0b0b0b",
          color: "#d4af37",
          fontFamily: "Arial, sans-serif",
          textAlign: "center",
        }}
      >
        <div>
          <h2>MISHTIKA</h2>
          <p>Loading MISHTIKA Marketplace...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {loadError && (
        <div
          role="alert"
          style={{
            padding: "12px 16px",
            background: "#2a1717",
            color: "#ffb5b5",
            textAlign: "center",
            fontSize: "13px",
          }}
        >
          Catalogue loading failed: {loadError}
        </div>
      )}

      <MarketplaceHome
        listings={products}
        categories={categories}
        piercingServices={piercingServices}
        serviceLoadError={serviceLoadError}
        onBookPiercing={handleBookPiercing}
      />
    </>
  );
}

export default function App() {
  const [path, setPath] = useState(() => {
    const url = new URL(window.location.href);

    const hashParams = new URLSearchParams(
      url.hash.replace(/^#/, "")
    );

    const isRecoveryCallback =
      url.searchParams.has("code") ||
      url.searchParams.get("type") === "recovery" ||
      hashParams.get("type") === "recovery";

    const currentPath =
      url.pathname.replace(/\/+$/, "") || "/";

    if (isRecoveryCallback && currentPath === "/") {
      const adminUrl =
        `/owner-admin${url.search}${url.hash}`;

      window.history.replaceState(
        window.history.state,
        "",
        adminUrl
      );

      return "/owner-admin";
    }

    return currentPath;
  });

  useEffect(() => {
    const updatePathFromUrl = () => {
      const currentPath =
        window.location.pathname.replace(/\/+$/, "") || "/";

      setPath(currentPath);
    };

    window.addEventListener("popstate", updatePathFromUrl);

    return () => {
      window.removeEventListener("popstate", updatePathFromUrl);
    };
  }, []);

  const isAdminRoute =
    path === "/owner-admin" ||
    path === "/admin";

  const isFirstOwnerSetupRoute =
    path === "/first-owner-setup";

  const isArtistRegistrationRoute =
    path === "/artist-registration";

  if (isFirstOwnerSetupRoute) {
    return <FirstOwnerSetup />;
  }

  if (isAdminRoute) {
    return <OwnerAdminApp />;
  }

  if (isArtistRegistrationRoute) {
    return <ArtistRegistration />;
  }

  return <CustomerMarketplace />;
}
