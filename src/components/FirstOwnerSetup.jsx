
import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";

const styles = {
  page: {
    minHeight: "100vh",
    boxSizing: "border-box",
    padding: "24px 16px",
    display: "grid",
    placeItems: "center",
    background: "#090909",
    color: "#f5f5f5",
    fontFamily: "Arial, sans-serif",
  },
  panel: {
    width: "100%",
    maxWidth: "440px",
    boxSizing: "border-box",
    padding: "26px 20px",
    border: "1px solid #6f5a20",
    borderRadius: "14px",
    background: "#111",
  },
  heading: {
    color: "#D4AF37",
    textAlign: "center",
    margin: "0 0 8px",
  },
  subtitle: {
    textAlign: "center",
    color: "#bbb",
    marginBottom: "24px",
  },
  label: {
    display: "block",
    margin: "16px 0 7px",
    color: "#D4AF37",
    fontSize: "14px",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "13px",
    border: "1px solid #555",
    borderRadius: "8px",
    background: "#1b1b1b",
    color: "#fff",
    fontSize: "16px",
  },
  button: {
    width: "100%",
    padding: "13px",
    marginTop: "16px",
    border: "1px solid #D4AF37",
    borderRadius: "8px",
    background: "#D4AF37",
    color: "#111",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  secondary: {
    background: "#171717",
    color: "#D4AF37",
  },
  message: {
    padding: "12px",
    borderRadius: "8px",
    background: "#18251b",
    color: "#b8edc1",
    overflowWrap: "anywhere",
  },
  error: {
    padding: "12px",
    borderRadius: "8px",
    background: "#301818",
    color: "#ffbaba",
    overflowWrap: "anywhere",
  },
  note: {
    color: "#bbb",
    fontSize: "13px",
    lineHeight: 1.6,
  },
  qr: {
    display: "block",
    width: "220px",
    maxWidth: "100%",
    margin: "16px auto",
    padding: "8px",
    background: "#fff",
    borderRadius: "8px",
  },
};

function createBootstrapCode() {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error(
      "Secure code generation is unavailable in this browser."
    );
  }

  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);

  return Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function unwrapRpcResult(value) {
  return Array.isArray(value) ? value[0] : value;
}

export default function FirstOwnerSetup() {
  const [stage, setStage] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");

  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [factorNeedsEnrollment, setFactorNeedsEnrollment] =
    useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function clearMessages() {
    setMessage("");
    setError("");
  }

  async function checkOwnerSession() {
    const {
      data: sessionData,
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) throw sessionError;

    const session = sessionData?.session;

    if (!session?.access_token || !session?.user?.id) {
      throw new Error("Please sign in again.");
    }

    const {
      data: userData,
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) throw userError;

    const user = userData?.user;

    if (!user?.id || user.id !== session.user.id) {
      throw new Error("The active account could not be verified.");
    }

    if (!user.email_confirmed_at) {
      throw new Error(
        "Email confirmation is required before First Owner setup."
      );
    }

    const {
      data: assurance,
      error: assuranceError,
    } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (assuranceError) throw assuranceError;

    if (assurance?.currentLevel !== "aal2") {
      throw new Error(
        "Verified authenticator MFA (AAL2) is required."
      );
    }

    return user;
  }

  async function inspectFactors() {
    const {
      data,
      error: factorsError,
    } = await supabase.auth.mfa.listFactors();

    if (factorsError) throw factorsError;

    const totpFactors = data?.totp || [];

    const verifiedFactor = totpFactors.find(
      (factor) => factor.status === "verified"
    );

    if (verifiedFactor) {
      setFactorId(verifiedFactor.id);
      setFactorNeedsEnrollment(false);
      setStage("verify");
      return;
    }

    const pendingFactor = totpFactors.find(
      (factor) => factor.status !== "verified"
    );

    if (pendingFactor) {
      setFactorId(pendingFactor.id);
      setFactorNeedsEnrollment(true);
      setStage("verify");

      setMessage(
        "A pending authenticator enrollment was found. If you already scanned its QR code, enter the code from that authenticator app."
      );
      return;
    }

    const {
      data: enrollment,
      error: enrollmentError,
    } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "MISHTIKA First Owner",
    });

    if (enrollmentError) throw enrollmentError;

    if (!enrollment?.id || !enrollment?.totp?.qr_code) {
      throw new Error(
        "Supabase did not return a complete authenticator enrollment."
      );
    }

    setFactorId(enrollment.id);
    setQrCode(enrollment.totp.qr_code);
    setSecret(enrollment.totp.secret || "");
    setFactorNeedsEnrollment(true);
    setStage("enroll");
  }

  async function handleLogin(event) {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();

      if (!cleanEmail || !password) {
        throw new Error("Enter your email and password.");
      }

      const {
        error: loginError,
      } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (loginError) throw loginError;

      setPassword("");

      const user = await checkSignedInUser();

      if (!user.email_confirmed_at) {
        throw new Error(
          "Confirm your email before continuing."
        );
      }

      await inspectFactors();
    } catch (err) {
      setError(err?.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  async function checkSignedInUser() {
    const {
      data,
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) throw userError;
    if (!data?.user?.id) {
      throw new Error("Signed-in user could not be verified.");
    }

    return data.user;
  }

  async function handleFactorVerification(event) {
    event.preventDefault();
    clearMessages();
    setLoading(true);

    try {
      if (!factorId) {
        throw new Error("Authenticator factor is missing.");
      }

      if (!/^\d{6}$/.test(otp)) {
        throw new Error("Enter the six-digit authenticator code.");
      }

      const {
        data: challenge,
        error: challengeError,
      } = await supabase.auth.mfa.challenge({
        factorId,
      });

      if (challengeError) throw challengeError;

      if (!challenge?.id) {
        throw new Error("Could not create MFA challenge.");
      }

      const {
        error: verifyError,
      } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: otp,
      });

      if (verifyError) throw verifyError;

      const {
        data: factors,
        error: factorsError,
      } = await supabase.auth.mfa.listFactors();

      if (factorsError) throw factorsError;

      const confirmed = (factors?.totp || []).some(
        (factor) =>
          factor.id === factorId &&
          factor.status === "verified"
      );

      if (!confirmed) {
        throw new Error(
          "Supabase has not confirmed this authenticator as verified."
        );
      }

      setOtp("");
      setQrCode("");
      setSecret("");
      setFactorNeedsEnrollment(false);

      await checkOwnerSession();

      setStage("claim");
      setMessage(
        "Email and authenticator verification passed. First Owner claim is now available."
      );
    } catch (err) {
      setError(
        err?.message || "Authenticator verification failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function claimFirstOwner() {
    clearMessages();
    setLoading(true);

    try {
      await checkOwnerSession();

      const bootstrapCode = createBootstrapCode();

      const {
        data: issuedData,
        error: issueError,
      } = await supabase.rpc(
        "issue_mishtika_first_owner_bootstrap",
        {
          p_bootstrap_code: bootstrapCode,
        }
      );

      if (issueError) {
        throw new Error(
          `Bootstrap authorization failed: ${issueError.message}`
        );
      }

      const issued = unwrapRpcResult(issuedData);

      if (!issued?.success) {
        throw new Error(
          issued?.message ||
            "First Owner bootstrap authorization was not issued."
        );
      }

      const {
        data: claimData,
        error: claimError,
      } = await supabase.rpc(
        "claim_mishtika_first_owner",
        {
          p_bootstrap_code: bootstrapCode,
        }
      );

      if (claimError) {
        throw new Error(
          `First Owner claim failed: ${claimError.message}`
        );
      }

      const result = unwrapRpcResult(claimData);

      if (
        result?.success !== true ||
        result?.role !== "owner"
      ) {
        throw new Error(
          result?.message ||
            "Supabase did not confirm the First Owner role."
        );
      }

      setStage("done");
      setMessage(
        "Supabase confirmed the First Owner claim. Signing out..."
      );

      const {
        error: signOutError,
      } = await supabase.auth.signOut();

      if (signOutError) {
        setMessage(
          "First Owner claim was confirmed. Please sign out manually."
        );
      } else {
        setMessage(
          "First Owner claim was confirmed. You have been signed out."
        );
      }
    } catch (err) {
      setError(
        err?.message || "First Owner claim could not be completed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    clearMessages();
    setLoading(true);

    try {
      const {
        error: signOutError,
      } = await supabase.auth.signOut();

      if (signOutError) throw signOutError;

      setStage("login");
      setPassword("");
      setOtp("");
      setFactorId("");
      setQrCode("");
      setSecret("");
      setFactorNeedsEnrollment(false);
      setMessage("Signed out.");
    } catch (err) {
      setError(err?.message || "Sign out failed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function resumeExistingSession() {
      try {
        const {
          data,
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;
        if (!active || !data?.session) return;

        await checkSignedInUser();

        if (!active) return;

        await inspectFactors();
      } catch (err) {
        if (active) {
          setError(
            err?.message ||
              "Could not inspect the existing session."
          );
        }
      }
    }

    resumeExistingSession();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main style={styles.page}>
      <section style={styles.panel}>
        <h1 style={styles.heading}>MISHTIKA</h1>
        <h2 style={{ textAlign: "center" }}>
          First Owner Setup
        </h2>
        <p style={styles.subtitle}>
          Secure staging owner registration
        </p>

        {message && (
          <p role="status" style={styles.message}>
            {message}
          </p>
        )}

        {error && (
          <p role="alert" style={styles.error}>
            {error}
          </p>
        )}

        {stage === "login" && (
          <form onSubmit={handleLogin}>
            <label style={styles.label} htmlFor="first-owner-email">
              Email address
            </label>
            <input
              id="first-owner-email"
              style={styles.input}
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <label style={styles.label} htmlFor="first-owner-password">
              Password
            </label>
            <input
              id="first-owner-password"
              style={styles.input}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            <button
              style={styles.button}
              type="submit"
              disabled={loading}
            >
              {loading ? "Please wait..." : "Sign In"}
            </button>
          </form>
        )}

        {stage === "enroll" && (
          <form onSubmit={handleFactorVerification}>
            <h3 style={{ color: "#D4AF37" }}>
              Set Up Authenticator MFA
            </h3>

            <p style={styles.note}>
              Scan this QR code using your authenticator app.
              Keep the setup key private. Never send it to anyone.
            </p>

            {qrCode && (
              <img
                src={qrCode}
                alt="Authenticator enrollment QR code"
                style={styles.qr}
              />
            )}

            {secret && (
              <p style={styles.note}>
                Manual setup key: <strong>{secret}</strong>
              </p>
            )}

            <label style={styles.label} htmlFor="first-owner-enroll-otp">
              Six-digit authenticator code
            </label>
            <input
              id="first-owner-enroll-otp"
              style={styles.input}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(event) =>
                setOtp(
                  event.target.value.replace(/\D/g, "").slice(0, 6)
                )
              }
              required
            />

            <button
              style={styles.button}
              type="submit"
              disabled={loading || otp.length !== 6}
            >
              {loading ? "Verifying..." : "Verify Authenticator"}
            </button>
          </form>
        )}

        {stage === "verify" && (
          <form onSubmit={handleFactorVerification}>
            <h3 style={{ color: "#D4AF37" }}>
              Verify Authenticator
            </h3>

            {factorNeedsEnrollment && (
              <p style={styles.note}>
                A pending authenticator factor was found. Enter
                the code from the authenticator app that was
                previously linked to this enrollment.
              </p>
            )}

            <label style={styles.label} htmlFor="first-owner-otp">
              Six-digit authenticator code
            </label>
            <input
              id="first-owner-otp"
              style={styles.input}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(event) =>
                setOtp(
                  event.target.value.replace(/\D/g, "").slice(0, 6)
                )
              }
              required
            />

            <button
              style={styles.button}
              type="submit"
              disabled={loading || otp.length !== 6}
            >
              {loading ? "Verifying..." : "Verify MFA"}
            </button>
          </form>
        )}

        {stage === "claim" && (
          <section>
            <h3 style={{ color: "#D4AF37" }}>
              Verification Passed
            </h3>
            <p style={styles.note}>
              Email confirmation and AAL2 authenticator
              verification have been checked. The claim will
              call the two staging RPC functions in sequence.
            </p>

            <button
              style={styles.button}
              type="button"
              onClick={claimFirstOwner}
              disabled={loading}
            >
              {loading ? "Processing..." : "Create First Owner"}
            </button>
          </section>
        )}

        {stage === "done" && (
          <p style={styles.message}>
            First Owner claim response received from Supabase.
          </p>
        )}

        <button
          style={{ ...styles.button, ...styles.secondary }}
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
