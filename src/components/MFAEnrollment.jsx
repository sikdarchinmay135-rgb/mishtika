
import React, { useEffect, useState } from "react";

export default function MFAEnrollment({ supabase }) {
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const [user, setUser] = useState(null);
  const [factorId, setFactorId] = useState("");
  const [pendingFactorId, setPendingFactorId] = useState("");

  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [otp, setOtp] = useState("");

  const [status, setStatus] = useState("checking");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) {
      setError("Supabase client is not configured.");
      setLoading(false);
      setStatus("error");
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
          if (active) {
            setStatus("unauthenticated");
            setUser(null);
          }
          return;
        }

        if (!active) return;

        setUser(user);

        const {
          data,
          error: factorsError,
        } = await supabase.auth.mfa.listFactors();

        if (factorsError) throw factorsError;
        if (!active) return;

        const verifiedFactor = (data?.totp || []).find(
          (factor) => factor.status === "verified"
        );

        const pendingFactor = (data?.totp || []).find(
          (factor) => factor.status === "unverified"
        );

        if (verifiedFactor) {
          setFactorId(verifiedFactor.id);
          setPendingFactorId("");
          setStatus("verified");
        } else if (pendingFactor) {
          setFactorId("");
          setPendingFactorId(pendingFactor.id);
          setStatus("pending-existing");
        } else {
          setFactorId("");
          setPendingFactorId("");
          setStatus("not-enrolled");
        }
      } catch (err) {
        if (active) {
          setError(err?.message || "Unable to check MFA status.");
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

  async function enrollMFA() {
    if (!supabase || !user || enrolling) return;

    try {
      setEnrolling(true);
      setError("");
      setMessage("");

      const {
        data: factors,
        error: factorsError,
      } = await supabase.auth.mfa.listFactors();

      if (factorsError) throw factorsError;

      const verified = (factors?.totp || []).find(
        (factor) => factor.status === "verified"
      );

      if (verified) {
        setFactorId(verified.id);
        setStatus("verified");
        return;
      }

      const pending = (factors?.totp || []).find(
        (factor) => factor.status === "unverified"
      );

      if (pending) {
        setPendingFactorId(pending.id);
        setStatus("pending-existing");
        setMessage(
          "An incomplete authenticator enrollment was found. Resolve it before starting another enrollment."
        );
        return;
      }

      const {
        data,
        error: enrollError,
      } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "MISHTIKA Owner Admin",
      });

      if (enrollError) throw enrollError;

      if (!data?.id || !data?.totp?.qr_code) {
        throw new Error("Incomplete TOTP enrollment response.");
      }

      setFactorId(data.id);
      setPendingFactorId("");
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret || "");
      setOtp("");
      setStatus("pending");

      setMessage(
        "Scan the new QR code using Google Authenticator, then verify a fresh six-digit code."
      );
    } catch (err) {
      setError(err?.message || "MFA enrollment failed.");
    } finally {
      setEnrolling(false);
    }
  }

  async function cancelPendingEnrollment() {
    if (!supabase || !pendingFactorId || enrolling) return;

    try {
      setEnrolling(true);
      setError("");
      setMessage("");

      const {
        data: factors,
        error: factorsError,
      } = await supabase.auth.mfa.listFactors();

      if (factorsError) throw factorsError;

      const pending = (factors?.totp || []).find(
        (factor) =>
          factor.id === pendingFactorId &&
          factor.status === "unverified"
      );

      if (!pending) {
        throw new Error(
          "Pending factor could not be confirmed. Refresh and check MFA status again."
        );
      }

      const {
        error: removeError,
      } = await supabase.auth.mfa.unenroll({
        factorId: pending.id,
      });

      if (removeError) throw removeError;

      const {
        data: refreshed,
        error: refreshError,
      } = await supabase.auth.mfa.listFactors();

      if (refreshError) throw refreshError;

      const stillExists = (refreshed?.totp || []).some(
        (factor) => factor.id === pending.id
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
      setStatus("not-enrolled");

      setMessage(
        "Incomplete enrollment cancelled. You can now start a fresh authenticator enrollment."
      );
    } catch (err) {
      setError(
        err?.message || "Unable to cancel incomplete enrollment."
      );
    } finally {
      setEnrolling(false);
    }
  }

  async function verifyMFA(event) {
    event.preventDefault();

    if (!supabase || !factorId || verifying) return;

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter a valid 6-digit authenticator code.");
      return;
    }

    try {
      setVerifying(true);
      setError("");
      setMessage("");

      const {
        data: challengeData,
        error: challengeError,
      } = await supabase.auth.mfa.challenge({
        factorId,
      });

      if (challengeError) throw challengeError;

      if (!challengeData?.id) {
        throw new Error("Unable to create MFA challenge.");
      }

      const {
        data: verifyData,
        error: verifyError,
      } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code: otp,
      });

      if (verifyError) throw verifyError;

      if (!verifyData) {
        throw new Error("MFA verification was unsuccessful.");
      }

      const {
        data: factors,
        error: factorsError,
      } = await supabase.auth.mfa.listFactors();

      if (factorsError) throw factorsError;

      const verified = (factors?.totp || []).some(
        (factor) =>
          factor.id === factorId &&
          factor.status === "verified"
      );

      if (!verified) {
        throw new Error("Verification could not be confirmed.");
      }

      setStatus("verified");
      setOtp("");
      setQrCode("");
      setSecret("");
      setPendingFactorId("");

      setMessage(
        "TOTP MFA successfully enrolled and verified."
      );
    } catch (err) {
      setError(
        err?.message || "OTP verification failed. Try again."
      );
    } finally {
      setVerifying(false);
    }
  }

  if (loading) {
    return (
      <section className="mfa-container">
        <p>Checking MFA status...</p>
      </section>
    );
  }

  if (status === "unauthenticated") {
    return (
      <section className="mfa-container">
        <h2>Owner Admin MFA</h2>
        <p>Please sign in before enrolling MFA.</p>
      </section>
    );
  }

  if (status === "error" && !user) {
    return (
      <section className="mfa-container">
        <h2>MFA Enrollment</h2>
        <p role="alert">{error}</p>
      </section>
    );
  }

  return (
    <section className="mfa-container">
      <h2>MISHTIKA Owner Admin MFA</h2>

      <p>
        Secure your Owner Admin account using Google Authenticator.
      </p>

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

      {status === "verified" && (
        <div>
          <h3>MFA Successfully Verified</h3>
          <p>Your TOTP authentication factor is active.</p>
        </div>
      )}

      {status === "pending-existing" && (
        <div>
          <h3>Incomplete Enrollment Found</h3>

          <p>
            An unfinished authenticator setup exists for this
            account. Its original QR code and secret cannot be
            recovered from Supabase.
          </p>

          <p>
            Cancel the incomplete enrollment only if you no
            longer have the original QR code or setup key.
          </p>

          <button
            type="button"
            onClick={cancelPendingEnrollment}
            disabled={enrolling}
          >
            {enrolling
              ? "Checking and cancelling..."
              : "Cancel Incomplete Enrollment"}
          </button>
        </div>
      )}

      {status === "not-enrolled" && (
        <div>
          <h3>Enable Two-Factor Authentication</h3>

          <p>
            Register your authenticator application before
            accessing protected Owner Admin features.
          </p>

          <button
            type="button"
            onClick={enrollMFA}
            disabled={enrolling}
          >
            {enrolling
              ? "Starting enrollment..."
              : "Start MFA Enrollment"}
          </button>
        </div>
      )}

      {status === "pending" && (
        <div>
          <h3>Step 1 — Scan QR Code</h3>

          {qrCode && (
            <img
              src={qrCode}
              alt="TOTP enrollment QR code"
              width="220"
              height="220"
            />
          )}

          <p>
            Open Google Authenticator and scan this new QR code.
          </p>

          {secret && (
            <details>
              <summary>
                Can't scan? Enter setup key manually
              </summary>

              <p>
                Enter this key into your authenticator app manually.
              </p>

              <code>{secret}</code>
            </details>
          )}

          <h3>Step 2 — Verify OTP</h3>

          <form onSubmit={verifyMFA}>
            <label htmlFor="mfa-otp">
              Six-digit authenticator code
            </label>

            <input
              id="mfa-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="000000"
              required
            />

            <button
              type="submit"
              disabled={verifying || otp.length !== 6}
            >
              {verifying
                ? "Verifying..."
                : "Verify and Activate MFA"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
