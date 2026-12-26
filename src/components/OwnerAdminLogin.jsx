import React, { useEffect, useState } from "react";

const FIRST_OWNER_SETUP_URL =
  "https://cmvqrrxdtzlozjjsxdtz.supabase.co/functions/v1/mishtika-first-owner-setup";

const RECOVERY_COOLDOWN_SECONDS = 60;

function createDeviceId() {
  const storageKey = "mishtika_admin_device_id";

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) return saved;
  } catch {}

  const cryptoAPI = globalThis.crypto;

  if (!cryptoAPI?.getRandomValues) {
    throw new Error("Secure device identification is unavailable.");
  }

  const bytes = new Uint8Array(16);
  cryptoAPI.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0")
  );

  const deviceId = [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");

  try {
    localStorage.setItem(storageKey, deviceId);
  } catch {}

  return deviceId;
}

function hasRecoveryCallback() {
  const url = new URL(window.location.href);
  const hashParams = new URLSearchParams(
    url.hash.replace(/^#/, "")
  );

  return (
    url.searchParams.has("code") ||
    url.searchParams.get("type") === "recovery" ||
    hashParams.get("type") === "recovery"
  );
}

export default function OwnerAdminLogin({
  supabase,
  authorizeAdmin,
  onAdminReady,
}) {
  const [stage, setStage] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [recoveryCooldown, setRecoveryCooldown] = useState(0);

  const clearMessages = () => {
    setMessage("");
    setError("");
  };

  useEffect(() => {
    if (recoveryCooldown <= 0) return;

    const timer = window.setInterval(() => {
      setRecoveryCooldown((current) =>
        Math.max(0, current - 1)
      );
    }, 1000);

    return () => window.clearInterval(timer);
  }, [recoveryCooldown > 0]);

  const getDeviceLabel = () => {
    const agent =
      typeof navigator !== "undefined" ? navigator.userAgent : "";

    return (agent || "MISHTIKA Owner Admin Browser").slice(0, 120);
  };

  const checkDeviceAuthorization = async () => {
    const { data, error: functionError } =
      await supabase.functions.invoke("admin-session-guard", {
        body: {
          device_id: createDeviceId(),
          device_label: getDeviceLabel(),
          trust_device: true,
        },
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
          "This device is not authorized. Owner approval may be required."
      );
    }

    return data;
  };

  const checkAdminAuthorization = async () => {
    const { data: assurance, error: assuranceError } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (assuranceError) throw assuranceError;

    if (assurance?.currentLevel !== "aal2") {
      setStage("verify");
      return;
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
      assuranceLevel: "aal2",
    });
  };

  const startEnrollment = async () => {
    clearMessages();

    const { data: factors, error: factorsError } =
      await supabase.auth.mfa.listFactors();

    if (factorsError) throw factorsError;

    const verified = factors?.totp?.find(
      (factor) => factor.status === "verified"
    );

    if (verified) {
      setFactorId(verified.id);
      setStage("verify");
      return;
    }

    const existing = factors?.totp?.find(
      (factor) => factor.status !== "verified"
    );

    if (existing) {
      const { error: unenrollError } =
        await supabase.auth.mfa.unenroll({
          factorId: existing.id,
        });

      if (unenrollError) throw unenrollError;
    }

    const { data, error: enrollError } =
      await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "MISHTIKA Owner Admin",
      });

    if (enrollError) throw enrollError;

    setFactorId(data.id);
    setQrCode(data.totp?.qr_code || "");
    setSecret(data.totp?.secret || "");
    setStage("enroll");
  };

  const inspectMFA = async () => {
    const { data, error: factorsError } =
      await supabase.auth.mfa.listFactors();

    if (factorsError) throw factorsError;

    const verified = data?.totp?.find(
      (factor) => factor.status === "verified"
    );

    if (!verified) {
      await startEnrollment();
      return;
    }

    setFactorId(verified.id);

    const { data: assurance, error: assuranceError } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (assuranceError) throw assuranceError;

    if (assurance?.currentLevel === "aal2") {
      await checkAdminAuthorization();
    } else {
      setStage("verify");
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (loginError) throw loginError;

      await inspectMFA();
    } catch (err) {
      setError(err?.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleEnrollmentVerification = async (event) => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({
          factorId,
        });

      if (challengeError) throw challengeError;

      const { error: verifyError } =
        await supabase.auth.mfa.verify({
          factorId,
          challengeId: challenge.id,
          code: otp.trim(),
        });

      if (verifyError) throw verifyError;

      setOtp("");
      setMessage("Authenticator verification successful.");

      await checkAdminAuthorization();
    } catch (err) {
      setError(
        err?.message || "Authenticator verification failed."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMfaVerification = async (event) => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({
          factorId,
        });

      if (challengeError) throw challengeError;

      const { error: verifyError } =
        await supabase.auth.mfa.verify({
          factorId,
          challengeId: challenge.id,
          code: otp.trim(),
        });

      if (verifyError) throw verifyError;

      setOtp("");
      await checkAdminAuthorization();
    } catch (err) {
      setError(err?.message || "MFA verification failed.");
    } finally {
      setLoading(false);
    }
  };

  // Send password recovery email.
  // Supabase Reset Password template must contain {{ .Token }}.
  const handleForgotPassword = async (event) => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      if (!email.trim()) {
        throw new Error("Enter your email address first.");
      }

      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/`,
          }
        );

      if (resetError) throw resetError;

      setOtp("");
      setStage("recovery-otp");
      setRecoveryCooldown(RECOVERY_COOLDOWN_SECONDS);

      setMessage(
        "If this email is registered, a recovery code has been sent. Check your inbox."
      );
    } catch (err) {
      setError(err?.message || "Unable to send recovery code.");
    } finally {
      setLoading(false);
    }
  };

  // Verify the six-digit password recovery OTP.
  const handleRecoveryOtpVerification = async (event) => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      if (!email.trim()) {
        throw new Error("Email address is required.");
      }

      if (!/^\d{6}$/.test(otp.trim())) {
        throw new Error("Enter the complete six-digit recovery code.");
      }

      const { error: verifyError } =
        await supabase.auth.verifyOtp({
          email: email.trim(),
          token: otp.trim(),
          type: "recovery",
        });

      if (verifyError) throw verifyError;

      setOtp("");
      setNewPassword("");
      setStage("update-password");

      setMessage(
        "Recovery code verified. Set your new password."
      );
    } catch (err) {
      setError(
        err?.message ||
          "Recovery code is invalid or expired. Request a new code."
      );
    } finally {
      setLoading(false);
    }
  };

  // Resend recovery code with a cooldown.
  const handleResendRecoveryCode = async () => {
    clearMessages();

    if (recoveryCooldown > 0 || loading) return;

    setLoading(true);

    try {
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo: `${window.location.origin}/`,
          }
        );

      if (resetError) throw resetError;

      setOtp("");
      setRecoveryCooldown(RECOVERY_COOLDOWN_SECONDS);

      setMessage("A new recovery code has been requested.");
    } catch (err) {
      setError(
        err?.message ||
          "Unable to resend code. Please respect the email sending limit."
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordUpdate = async (event) => {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      if (newPassword.length < 8) {
        throw new Error(
          "Password must contain at least 8 characters."
        );
      }

      const { error: updateError } =
        await supabase.auth.updateUser({
          password: newPassword,
        });

      if (updateError) throw updateError;

      const { error: signOutError } =
        await supabase.auth.signOut();

      if (signOutError) throw signOutError;

      setNewPassword("");
      setPassword("");
      setOtp("");
      setFactorId("");
      setQrCode("");
      setSecret("");
      setRecoveryCooldown(0);
      setStage("login");

      setMessage(
        "Password updated successfully. Sign in with your new password."
      );
    } catch (err) {
      setError(
        err?.message || "Unable to update password."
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
      setRecoveryCooldown(0);
    } catch (err) {
      setError(err?.message || "Unable to sign out.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const recoveryCallback = hasRecoveryCallback();

    const inspectSession = async () => {
      try {
        const { data, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!active) return;

        if (recoveryCallback) {
          setStage("update-password");
          return;
        }

        if (data?.session) {
          setLoading(true);
          await inspectMFA();
        }
      } catch (err) {
        if (active) {
          setError(
            err?.message || "Unable to inspect login session."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    inspectSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!active) return;

      if (event === "PASSWORD_RECOVERY") {
        setError("");
        setMessage(
          "Recovery verified. Set your new password."
        );
        setStage("update-password");
      }
    });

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
            <label htmlFor="owner-email">Email</label>
            <input
              id="owner-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <label htmlFor="owner-password">Password</label>
            <input
              id="owner-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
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

        {stage === "recovery-otp" && (
          <form onSubmit={handleRecoveryOtpVerification}>
            <h3>Email Recovery Verification</h3>

            <p>
              Enter the six-digit recovery code sent to:
            </p>

            <p>
              <strong>{email}</strong>
            </p>

            <label htmlFor="recovery-otp">
              Recovery Code
            </label>

            <input
              id="recovery-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(event) =>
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
              {loading ? "Verifying..." : "Verify Recovery Code"}
            </button>

            <button
              type="button"
              onClick={handleResendRecoveryCode}
              disabled={loading || recoveryCooldown > 0}
            >
              {recoveryCooldown > 0
                ? `Resend in ${recoveryCooldown}s`
                : "Resend Recovery Code"}
            </button>

            <button
              type="button"
              onClick={() => {
                clearMessages();
                setOtp("");
                setStage("login");
              }}
              disabled={loading}
            >
              Back to Login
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
              onChange={(event) =>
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
              onChange={(event) =>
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

            <button
              type="button"
              onClick={startEnrollment}
              disabled={loading}
            >
              Set Up Authenticator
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
              minLength={8}
              value={newPassword}
              onChange={(event) =>
                setNewPassword(event.target.value)
              }
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Updating..." : "Update Password"}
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
