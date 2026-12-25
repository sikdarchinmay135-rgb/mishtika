import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

const INITIAL_STATE = {
  status: "checking",
  message: "Checking Owner Admin security...",
};

export default function OwnerAdminGate({
  supabase,
  authorizeAdmin,
  children,
  fallback = null,
  onAccessDenied,
}) {
  const [state, setState] = useState(INITIAL_STATE);
  const [retryCount, setRetryCount] = useState(0);

  const denyAccess = useCallback(
    (reason) => {
      setState({
        status: "denied",
        message: reason,
      });

      if (typeof onAccessDenied === "function") {
        onAccessDenied(reason);
      }
    },
    [onAccessDenied]
  );

  const verifyAccess = useCallback(async () => {
    if (!supabase) {
      denyAccess("Supabase client is not configured.");
      return;
    }

    if (typeof authorizeAdmin !== "function") {
      denyAccess(
        "Server-side Admin authorization is not configured."
      );
      return;
    }

    setState({
      status: "checking",
      message: "Verifying Owner Admin security...",
    });

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (!user) {
        denyAccess("Authentication required.");
        return;
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (
        !session ||
        session.user?.id !== user.id ||
        !session.access_token
      ) {
        denyAccess("Invalid or missing session.");
        return;
      }

      const {
        data: factorData,
        error: factorError,
      } = await supabase.auth.mfa.listFactors();

      if (factorError) throw factorError;

      const verifiedFactors = (
        factorData?.totp || []
      ).filter(
        (factor) => factor.status === "verified"
      );

      if (verifiedFactors.length === 0) {
        denyAccess(
          "Verified TOTP enrollment is required."
        );
        return;
      }

      const {
        data: assurance,
        error: assuranceError,
      } = await supabase.auth.mfa
        .getAuthenticatorAssuranceLevel();

      if (assuranceError) throw assuranceError;

      if (
        assurance?.currentLevel !== "aal2" ||
        assurance?.nextLevel !== "aal2"
      ) {
        denyAccess("AAL2 authentication is required.");
        return;
      }

      const authorization = await authorizeAdmin();

      if (
        !authorization ||
        authorization.authorized !== true
      ) {
        denyAccess("Owner Admin authorization failed.");
        return;
      }

      if (
        authorization.userId &&
        authorization.userId !== user.id
      ) {
        denyAccess(
          "Authorized identity does not match session."
        );
        return;
      }

      setState({
        status: "authorized",
        message: "Owner Admin access verified.",
        userId: user.id,
      });
    } catch (error) {
      denyAccess(
        error?.message ||
          "Owner Admin security verification failed."
      );
    }
  }, [supabase, authorizeAdmin, denyAccess]);

  useEffect(() => {
    let active = true;

    async function run() {
      if (!active) return;
      await verifyAccess();
    }

    run();

    return () => {
      active = false;
    };
  }, [verifyAccess, retryCount]);

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;

      if (
        event === "SIGNED_OUT" ||
        event === "USER_DELETED" ||
        event === "TOKEN_REFRESH_FAILED"
      ) {
        denyAccess(
          "Session ended. Admin access revoked."
        );
        return;
      }

      if (
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "MFA_CHALLENGE_VERIFIED"
      ) {
        setState({
          status: "checking",
          message: "Rechecking security...",
        });

        setRetryCount((count) => count + 1);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, denyAccess]);

  if (state.status === "checking") {
    return (
      <section
        className="owner-admin-gate"
        aria-live="polite"
      >
        <h2>MISHTIKA Security Check</h2>
        <p>{state.message}</p>
      </section>
    );
  }

  if (state.status === "denied") {
    return (
      <section
        className="owner-admin-gate"
        role="alert"
      >
        <h2>Admin Access Restricted</h2>

        <p>{state.message}</p>

        {fallback}

        <button
          type="button"
          onClick={() =>
            setRetryCount((count) => count + 1)
          }
        >
          Retry Security Check
        </button>
      </section>
    );
  }

  if (state.status === "authorized") {
    return (
      <section className="owner-admin-authorized">
        {children}
      </section>
    );
  }

  return (
    <section role="alert">
      <h2>Access Blocked</h2>
      <p>Security verification incomplete.</p>
    </section>
  );
}
