
import { createClient } from "@supabase/supabase-js";

const EXPECTED_PROJECT = "cmvqrrxdtzlozjjsxdtz";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      authorized: false,
      error: "METHOD_NOT_ALLOWED",
    });
  }

  try {
    const supabaseUrl =
      process.env.SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL;

    const supabaseAnonKey =
      process.env.SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY;

    const allowedOwnerId =
      process.env.MISHTIKA_OWNER_ADMIN_USER_ID;

    if (!supabaseUrl || !supabaseAnonKey || !allowedOwnerId) {
      return res.status(503).json({
        authorized: false,
        error: "ADMIN_SECURITY_NOT_CONFIGURED",
      });
    }

    let projectUrl;

    try {
      projectUrl = new URL(supabaseUrl);
    } catch {
      return res.status(503).json({
        authorized: false,
        error: "INVALID_SUPABASE_URL",
      });
    }

    if (
      projectUrl.protocol !== "https:" ||
      projectUrl.hostname !==
        `${EXPECTED_PROJECT}.supabase.co`
    ) {
      return res.status(503).json({
        authorized: false,
        error: "WRONG_SUPABASE_PROJECT",
      });
    }

    const authorization =
      req.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        authorized: false,
        error: "MISSING_ACCESS_TOKEN",
      });
    }

    const accessToken = authorization
      .slice(7)
      .trim();

    if (!accessToken) {
      return res.status(401).json({
        authorized: false,
        error: "INVALID_ACCESS_TOKEN",
      });
    }

    const supabase = createClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        global: {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    );

    const {
      data: claimsData,
      error: claimsError,
    } = await supabase.auth.getClaims(accessToken);

    if (claimsError || !claimsData?.claims) {
      return res.status(401).json({
        authorized: false,
        error: "INVALID_ACCESS_TOKEN",
      });
    }

    const claims = claimsData.claims;

    if (
      claims.aal !== "aal2" ||
      typeof claims.sub !== "string"
    ) {
      return res.status(403).json({
        authorized: false,
        error: "AAL2_REQUIRED",
      });
    }

    if (claims.sub !== allowedOwnerId) {
      return res.status(403).json({
        authorized: false,
        error: "OWNER_ADMIN_NOT_AUTHORIZED",
      });
    }

    const {
      data: userData,
      error: userError,
    } = await supabase.auth.getUser(accessToken);

    if (userError || !userData?.user) {
      return res.status(401).json({
        authorized: false,
        error: "USER_VERIFICATION_FAILED",
      });
    }

    const user = userData.user;

    if (
      user.id !== claims.sub ||
      user.id !== allowedOwnerId ||
      !user.email_confirmed_at
    ) {
      return res.status(403).json({
        authorized: false,
        error: "OWNER_ADMIN_NOT_AUTHORIZED",
      });
    }

    // Verify the database's existing trusted-device,
    // active admin-session and MFA security checks.
    const {
      data: sessionIsValid,
      error: sessionError,
    } = await supabase.rpc(
      "verify_current_mishtika_admin_session"
    );

    if (sessionError) {
      return res.status(503).json({
        authorized: false,
        error: "ADMIN_SESSION_VERIFICATION_FAILED",
      });
    }

    if (sessionIsValid !== true) {
      return res.status(403).json({
        authorized: false,
        error: "OWNER_ADMIN_NOT_AUTHORIZED",
      });
    }

    // RLS-protected check: the user must have an active
    // Owner/Owner Admin record in public.admin_users.
    const {
      data: adminRecord,
      error: adminError,
    } = await supabase
      .from("admin_users")
      .select("user_id, role, is_active")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .in("role", ["owner", "owner_admin"])
      .maybeSingle();

    if (adminError) {
      return res.status(503).json({
        authorized: false,
        error: "ADMIN_RECORD_VERIFICATION_FAILED",
      });
    }

    if (!adminRecord) {
      return res.status(403).json({
        authorized: false,
        error: "OWNER_ADMIN_NOT_AUTHORIZED",
      });
    }

    return res.status(200).json({
      authorized: true,
      userId: user.id,
      role: adminRecord.role,
      assuranceLevel: "aal2",
    });
  } catch {
    return res.status(500).json({
      authorized: false,
      error: "AUTHORIZATION_CHECK_FAILED",
    });
  }
}
