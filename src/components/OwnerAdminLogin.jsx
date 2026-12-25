import React, { useEffect, useState } from "react";

export default function OwnerAdminLogin({
  supabase,
  authorizeAdmin,
  onAdminReady,
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    return () => {
      setPassword("");
      setOtp("");
      setManualSecret("");
    };
  }, []);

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
      setError(
        err.message || "Owner Admin authorization failed."
      );
      setStage("error");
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

      await inspectMFA(data.user);
    } catch (err) {
      setError(err.message || "Login failed.");
      setStage("login");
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
      setError(err.message || "Unable to inspect MFA factors.");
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
        throw new Error("MFA challenge creation failed.");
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
        <p role="alert">Supabase client is not configured.</p>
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
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <button
            type="submit"
            disabled={loading || !email || !password}
          >
            {loading ? "Authenticating..." : "Login"}
          </button>
        </form>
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

      {stage === "error" && (
        <section>
          <h3>Access Not Granted</h3>
          <p>
            Owner Admin access is blocked until authentication
            and authorization succeed.
          </p>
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
