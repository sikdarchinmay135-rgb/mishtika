
import React, { useEffect, useState } from "react";

const FIRST_OWNER_SETUP_URL =
  "https://cmvqrrxdtzlozjjsxdtz.supabase.co/functions/v1/mishtika-first-owner-setup";

export default function OwnerAdminLogin({
  supabase,
  authorizeAdmin,
  onAdminReady,
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");

  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);

  const [user, setUser] = useState(null);
  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [manualSecret, setManualSecret] = useState("");

  const [stage, setStage] = useState("login");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session?.user) {
        setUser(session.user);
        setPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setError("");
        setMessage("Set your new account password.");
        setStage("update-password");
      }
    });

    return () => {
      subscription.unsubscribe();
      setPassword("");
      setOtp("");
      setManualSecret("");
      setNewPassword("");
      setConfirmPassword("");
    };
  }, [supabase]);

  function clearMessages() {
    setError("");
    setMessage("");
  }

  async function getCurrentUser() {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) throw error;
    if (!user) throw new Error("Authentication required.");

    return user;
  }

  async function checkAdminAuthorization() {
    setChecking(true);
    clearMessages();

    try {
      const currentUser = await getCurrentUser();

      const {
        data: assurance,
        error: assuranceError,
      } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (assuranceError) throw assuranceError;

      if (assurance?.currentLevel !== "aal2") {
        throw new Error(
          "Owner Admin access requires verified AAL2 MFA."
        );
      }

      if (typeof authorizeAdmin !== "function") {
        throw new Error(
          "Server-side Admin authorization is not configured."
        );
      }

      const result = await authorizeAdmin();

      if (!result || result.authorized !== true) {
        throw new Error(
          "This account is not authorized as Owner Admin."
        );
      }

      setStage("complete");

      if (typeof onAdminReady === "function") {
        onAdminReady({
          userId: currentUser.id,
          assuranceLevel: "aal2",
        });
      }
    } catch (err) {
      const reason = err?.message || "";

      const firstOwnerRequired =
        /not authorized as Owner Admin|not approved as Owner Admin|OWNER_ADMIN_NOT_AUTHORIZED/i.test(
          reason
        );

      if (firstOwnerRequired) {
        setError("");
        setMessage(
          "This account is not yet registered as Owner Admin. Complete the secure First Owner verification to continue."
        );
        setStage("first-owner-setup");
      } else {
        setError(reason || "Owner Admin authorization failed.");
        setStage("error");
      }
    } finally {
      setChecking(false);
    }
  }

  async function handleLogin(event) {
    event.preventDefault();

    if (!supabase || loading) return;

    setLoading(true);
    clearMessages();

    try {
      const {
        data,
        error: loginError,
      } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (loginError) throw loginError;

      if (!data?.user || !data?.session) {
        throw new Error(
          "Supabase did not return an authenticated session."
        );
      }

      setUser(data.user);
      setPassword("");

      await inspectMFA();
    } catch (err) {
      setError(err.message || "Login failed.");
      setStage("login");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(event) {
    event.preventDefault();

    if (!supabase || loading) return;

    if (!email.trim()) {
      setError("Enter your registered Supabase email first.");
      return;
    }

    setLoading(true);
    clearMessages();

    try {
      const redirectTo =
        `${window.location.origin}/owner-admin`;

      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo }
        );

      if (resetError) throw resetError;

      setMessage(
        "If this email belongs to an account, a password reset link has been sent. Check your inbox."
      );

      setStage("reset-sent");
    } catch (err) {
      setError(
        err.message || "Password reset request failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdatePassword(event) {
    event.preventDefault();

    if (!supabase || loading) return;

    if (newPassword.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    clearMessages();

    try {
      const { error: updateError } =
        await supabase.auth.updateUser({
          password: newPassword,
        });

      if (updateError) throw updateError;

      setNewPassword("");
      setConfirmPassword("");

      await supabase.auth.signOut();

      setUser(null);
      setStage("login");
      setMessage(
        "Password updated successfully. Sign in using your new password."
      );
    } catch (err) {
      setError(
        err.message || "Unable to update password."
      );
    } finally {
      setLoading(false);
    }
  }

  async function inspectMFA() {
    setLoading(true);
    clearMessages();

    try {
      const {
        data,
        error: factorsError,
      } = await supabase.auth.mfa.listFactors();

      if (factorsError) throw factorsError;

      const verifiedFactors = (data?.totp || []).filter(
        (factor) => factor.status === "verified"
      );

      if (verifiedFactors.length > 0) {
        setFactorId(verifiedFactors[0].id);

        const {
          data: assurance,
          error: assuranceError,
        } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

        if (assuranceError) throw assuranceError;

        if (assurance?.currentLevel === "aal2") {
          await checkAdminAuthorization();
        } else {
          setStage("verify");
          setMessage(
            "Enter your Google Authenticator code."
          );
        }
      } else {
        await startEnrollment();
      }
    } catch (err) {
      setError(
        err.message || "Unable to inspect MFA factors."
      );
      setStage("error");
    } finally {
      setLoading(false);
    }
  }

  async function startEnrollment() {
    clearMessages();

    const {
      data,
      error: enrollmentError,
    } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "MISHTIKA Owner Admin",
    });

    if (enrollmentError) throw enrollmentError;

    if (!data?.id || !data?.totp?.qr_code) {
      throw new Error(
        "Supabase returned incomplete enrollment data."
      );
    }

    setFactorId(data.id);
    setQrCode(data.totp.qr_code);
    setManualSecret(data.totp.secret || "");

    setStage("enroll");
    setMessage(
      "Scan the QR code with Google Authenticator."
    );
  }

  async function handleOTPVerification(event) {
    event.preventDefault();

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter a valid six-digit OTP.");
      return;
    }

    if (!factorId || loading) return;

    setLoading(true);
    clearMessages();

    try {
      const {
        data: challenge,
        error: challengeError,
      } = await supabase.auth.mfa.challenge({
        factorId,
      });

      if (challengeError) throw challengeError;

      if (!challenge?.id) {
        throw new Error(
          "MFA challenge creation failed."
        );
      }

      const {
        error: verificationError,
      } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: otp,
      });

      if (verificationError) throw verificationError;

      const {
        data: assurance,
        error: assuranceError,
      } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (assuranceError) throw assuranceError;

      if (assurance?.currentLevel !== "aal2") {
        throw new Error(
          "MFA verification did not reach AAL2."
        );
      }

      setOtp("");
      setQrCode("");
      setManualSecret("");
      setMessage("MFA verification successful.");

      await checkAdminAuthorization();
    } catch (err) {
      setOtp("");
      setError(
        err.message || "Authenticator verification failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    setLoading(true);
    clearMessages();

    try {
      const { error } = await supabase.auth.signOut();

      if (error) throw error;

      setUser(null);
      setFactorId("");
      setOtp("");
      setPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setQrCode("");
      setManualSecret("");
      setStage("login");
      setMessage("Signed out successfully.");
    } catch (err) {
      setError(err.message || "Sign out failed.");
    } finally {
      setLoading(false);
    }
  }

  if (!supabase) {
    return (
      <section className="owner-admin-login">
        <h2>MISHTIKA Owner Admin</h2>
        <p role="alert">
          Supabase client is not configured.
        </p>
      </section>
    );
  }

  return (
    <main className="owner-admin-login">
      <header>
        <h1>MISHTIKA</h1>
        <h2>Owner Admin Login</h2>
        <p>Secure administrative authentication</p>
      </header>

      {error && (
        <div role="alert" className="admin-login-error">
          {error}
        </div>
      )}

      {message && (
        <div role="status" className="admin-login-message">
          {message}
        </div>
      )}

      {stage === "login" && (
        <form onSubmit={handleLogin}>
          <label htmlFor="owner-admin-email">
            Admin Email
          </label>

          <input
            id="owner-admin-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="owner-admin-password">
            Password
          </label>

          <input
            id="owner-admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            required
          />

          <button
            type="submit"
            disabled={loading || !email || !password}
          >
            {loading ? "Authenticating..." : "Login"}
          </button>

          <button
            type="button"
            onClick={() => {
              clearMessages();
              setStage("forgot-password");
            }}
            disabled={loading}
          >
            Forgot Password?
          </button>
        </form>
      )}

      {stage === "forgot-password" && (
        <section>
          <h3>Reset Password</h3>
          <p>
            Enter your registered Supabase email. A secure
            password reset link will be sent if the account
            exists.
          </p>

          <form onSubmit={handleForgotPassword}>
            <label htmlFor="reset-email">
              Registered Email
            </label>

            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) =>
                setEmail(event.target.value)
              }
              required
            />

            <button
              type="submit"
              disabled={loading || !email.trim()}
            >
              {loading
                ? "Sending..."
                : "Send Reset Link"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              clearMessages();
              setStage("login");
            }}
            disabled={loading}
          >
            Back to Login
          </button>
        </section>
      )}

      {stage === "reset-sent" && (
        <section>
          <h3>Check Your Email</h3>
          <p>
            If the account exists, Supabase has sent a
            password reset link.
          </p>
          <p>
            Open the link on this same staging website
            to set your new password.
          </p>

          <button
            type="button"
            onClick={() => {
              clearMessages();
              setStage("login");
            }}
          >
            Back to Login
          </button>
        </section>
      )}

      {stage === "update-password" && (
        <section>
          <h3>Set New Password</h3>

          <form onSubmit={handleUpdatePassword}>
            <label htmlFor="new-owner-password">
              New Password
            </label>

            <input
              id="new-owner-password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              value={newPassword}
              onChange={(event) =>
                setNewPassword(event.target.value)
              }
              required
            />

            <label htmlFor="confirm-owner-password">
              Confirm New Password
            </label>

            <input
              id="confirm-owner-password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.target.value)
              }
              required
            />

            <button
              type="submit"
              disabled={
                loading ||
                newPassword.length < 12 ||
                !confirmPassword
              }
            >
              {loading
                ? "Updating..."
                : "Update Password"}
            </button>
          </form>
        </section>
      )}

      {stage === "enroll" && (
        <section>
          <h3>First Login — MFA Enrollment</h3>

          <p>
            Scan this QR code using Google Authenticator.
          </p>

          {qrCode && (
            <img
              src={qrCode}
              alt="Owner Admin TOTP enrollment QR"
              width="220"
              height="220"
            />
          )}

          {manualSecret && (
            <details>
              <summary>Manual setup key</summary>
              <code>{manualSecret}</code>
            </details>
          )}

          <p>
            After adding the account, enter the six-digit
            code generated by the app.
          </p>

          <form onSubmit={handleOTPVerification}>
            <label htmlFor="owner-admin-enroll-otp">
              Authenticator OTP
            </label>

            <input
              id="owner-admin-enroll-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]{6}"
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, ""))
              }
              required
            />

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
            >
              {loading
                ? "Verifying..."
                : "Verify and Activate MFA"}
            </button>
          </form>
        </section>
      )}

      {stage === "verify" && (
        <section>
          <h3>Two-Factor Authentication</h3>
          <p>Enter your Google Authenticator code.</p>

          <form onSubmit={handleOTPVerification}>
            <label htmlFor="owner-admin-login-otp">
              Six-digit OTP
            </label>

            <input
              id="owner-admin-login-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              pattern="[0-9]{6}"
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, ""))
              }
              required
            />

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
            >
              {loading
                ? "Verifying..."
                : "Verify and Continue"}
            </button>
          </form>
        </section>
      )}

      {stage === "complete" && (
        <section>
          <h3>Authentication Complete</h3>
          <p>Owner Admin identity authorized.</p>
          <p>MFA assurance level: AAL2</p>
        </section>
      )}

      {stage === "first-owner-setup" && (
        <section>
          <h3>Secure First Owner Setup</h3>
          <p>
            Complete the protected First Owner process using the
            pre-authorized account. Email confirmation, authenticator
            MFA (AAL2), and verified mobile OTP are required.
          </p>
          <p>
            The setup page checks authorization on the server. It will
            not grant Owner access unless every security requirement
            passes.
          </p>
          <a
            href={FIRST_OWNER_SETUP_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open Secure First Owner Setup
          </a>
        </section>
      )}

      {stage === "error" && (
        <section>
          <h3>Access Not Granted</h3>
          <p>
            Owner Admin access is blocked until authentication
            and authorization succeed.
          </p>

          <button
            type="button"
            onClick={() => {
              clearMessages();
              setStage("login");
            }}
          >
            Back to Login
          </button>
        </section>
      )}

      {user && stage !== "complete" && (
        <button
          type="button"
          onClick={logout}
          disabled={loading || checking}
        >
          Sign Out
        </button>
      )}

      {checking && (
        <p>Checking Owner Admin authorization...</p>
      )}
    </main>
  );
}
