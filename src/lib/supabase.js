
import { createClient } from "@supabase/supabase-js";

/**
 * MISHTIKA — STAGING Supabase Client
 *
 * Project ref: cmvqrrxdtzlozjjsxdtz
 * Region: ap-south-1
 *
 * IMPORTANT:
 * - Never put service_role keys in frontend code.
 * - Never hardcode Supabase keys.
 * - Configure environment variables in the staging environment.
 */

// Capture the recovery callback BEFORE Supabase processes the URL.
// This value remains available even if detectSessionInUrl cleans the URL.
export const INITIAL_PASSWORD_RECOVERY = (() => {
  if (typeof window === "undefined") return false;

  try {
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(
      url.hash.replace(/^#/, "")
    );

    return (
      url.searchParams.has("code") ||
      url.searchParams.get("type") === "recovery" ||
      hash.get("type") === "recovery"
    );
  } catch {
    return false;
  }
})();

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const EXPECTED_PROJECT_REF = "cmvqrrxdtzlozjjsxdtz";

function validateSupabaseConfig() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      "Supabase configuration missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
    );
  }

  let parsedUrl;

  try {
    parsedUrl = new URL(SUPABASE_URL);
  } catch {
    throw new Error("Invalid VITE_SUPABASE_URL.");
  }

  const expectedHost = `${EXPECTED_PROJECT_REF}.supabase.co`;

  if (parsedUrl.hostname !== expectedHost) {
    throw new Error(
      `Wrong Supabase project. Expected ${expectedHost}.`
    );
  }

  if (parsedUrl.protocol !== "https:") {
    throw new Error("Supabase URL must use HTTPS.");
  }
}

validateSupabaseConfig();

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
    global: {
      headers: {
        "X-Client-Info": "mishtika-staging",
      },
    },
  }
);

export default supabase;
