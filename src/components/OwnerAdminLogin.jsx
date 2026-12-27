
import React, { useEffect, useState } from "react";

const FIRST_OWNER_SETUP_URL =
  "https://cmvqrrxdtzlozjjsxdtz.supabase.co/functions/v1/mishtika-first-owner-setup";

const EMAIL_KEY = "mishtika_owner_recovery_email";
const RECOVERY_KEY = "mishtika_owner_recovery_pending";

function hasRecoveryCallback() {
  const url = new URL(window.location.href);
  const hash = new URLSearchParams(
    url.hash.replace(/^#/, "")
  );

  return (
    url.searchParams.has("code") ||
    url.searchParams.get("type") === "recovery" ||
    hash.get("type") === "recovery"
  );
}

function getSavedEmail() {
  try {
    return sessionStorage.getItem(EMAIL_KEY) || "";
  } catch {
    return "";
  }
}

function createDeviceId() {
  const key = "mishtika_admin_device_id";

  try {
    const saved = localStorage.getItem(key);
    if (saved) return saved;
  } catch {}

  if (!globalThis.crypto?.getRandomValues) {
    throw new Error(
      "Secure device identification unavailable."
    );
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
    localStorage.setItem(key, id);
  } catch {}

  return id;
}

export default function OwnerAdminLogin({
  supabase,
  authorizeAdmin,
  onAdminReady
}) {
  const [stage, setStage] = useState("login");
  const [email, setEmail] = useState(getSavedEmail);
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const clearMessages = () => {
    setMessage("");
    setError("");
  };

  const checkDeviceAuthorization = async () => {
    const { data, error: functionError } =
      await supabase.functions.invoke(
        "admin-session-guard",
        {
          body: {
            device_id: createDeviceId(),
            device_label:
              (navigator.userAgent ||
                "MISHTIKA Owner Admin Browser").slice(0, 120),
            trust_device: true
          }
        }
      );

    if (functionError || data?.allowed !== true) {
      let detail = data?.error || data?.reason;

      if (!detail && functionError?.context?.json) {
        try {
          const response =
            await functionError.context.json();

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
    const { data: assurance, error: assuranceError } =
      await supabase.auth.mfa
        .getAuthenticatorAssuranceLevel();

    if (assuranceError) throw assuranceError;

    if (assurance?.currentLevel !== "aal2") {
      throw new Error(
        "AAL2 authentication is required."
      );
    }

    await checkDeviceAuthorization();

    const result = await authorizeAdmin();

    if (!result || result.authorized !== true) {
      throw new Error(
        result?.error ||
        "Owner Admin authorization failed."
      );
    }

    onAdminReady?.({
      ...result,
      assuranceLevel: "aal2"
    });
  };

  const startEnrollment = async () => {
    const { data: factors, error: factorsError } =
      await supabase.auth.mfa.listFactors();

    if (factorsError) throw factorsError;

    const verified = (factors?.totp || []).find(
      factor => factor.status === "verified"
    );

    if (verified) {
      setFactorId(verified.id);
      setStage("verify");
      return;
    }

    const pending = (factors?.totp || []).find(
      factor => factor.status !== "verified"
    );

    if (pending) {
      const { error: unenrollError } =
        await supabase.auth.mfa.unenroll({
          factorId: pending.id
        });

      if (unenrollError) throw unenrollError;
    }

    const { data, error: enrollError } =
      await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "MISHTIKA Owner Admin"
      });

    if (enrollError) throw enrollError;

    if (!data?.id || !data?.totp?.qr_code) {
      throw new Error(
        "Incomplete authenticator enrollment response."
      );
    }

    setFactorId(data.id);
    setQrCode(data.totp.qr_code);
    setSecret(data.totp.secret || "");
    setStage("enroll");
  };

  const inspectMFA = async () => {
    const { data, error: factorsError } =
      await supabase.auth.mfa.listFactors();

    if (factorsError) throw factorsError;

    const verified = (data?.totp || []).find(
      factor => factor.status === "verified"
    );

    if (!verified) {
      await startEnrollment();
      return;
    }

    setFactorId(verified.id);

    const { data: assurance, error: assuranceError } =
      await supabase.auth.mfa
        .getAuthenticatorAssuranceLevel();

    if (assuranceError) throw assuranceError;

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
      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });

      if (loginError) throw loginError;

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
        throw new Error(
          "Enter your email address first."
        );
      }

      try {
        sessionStorage.setItem(EMAIL_KEY, cleanEmail);
        sessionStorage.setItem(RECOVERY_KEY, "1");
      } catch {
        throw new Error(
          "Browser session storage is unavailable."
        );
      }

      const redirectTo =
        `${window.location.origin}/owner-admin`;

      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(
          cleanEmail,
          { redirectTo }
        );

      if (resetError) {
        try {
          sessionStorage.removeItem(RECOVERY_KEY);
        } catch {}
        throw resetError;
      }

      setPassword("");

      setMessage(
        "Password recovery email requested. Open the recovery link in this same browser. Your email address will be retained."
      );
    } catch (err) {
      setError(
        err?.message ||
        "Unable to send password recovery email."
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
      if (newPassword.length < 12) {
        throw new Error(
          "Password must contain at least 12 characters."
        );
      }

      const recoveryPending =
        sessionStorage.getItem(RECOVERY_KEY) === "1";

      if (!recoveryPending) {
        throw new Error(
          "Recovery session was not confirmed. Request a new recovery link."
        );
      }

      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!sessionData?.session) {
        throw new Error(
          "Recovery session is missing. Open the recovery link again in the same browser."
        );
      }

      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;

      if (!userData?.user) {
        throw new Error(
          "Recovery account could not be verified."
        );
      }

      const { error: updateError } =
        await supabase.auth.updateUser({
          password: newPassword
        });

      if (updateError) throw updateError;

      const { error: signOutError } =
        await supabase.auth.signOut();

      if (signOutError) throw signOutError;

      try {
        sessionStorage.removeItem(RECOVERY_KEY);
      } catch {}

      setNewPassword("");
      setPassword("");
      setOtp("");
      setFactorId("");
      setQrCode("");
      setSecret("");
      setStage("login");

      setMessage(
        "Password updated successfully. Sign in with your new password."
      );
    } catch (err) {
      setError(
        err?.message ||
        "Unable to update password."
      );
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
        throw new Error(
          "Enter the 6-digit authenticator code."
        );
      }

      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({
          factorId
        });

      if (challengeError) throw challengeError;

      if (!challenge?.id) {
        throw new Error(
          "Unable to create authenticator challenge."
        );
      }

      const { error: verifyError } =
        await supabase.auth.mfa.verify({
          factorId,
          challengeId: challenge.id,
          code: otp
        });

      if (verifyError) throw verifyError;

      setOtp("");

      await checkAdminAuthorization();
    } catch (err) {
      setError(
        err?.message ||
        "Authenticator verification failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleEnrollmentVerification =
    async event => {
      event.preventDefault();
      clearMessages();
      setLoading(true);

      try {
        if (!/^\d{6}$/.test(otp)) {
          throw new Error(
            "Enter the 6-digit authenticator code."
          );
        }

        const { data: challenge, error: challengeError } =
          await supabase.auth.mfa.challenge({
            factorId
          });

        if (challengeError) throw challengeError;

        const { error: verifyError } =
          await supabase.auth.mfa.verify({
            factorId,
            challengeId: challenge.id,
            code: otp
          });

        if (verifyError) throw verifyError;

        const { data: factors, error: factorsError } =
          await supabase.auth.mfa.listFactors();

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
      setOtp("");
      setFactorId("");
      setQrCode("");
      setSecret("");
      setNewPassword("");
    } catch (err) {
      setError(
        err?.message || "Unable to sign out."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange(
      (event) => {
        if (!active) return;

        if (event === "PASSWORD_RECOVERY") {
          setError("");
          setMessage(
            "Recovery link verified. Set your new password."
          );
          setStage("update-password");
        }
      }
    );

    async function inspectSession() {
      try {
        const callback = hasRecoveryCallback();

        const pending =
          sessionStorage.getItem(RECOVERY_KEY) === "1";

        const { data, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError) throw sessionError;
        if (!active) return;

        if (callback || pending) {
          if (!data?.session) {
            throw new Error(
              "Recovery session could not be verified. Do not update the password. Open the recovery link again or request a fresh link."
            );
          }

          setStage("update-password");
          setMessage(
            "Recovery session detected. Set your new password."
          );
          return;
        }

        if (data?.session) {
          await inspectMFA();
        }
      } catch (err) {
        if (active) {
          setError(
            err?.message ||
            "Unable to inspect login session."
          );
        }
      }
    }

    inspectSession();

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const openFirstOwnerSetup = () => {
    window.open(
      FIRST_OWNER_SETUP_URL,
      "_blank",
      "noopener,noreferrer"
    );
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

        {stage === "login" && (
          <form onSubmit={handleLogin}>
            <label htmlFor="owner-email">
              Email
            </label>

            <input
              id="owner-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={event =>
                setEmail(event.target.value)
              }
              required
            />

            <label htmlFor="owner-password">
              Password
            </label>

            <input
              id="owner-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={event =>
                setPassword(event.target.value)
              }
              required
            />

            <button
              type="submit"
              disabled={loading}
            >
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
              onChange={event =>
                setNewPassword(event.target.value)
              }
              required
            />

            <button
              type="submit"
              disabled={loading || newPassword.length < 12}
            >
              {loading ? "Updating..." : "Update Password"}
            </button>
          </form>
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
                Manual setup key:{" "}
                <strong>{secret}</strong>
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
                  event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 6)
                )
              }
              required
            />

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
            >
              {loading
                ? "Verifying..."
                : "Verify and Enable MFA"}
            </button>
          </form>
        )}

        {stage === "verify" && (
          <form onSubmit={handleMfaVerification}>
            <h3>Two-Factor Verification</h3>

            <p>
              Enter the six-digit code from your authenticator app.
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
                  event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 6)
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
