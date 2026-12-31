
import React, { useEffect, useState } from "react";
import { INITIAL_PASSWORD_RECOVERY } from "../lib/supabase.js";

const FIRST_OWNER_SETUP_URL = "/first-owner-setup";
const EMAIL_KEY = "mishtika_owner_recovery_email";
const DEVICE_ID_KEY = "mishtika_admin_device_id";
const RECOVERY_TIMEOUT_MS = 12000;
const RECOVERY_POLL_INTERVAL_MS = 400;

function hasRecoveryCallback() {
  if (typeof window === "undefined") return false;

  try {
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));

    return (
      url.searchParams.has("code") ||
      url.searchParams.get("type") === "recovery" ||
      hash.get("type") === "recovery"
    );
  } catch {
    return false;
  }
}

function getSavedEmail() {
  try {
    return localStorage.getItem(EMAIL_KEY) || "";
  } catch {
    return "";
  }
}

function saveEmail(value) {
  try {
    localStorage.setItem(EMAIL_KEY, value);
  } catch {
    // Email retention is optional.
  }
}

function clearRecoveryUrl() {
  try {
    window.history.replaceState(
      window.history.state,
      document.title,
      `${window.location.origin}/owner-admin`
    );
  } catch {
    // Do not interrupt a verified recovery session.
  }
}

/*
 * Persistent browser device ID.
 * If Safari cannot read or save the ID, stop the authorization
 * request instead of silently generating a temporary ID.
 */
function createDeviceId() {
  let storage;

  try {
    storage = window.localStorage;
    const saved = storage.getItem(DEVICE_ID_KEY);

    if (saved) {
      const uuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

      if (!uuid.test(saved)) {
        throw new Error(
          "Saved device ID is invalid. Owner verification is required."
        );
      }

      return saved;
    }
  } catch (error) {
    throw new Error(
      error?.message ||
      "Safari could not read the saved device ID. Enable website storage and retry."
    );
  }

  if (!globalThis.crypto?.getRandomValues) {
    throw new Error("Secure device identification is unavailable.");
  }

  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, byte =>
    byte.toString(16).padStart(2, "0")
  );

  const id = [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join("")
  ].join("-");

  try {
    storage.setItem(DEVICE_ID_KEY, id);

    if (storage.getItem(DEVICE_ID_KEY) !== id) {
      throw new Error("Device ID persistence could not be confirmed.");
    }
  } catch {
    throw new Error(
      "Safari could not save this device ID. No device approval request was sent. Check website storage settings and retry."
    );
  }

  return id;
}

/*
 * READ-ONLY diagnostic.
 * This function NEVER creates or saves a device ID.
 * It only reads the value already stored in this website origin.
 */
function readSavedDeviceIdDiagnostic() {
  try {
    const value =
      window.localStorage.getItem(DEVICE_ID_KEY) || "";

    const uuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    return {
      available: Boolean(value),
      valid: value ? uuid.test(value) : false,
      value: value || "",
      origin: window.location.origin,
      error: ""
    };
  } catch {
    return {
      available: false,
      valid: false,
      value: "",
      origin:
        typeof window !== "undefined"
          ? window.location.origin
          : "Not available",
      error:
        "Safari could not read Local Storage for this website origin."
    };
  }
}

function displayValue(value) {
  return value === undefined || value === null || value === ""
    ? "Not available"
    : String(value);
}

export default function OwnerAdminLogin({
  supabase,
  authorizeAdmin,
  onAdminReady
}) {
  const [stage, setStage] = useState(
    INITIAL_PASSWORD_RECOVERY || hasRecoveryCallback()
      ? "recovering"
      : "login"
  );

  const [email, setEmail] = useState(getSavedEmail);
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");

  const [factorId, setFactorId] = useState("");
  const [pendingFactorId, setPendingFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");

  const [recoveryReady, setRecoveryReady] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Safe, read-only MFA diagnostic state.
  const [diagnostics, setDiagnostics] = useState({
    factors: [],
    currentLevel: "",
    nextLevel: "",
    checkedAt: "",
    error: ""
  });

  const [diagnosticsLoading, setDiagnosticsLoading] = useState(false);

  // Read-only browser-local Device ID diagnostic.
  const [deviceIdDiagnostic, setDeviceIdDiagnostic] = useState(
    readSavedDeviceIdDiagnostic
  );

  const clearMessages = () => {
    setMessage("");
    setError("");
  };

  // Reads only safe factor metadata and AAL values.
  // Never reads or displays TOTP secrets, QR codes, OTPs or tokens.
  const refreshDiagnostics = async () => {
    setDiagnosticsLoading(true);

    try {
      const {
        data: sessionData,
        error: sessionError
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!sessionData?.session) {
        throw new Error("Sign in first to inspect MFA diagnostics.");
      }

      const [
        {
          data: factorsData,
          error: factorsError
        },
        {
          data: assurance,
          error: assuranceError
        }
      ] = await Promise.all([
        supabase.auth.mfa.listFactors(),
        supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      ]);

      if (factorsError) throw factorsError;
      if (assuranceError) throw assuranceError;

      const safeFactors = (factorsData?.totp || []).map(factor => ({
        id: factor.id || "",
        friendlyName:
          factor.friendly_name ||
          factor.friendlyName ||
          "Unnamed authenticator",
        status: factor.status || "unknown",
        createdAt: factor.created_at || "",
        updatedAt: factor.updated_at || ""
      }));

      const snapshot = {
        factors: safeFactors,
        currentLevel: assurance?.currentLevel || "unknown",
        nextLevel: assurance?.nextLevel || "unknown",
        checkedAt: new Date().toISOString(),
        error: ""
      };

      setDiagnostics(snapshot);

      return {
        factorsData,
        assurance
      };
    } catch (err) {
      setDiagnostics(previous => ({
        ...previous,
        error: err?.message || "Unable to load MFA diagnostics."
      }));

      throw err;
    } finally {
      setDiagnosticsLoading(false);
    }
  };

  const checkDeviceAuthorization = async () => {
    const { data, error: functionError } =
      await supabase.functions.invoke("admin-session-guard", {
        body: {
          device_id: createDeviceId(),
          device_label: (
            navigator.userAgent || "MISHTIKA Owner Admin Browser"
          ).slice(0, 120),
          trust_device: true
        }
      });

    if (functionError || data?.allowed !== true) {
      let detail = data?.error || data?.reason;

      if (!detail && functionError?.context?.json) {
        try {
          const response = await functionError.context.json();
          detail = response?.error || response?.reason;
        } catch {}
      }

      throw new Error(
        detail ||
        functionError?.message ||
        "Device authorization failed."
      );
    }

    return data;
  };

  const checkAdminAuthorization = async () => {
    const {
      data: assurance,
      error: assuranceError
    } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (assuranceError) throw assuranceError;

    if (assurance?.currentLevel !== "aal2") {
      throw new Error("AAL2 authentication is required.");
    }

    await checkDeviceAuthorization();

    const result = await authorizeAdmin();

    if (!result || result.authorized !== true) {
      throw new Error(
        result?.error || "Owner Admin authorization failed."
      );
    }

    onAdminReady?.({
      ...result,
      assuranceLevel: "aal2"
    });
  };

  const startEnrollment = async () => {
    const {
      data: factors,
      error: factorsError
    } = await supabase.auth.mfa.listFactors();

    if (factorsError) throw factorsError;

    const verified = (factors?.totp || []).find(
      factor => factor.status === "verified"
    );

    if (verified) {
      setFactorId(verified.id);
      setPendingFactorId("");
      setQrCode("");
      setSecret("");
      setStage("verify");
      return;
    }

    const pending = (factors?.totp || []).find(
      factor => factor.status === "unverified"
    );

    if (pending) {
      setPendingFactorId(pending.id);
      setFactorId("");
      setQrCode("");
      setSecret("");
      setOtp("");
      setStage("pending-enrollment");
      setMessage(
        "An incomplete authenticator enrollment was found. Its original QR code cannot be recovered."
      );
      return;
    }

    setPendingFactorId("");

    const {
      data,
      error: enrollError
    } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "MISHTIKA Owner Admin"
    });

    if (enrollError) throw enrollError;

    if (!data?.id || !data?.totp?.qr_code) {
      throw new Error("Incomplete authenticator enrollment response.");
    }

    setFactorId(data.id);
    setQrCode(data.totp.qr_code);
    setSecret(data.totp.secret || "");
    setOtp("");
    setStage("enroll");
    setMessage(
      "Scan this new QR code using Google Authenticator, then enter a fresh six-digit code."
    );
  };

  const cancelPendingEnrollment = async () => {
    if (!pendingFactorId || loading) return;

    clearMessages();
    setLoading(true);

    try {
      const {
        data: factors,
        error: factorsError
      } = await supabase.auth.mfa.listFactors();

      if (factorsError) throw factorsError;

      const pending = (factors?.totp || []).find(
        factor =>
          factor.id === pendingFactorId &&
          factor.status === "unverified"
      );

      if (!pending) {
        throw new Error(
          "The incomplete factor was not found. Refresh the page and check MFA status again."
        );
      }

      const {
        error: unenrollError
      } = await supabase.auth.mfa.unenroll({
        factorId: pending.id
      });

      if (unenrollError) throw unenrollError;

      const {
        data: refreshed,
        error: refreshError
      } = await supabase.auth.mfa.listFactors();

      if (refreshError) throw refreshError;

      const stillExists = (refreshed?.totp || []).some(
        factor => factor.id === pending.id
      );

      if (stillExists) {
        throw new Error(
          "Supabase has not confirmed removal. Do not start another enrollment yet."
        );
      }

      setPendingFactorId("");
      setFactorId("");
      setQrCode("");
      setSecret("");
      setOtp("");

      setMessage(
        "Incomplete enrollment cancelled. Starting a fresh authenticator enrollment."
      );

      await startEnrollment();
    } catch (err) {
      setError(
        err?.message || "Unable to cancel incomplete enrollment."
      );
    } finally {
      setLoading(false);
    }
  };

  const inspectMFA = async () => {
    const snapshot = await refreshDiagnostics();
    const data = snapshot.factorsData;
    const assurance = snapshot.assurance;

    const verified = (data?.totp || []).find(
      factor => factor.status === "verified"
    );

    if (!verified) {
      await startEnrollment();
      return;
    }

    setFactorId(verified.id);
    setPendingFactorId("");

    if (assurance?.currentLevel === "aal2") {
      await checkAdminAuthorization();
    } else {
      setStage("verify");
    }
  };

  const handleLogin = async event => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();

      if (!cleanEmail || !password) {
        throw new Error("Enter your authorized email and password.");
      }

      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password
        });

      if (loginError) throw loginError;

      saveEmail(cleanEmail);
      setEmail(cleanEmail);
      setPassword("");

      await inspectMFA();
    } catch (err) {
      setError(err?.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async event => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    const cleanEmail = email.trim().toLowerCase();

    try {
      if (!cleanEmail) {
        throw new Error("Enter your authorized email address first.");
      }

      if (!supabase) {
        throw new Error("Supabase client is not configured.");
      }

      saveEmail(cleanEmail);
      setEmail(cleanEmail);

      const redirectTo = new URL(
        "/owner-admin",
        window.location.origin
      ).toString();

      const {
        error: resetError
      } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo
      });

      if (resetError) throw resetError;

      setPassword("");

      setMessage(
        "Password recovery request submitted. Open the newest recovery email in the same browser where this MISHTIKA staging site is available. Do not use an older recovery link."
      );
    } catch (err) {
      setError(
        err?.message || "Unable to send password recovery email."
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordUpdate = async event => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      if (!recoveryReady) {
        throw new Error(
          "Recovery link has not been verified by Supabase. Do not update the password."
        );
      }

      if (newPassword.length < 12) {
        throw new Error(
          "New password must contain at least 12 characters."
        );
      }

      if (newPassword !== confirmPassword) {
        throw new Error("New Password and Confirm Password do not match.");
      }

      const {
        data: sessionData,
        error: sessionError
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      const session = sessionData?.session;

      if (!session?.access_token || !session?.user?.id) {
        throw new Error(
          "Verified recovery session is missing. Open the newest recovery link again."
        );
      }

      const {
        data: userData,
        error: userError
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      if (
        !userData?.user?.id ||
        userData.user.id !== session.user.id
      ) {
        throw new Error(
          "Recovery account does not match the active session."
        );
      }

      const { error: updateError } =
        await supabase.auth.updateUser({
          password: newPassword
        });

      if (updateError) throw updateError;

      setNewPassword("");
      setConfirmPassword("");
      setPassword("");
      setOtp("");
      setFactorId("");
      setPendingFactorId("");
      setQrCode("");
      setSecret("");
      setRecoveryReady(false);

      clearRecoveryUrl();

      const { error: signOutError } =
        await supabase.auth.signOut();

      setStage("login");

      if (signOutError) {
        setMessage(
          "Password was updated. Please close this tab and sign in again with the new password."
        );
      } else {
        setMessage(
          "Password updated successfully. Sign in with your new password."
        );
      }
    } catch (err) {
      setError(err?.message || "Unable to update password.");
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerification = async event => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      if (!/^\d{6}$/.test(otp)) {
        throw new Error("Enter the 6-digit authenticator code.");
      }

      const {
        data: challenge,
        error: challengeError
      } = await supabase.auth.mfa.challenge({ factorId });

      if (challengeError) throw challengeError;

      if (!challenge?.id) {
        throw new Error("Unable to create authenticator challenge.");
      }

      const { error: verifyError } =
        await supabase.auth.mfa.verify({
          factorId,
          challengeId: challenge.id,
          code: otp
        });

      if (verifyError) throw verifyError;

      setOtp("");
      await refreshDiagnostics();
      await checkAdminAuthorization();
    } catch (err) {
      setError(
        err?.message || "Authenticator verification failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEnrollmentVerification = async event => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      if (!/^\d{6}$/.test(otp)) {
        throw new Error("Enter the 6-digit authenticator code.");
      }

      const {
        data: challenge,
        error: challengeError
      } = await supabase.auth.mfa.challenge({ factorId });

      if (challengeError) throw challengeError;

      if (!challenge?.id) {
        throw new Error("Unable to create authenticator challenge.");
      }

      const { error: verifyError } =
        await supabase.auth.mfa.verify({
          factorId,
          challengeId: challenge.id,
          code: otp
        });

      if (verifyError) throw verifyError;

      const {
        data: factors,
        error: factorsError
      } = await supabase.auth.mfa.listFactors();

      if (factorsError) throw factorsError;

      const verified = (factors?.totp || []).some(
        factor =>
          factor.id === factorId &&
          factor.status === "verified"
      );

      if (!verified) {
        throw new Error(
          "Authenticator enrollment could not be confirmed."
        );
      }

      setOtp("");
      setQrCode("");
      setSecret("");
      setPendingFactorId("");

      await refreshDiagnostics();
      await checkAdminAuthorization();
    } catch (err) {
      setError(
        err?.message ||
        "Authenticator enrollment verification failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    clearMessages();
    setLoading(true);

    try {
      const { error: signOutError } =
        await supabase.auth.signOut();

      if (signOutError) throw signOutError;

      setStage("login");
      setPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setOtp("");
      setFactorId("");
      setPendingFactorId("");
      setQrCode("");
      setSecret("");
      setRecoveryReady(false);

      setDiagnostics({
        factors: [],
        currentLevel: "",
        nextLevel: "",
        checkedAt: "",
        error: ""
      });
    } catch (err) {
      setError(err?.message || "Unable to sign out.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    let recoveryHandled = false;
    let recoveryTimedOut = false;
    let timeoutId = null;

    const recoveryCallbackAtLoad =
      INITIAL_PASSWORD_RECOVERY || hasRecoveryCallback();

    const acceptRecoverySession = session => {
      if (
        !active ||
        recoveryHandled ||
        recoveryTimedOut ||
        !session?.access_token ||
        !session?.user?.id
      ) {
        return false;
      }

      recoveryHandled = true;

      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }

      setError("");
      setPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setRecoveryReady(true);
      setStage("update-password");
      setMessage(
        "Recovery session verified. You can now set a new password."
      );

      clearRecoveryUrl();

      return true;
    };

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active || recoveryHandled || recoveryTimedOut) return;

      if (event === "PASSWORD_RECOVERY") {
        if (session?.access_token && session?.user?.id) {
          acceptRecoverySession(session);
        }
      }

      if (event === "SIGNED_OUT") {
        setRecoveryReady(false);
      }
    });

    async function inspectSession() {
      if (recoveryCallbackAtLoad) {
        setStage("recovering");
        setRecoveryReady(false);
        setMessage(
          "Verifying the password recovery session..."
        );

        timeoutId = window.setTimeout(() => {
          if (!active || recoveryHandled) return;

          recoveryTimedOut = true;
          setRecoveryReady(false);
          setStage("login");
          setMessage("");
          setError(
            "Recovery verification timed out. The link may have expired or already been used. Request a fresh recovery email."
          );
        }, RECOVERY_TIMEOUT_MS);

        try {
          while (active && !recoveryHandled && !recoveryTimedOut) {
            const {
              data,
              error: sessionError
            } = await supabase.auth.getSession();

            if (!active || recoveryHandled || recoveryTimedOut) {
              return;
            }

            if (sessionError) throw sessionError;

            const session = data?.session;

            if (
              session?.access_token &&
              session?.user?.id
            ) {
              acceptRecoverySession(session);
              return;
            }

            await new Promise(resolve => {
              window.setTimeout(resolve, RECOVERY_POLL_INTERVAL_MS);
            });
          }
        } catch (err) {
          if (active && !recoveryHandled && !recoveryTimedOut) {
            recoveryTimedOut = true;

            if (timeoutId !== null) {
              window.clearTimeout(timeoutId);
              timeoutId = null;
            }

            setRecoveryReady(false);
            setStage("login");
            setMessage("");
            setError(
              err?.message ||
              "Unable to verify the recovery session. Request a fresh recovery email."
            );
          }
        }

        return;
      }

      try {
        const {
          data,
          error: sessionError
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;
        if (!active) return;

        if (data?.session) {
          await inspectMFA();
        }
      } catch (err) {
        if (active) {
          setRecoveryReady(false);
          setStage("login");
          setError(
            err?.message ||
            "Unable to verify the authentication session."
          );
        }
      }
    }

    inspectSession();

    return () => {
      active = false;

      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }

      subscription?.unsubscribe();
    };
  }, []);

  const openFirstOwnerSetup = () => {
    window.location.assign(FIRST_OWNER_SETUP_URL);
  };

  const refreshDeviceIdDiagnostic = () => {
    setDeviceIdDiagnostic(readSavedDeviceIdDiagnostic());
  };

  return (
    <main className="owner-admin-login">
      <section className="owner-admin-login__panel">
        <h1>MISHTIKA</h1>
        <h2>Owner Admin Login</h2>

        {message && (
          <p
            className="owner-admin-login__success"
            role="status"
          >
            {message}
          </p>
        )}

        {error && (
          <p
            className="owner-admin-login__error"
            role="alert"
          >
            {error}
          </p>
        )}

        {stage === "recovering" && (
          <section aria-live="polite">
            <h3>Verifying Recovery Link</h3>
            <p>
              Please wait while Supabase verifies your
              password recovery session.
            </p>
          </section>
        )}

        {stage === "login" && (
          <form onSubmit={handleLogin}>
            <label htmlFor="owner-email">Email</label>

            <input
              id="owner-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={event => {
                setEmail(event.target.value);
                saveEmail(event.target.value.trim().toLowerCase());
              }}
              required
            />

            <label htmlFor="owner-password">Password</label>

            <input
              id="owner-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Please wait..." : "Login"}
            </button>

            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={loading}
            >
              Forgot Password?
            </button>
          </form>
        )}

        {stage === "update-password" && (
          <form onSubmit={handlePasswordUpdate}>
            <h3>Set New Password</h3>

            <label htmlFor="owner-new-password">
              New Password
            </label>

            <input
              id="owner-new-password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              value={newPassword}
              onChange={event => setNewPassword(event.target.value)}
              required
            />

            <label htmlFor="owner-confirm-password">
              Confirm Password
            </label>

            <input
              id="owner-confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
              required
            />

            {confirmPassword.length > 0 &&
              newPassword !== confirmPassword && (
                <p className="owner-admin-login__error" role="alert">
                  Passwords do not match.
                </p>
              )}

            <p>
              Use at least 12 characters. Do not reuse
              an old password.
            </p>

            <button
              type="submit"
              disabled={
                loading ||
                !recoveryReady ||
                newPassword.length < 12 ||
                newPassword !== confirmPassword
              }
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </form>
        )}

        {stage === "pending-enrollment" && (
          <section>
            <h3>Incomplete Authenticator Enrollment</h3>

            <p>
              An unfinished TOTP setup exists for this signed-in
              account. Its old QR code and setup key cannot be
              recovered here.
            </p>

            <p>
              Continue only if you no longer have the original
              QR code or setup key. This action cancels only the
              unverified factor; it does not remove a verified
              authenticator.
            </p>

            <button
              type="button"
              onClick={cancelPendingEnrollment}
              disabled={loading || !pendingFactorId}
            >
              {loading
                ? "Checking and cancelling..."
                : "Cancel Incomplete Enrollment"}
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={loading}
            >
              Sign Out
            </button>
          </section>
        )}

        {stage === "enroll" && (
          <form onSubmit={handleEnrollmentVerification}>
            <h3>Set Up Authenticator</h3>

            {qrCode && (
              <div className="owner-admin-login__qr">
                <img
                  src={qrCode}
                  alt="Authenticator QR code"
                />
              </div>
            )}

            {secret && (
              <p>
                Manual setup key: <strong>{secret}</strong>
              </p>
            )}

            <label htmlFor="enroll-otp">
              Authenticator Code
            </label>

            <input
              id="enroll-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={event =>
                setOtp(
                  event.target.value.replace(/\D/g, "").slice(0, 6)
                )
              }
              required
            />

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
            >
              {loading ? "Verifying..." : "Verify and Enable MFA"}
            </button>
          </form>
        )}

        {stage === "verify" && (
          <form onSubmit={handleMfaVerification}>
            <h3>Two-Factor Verification</h3>

            <p>
              Enter the six-digit code from your
              authenticator app.
            </p>

            <label htmlFor="owner-otp">
              Authenticator Code
            </label>

            <input
              id="owner-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={event =>
                setOtp(
                  event.target.value.replace(/\D/g, "").slice(0, 6)
                )
              }
              required
            />

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
            >
              {loading ? "Verifying..." : "Verify"}
            </button>
          </form>
        )}

        {/* Read-only browser Device ID diagnostic */}
        <section
          className="owner-admin-login__diagnostics"
          aria-labelledby="device-id-diagnostics-title"
          style={{
            marginTop: "24px",
            padding: "16px",
            border: "1px solid #D4AF37",
            borderRadius: "10px",
            overflowWrap: "anywhere"
          }}
        >
          <h3 id="device-id-diagnostics-title">
            Read-only Device ID Diagnostic
          </h3>

          <p>
            This reads only the saved device ID for this exact
            website address. It does not create, save, approve,
            or submit a device.
          </p>

          <p>
            <strong>Current website origin:</strong>{" "}
            {deviceIdDiagnostic.origin}
          </p>

          <button
            type="button"
            onClick={refreshDeviceIdDiagnostic}
            disabled={loading}
          >
            Refresh Device ID
          </button>

          <p>
            <strong>Saved ID available:</strong>{" "}
            {deviceIdDiagnostic.available ? "Yes" : "No"}
          </p>

          <p>
            <strong>ID format valid:</strong>{" "}
            {deviceIdDiagnostic.available
              ? deviceIdDiagnostic.valid ? "Yes" : "No"
              : "Not applicable"}
          </p>

          <p>
            <strong>Saved Device ID:</strong>{" "}
            {deviceIdDiagnostic.value ||
              "Not found on this website origin"}
          </p>

          {deviceIdDiagnostic.error && (
            <p role="alert" className="owner-admin-login__error">
              {deviceIdDiagnostic.error}
            </p>
          )}

          <p>
            Compare this value with the existing trusted ID only.
            Do not share it publicly or use it to approve another device.
          </p>
        </section>

        {/* Read-only MFA diagnostics */}
        <section
          className="owner-admin-login__diagnostics"
          aria-labelledby="mfa-diagnostics-title"
          style={{
            marginTop: "24px",
            padding: "16px",
            border: "1px solid #D4AF37",
            borderRadius: "10px",
            overflowWrap: "anywhere"
          }}
        >
          <h3 id="mfa-diagnostics-title">
            MFA Diagnostic Information
          </h3>

          <p>
            Read-only information from the current
            authenticated session.
          </p>

          <button
            type="button"
            onClick={refreshDiagnostics}
            disabled={diagnosticsLoading || loading}
          >
            {diagnosticsLoading
              ? "Reading diagnostics..."
              : "Refresh MFA Diagnostics"}
          </button>

          {diagnostics.error && (
            <p role="alert" className="owner-admin-login__error">
              {diagnostics.error}
            </p>
          )}

          <div>
            <p>
              <strong>Current AAL:</strong>{" "}
              {displayValue(diagnostics.currentLevel)}
            </p>

            <p>
              <strong>Next AAL:</strong>{" "}
              {displayValue(diagnostics.nextLevel)}
            </p>

            <p>
              <strong>Last checked:</strong>{" "}
              {diagnostics.checkedAt
                ? new Date(diagnostics.checkedAt).toLocaleString()
                : "Not checked"}
            </p>
          </div>

          <h4>Registered TOTP Factors</h4>

          {diagnostics.factors.length === 0 ? (
            <p>No factor information loaded.</p>
          ) : (
            diagnostics.factors.map((factor, index) => (
              <article
                key={factor.id || index}
                style={{
                  marginTop: "12px",
                  padding: "12px",
                  border: "1px solid #777",
                  borderRadius: "8px"
                }}
              >
                <p>
                  <strong>Factor ID:</strong>{" "}
                  {displayValue(factor.id)}
                </p>

                <p>
                  <strong>Friendly Name:</strong>{" "}
                  {displayValue(factor.friendlyName)}
                </p>

                <p>
                  <strong>Status:</strong>{" "}
                  {displayValue(factor.status)}
                </p>

                <p>
                  <strong>Created:</strong>{" "}
                  {displayValue(factor.createdAt)}
                </p>

                <p>
                  <strong>Updated:</strong>{" "}
                  {displayValue(factor.updatedAt)}
                </p>
              </article>
            ))
          )}

          <p>
            This panel does not show authenticator secrets,
            QR codes, OTP codes, access tokens or session tokens.
            It does not enroll, remove or modify any MFA factor.
          </p>
        </section>

        <button
          type="button"
          onClick={openFirstOwnerSetup}
          disabled={loading}
        >
          First Owner Setup
        </button>

        <button
          type="button"
          onClick={handleSignOut}
          disabled={loading}
        >
          Sign Out
        </button>
      </section>
    </main>
  );
}
