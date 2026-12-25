import React, { useEffect, useState } from "react";

export default function MFAVerification({ supabase, onVerified }) {
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [user, setUser] = useState(null);
  const [factors, setFactors] = useState([]);
  const [factorId, setFactorId] = useState("");
  const [otp, setOtp] = useState("");
  const [status, setStatus] = useState("checking");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) {
      setError("Supabase client is not configured.");
      setStatus("error");
      setLoading(false);
      return;
    }

    let active = true;

    async function initialize() {
      try {
        setLoading(true);
        setError("");

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;

        if (!user) {
          if (active) setStatus("unauthenticated");
          return;
        }

        if (!active) return;
        setUser(user);

        const {
          data: assurance,
          error: assuranceError,
        } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

        if (assuranceError) throw assuranceError;
        if (!active) return;

        if (assurance?.currentLevel === "aal2") {
          setStatus("verified");
          return;
        }

        const {
          data: factorData,
          error: factorError,
        } = await supabase.auth.mfa.listFactors();

        if (factorError) throw factorError;
        if (!active) return;

        const verifiedFactors = (factorData?.totp || []).filter(
          (factor) => factor.status === "verified"
        );

        if (verifiedFactors.length === 0) {
          setStatus("no-factor");
          return;
        }

        setFactors(verifiedFactors);
        setFactorId(verifiedFactors[0].id);
        setStatus("pending");
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to initialize MFA.");
          setStatus("error");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, [supabase]);

  async function verifyOTP(event) {
    event.preventDefault();

    if (!supabase || !factorId || verifying) return;

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter a valid six-digit OTP.");
      return;
    }

    try {
      setVerifying(true);
      setError("");
      setMessage("");

      const {
        data: challengeData,
        error: challengeError,
      } = await supabase.auth.mfa.challenge({ factorId });

      if (challengeError) throw challengeError;

      if (!challengeData?.id) {
        throw new Error("Unable to create MFA challenge.");
      }

      const { error: verifyError } =
        await supabase.auth.mfa.verify({
          factorId,
          challengeId: challengeData.id,
          code: otp,
        });

      if (verifyError) throw verifyError;

      const {
        data: assurance,
        error: assuranceError,
      } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

      if (assuranceError) throw assuranceError;

      if (assurance?.currentLevel !== "aal2") {
        throw new Error("MFA verification did not reach AAL2.");
      }

      setStatus("verified");
      setOtp("");
      setMessage("Authenticator verification successful.");

      if (typeof onVerified === "function") {
        onVerified({
          userId: user.id,
          assuranceLevel: "aal2",
        });
      }
    } catch (err) {
      setError(err.message || "OTP verification failed.");
      setOtp("");
    } finally {
      setVerifying(false);
    }
  }

  if (loading) {
    return (
      <section className="mfa-verification">
        <p>Checking authentication status...</p>
      </section>
    );
  }

  if (status === "unauthenticated") {
    return (
      <section className="mfa-verification">
        <h2>Owner Admin Verification</h2>
        <p>Please sign in first.</p>
      </section>
    );
  }

  if (status === "error") {
    return (
      <section className="mfa-verification">
        <h2>MFA Verification Error</h2>
        <p role="alert">{error}</p>
      </section>
    );
  }

  if (status === "no-factor") {
    return (
      <section className="mfa-verification">
        <h2>MFA Enrollment Required</h2>
        <p>
          No verified TOTP authenticator was found.
          Complete MFA enrollment before continuing.
        </p>
      </section>
    );
  }

  if (status === "verified") {
    return (
      <section className="mfa-verification">
        <h2>Authentication Successful</h2>
        <p>Your session has reached AAL2.</p>
        <p>Owner Admin MFA verification completed.</p>
      </section>
    );
  }

  return (
    <section className="mfa-verification">
      <h2>MISHTIKA Owner Admin</h2>
      <h3>Two-Factor Authentication</h3>

      <p>Enter the six-digit code from Google Authenticator.</p>
      <p>Account: {user?.email || "Authenticated user"}</p>

      {error && (
        <p role="alert" className="mfa-error">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="mfa-message">
          {message}
        </p>
      )}

      {factors.length > 1 && (
        <div>
          <label htmlFor="mfa-factor">Authenticator</label>
          <select
            id="mfa-factor"
            value={factorId}
            onChange={(event) => setFactorId(event.target.value)}
          >
            {factors.map((factor) => (
              <option key={factor.id} value={factor.id}>
                {factor.friendly_name || "Authenticator"}
              </option>
            ))}
          </select>
        </div>
      )}

      <form onSubmit={verifyOTP}>
        <label htmlFor="mfa-verification-code">
          Authentication Code
        </label>

        <input
          id="mfa-verification-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={otp}
          onChange={(event) =>
            setOtp(event.target.value.replace(/\D/g, ""))
          }
          placeholder="000000"
          required
        />

        <button
          type="submit"
          disabled={verifying || otp.length !== 6 || !factorId}
        >
          {verifying ? "Verifying..." : "Verify & Continue"}
        </button>
      </form>
    </section>
  );
}
