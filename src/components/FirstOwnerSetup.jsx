
import React, { useState } from "react";
import { supabase } from "../lib/supabase";

export default function FirstOwnerSetup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [factorId, setFactorId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [stage, setStage] = useState("login");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const run = async (task) => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      await task();
    } catch (error) {
      setMessage(error?.message || "An unexpected error occurred.");
    } finally {
      setBusy(false);
    }
  };

  const checkOwnerSession = async () => {
    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError) throw userError;

    const user = userData?.user;
    if (!user) throw new Error("Please sign in again.");

    if (!user.email_confirmed_at) {
      throw new Error("Email address is not confirmed.");
    }

    const { data: assurance, error: assuranceError } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (assuranceError) throw assuranceError;

    if (assurance?.currentLevel !== "aal2") {
      throw new Error("TOTP verification is required.");
    }

    const methods = assurance?.currentAuthenticationMethods || [];
    const hasTotp = methods.some((item) => item.method === "totp");

    if (!hasTotp) {
      throw new Error("A verified TOTP authentication is required.");
    }

    const { data: factors, error: factorsError } =
      await supabase.auth.mfa.listFactors();

    if (factorsError) throw factorsError;

    const verifiedTotp = (factors?.totp || []).find(
      (factor) => factor.status === "verified"
    );

    if (!verifiedTotp) {
      throw new Error("No verified authenticator factor was found.");
    }

    return user;
  };

  const beginLogin = async () => {
    if (!email.trim() || !password) {
      throw new Error("Enter your email and password.");
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) throw error;

    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError) throw userError;

    if (!userData?.user?.email_confirmed_at) {
      throw new Error("Please confirm your email first.");
    }

    const { data, error: factorsError } =
      await supabase.auth.mfa.listFactors();

    if (factorsError) throw factorsError;

    const verified = (data?.totp || []).find(
      (factor) => factor.status === "verified"
    );

    if (verified) {
      setFactorId(verified.id);
      setStage("verify");
      return;
    }

    const { data: enrollment, error: enrollError } =
      await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "MISHTIKA Owner Authenticator",
      });

    if (enrollError) throw enrollError;

    const totp = enrollment?.totp;

    if (!enrollment?.id || !totp?.qr_code || !totp?.secret) {
      throw new Error(
        "Authenticator enrollment response is incomplete. Do not continue."
      );
    }

    setFactorId(enrollment.id);
    setQrCode(totp.qr_code);
    setSecret(totp.secret);
    setStage("enroll");
  };

  const verifyTotp = async () => {
    if (!factorId || !/^\d{6}$/.test(otp.trim())) {
      throw new Error("Enter the six-digit authenticator code.");
    }

    const { data: challenge, error: challengeError } =
      await supabase.auth.mfa.challenge({
        factorId,
      });

    if (challengeError) throw challengeError;

    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: otp.trim(),
    });

    if (verifyError) throw verifyError;

    await checkOwnerSession();
    setOtp("");
    setStage("claim");
    setMessage("Authenticator verified. You can now claim First Owner.");
  };

  const claimFirstOwner = async () => {
    await checkOwnerSession();

    const { data: issued, error: issueError } = await supabase.rpc(
      "issue_mishtika_first_owner_bootstrap",
      { p_bootstrap_code: createBootstrapCode() }
    );

    if (issueError) throw issueError;

    if (!issued?.success || !issued?.bootstrap_code) {
      throw new Error(
        issued?.message || "First Owner authorization could not be issued."
      );
    }

    const { data: result, error: claimError } = await supabase.rpc(
      "claim_mishtika_first_owner",
      { p_bootstrap_code: issued.bootstrap_code }
    );

    if (claimError) throw claimError;

    if (!result?.success || result?.role !== "owner") {
      throw new Error(
        result?.message || "First Owner claim was not confirmed."
      );
    }

    setStage("done");

    const { error: signOutError } = await supabase.auth.signOut();

    if (signOutError) {
      setMessage(
        "First Owner claim succeeded. Please sign out manually before continuing."
      );
      return;
    }

    setMessage(
      "First Owner claim succeeded. You have been signed out. Please use Owner Admin Login."
    );
  };

  const createBootstrapCode = () => {
    const bytes = new Uint8Array(32);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;

    setPassword("");
    setOtp("");
    setFactorId("");
    setQrCode("");
    setSecret("");
    setStage("login");
    setMessage("Signed out.");
  };

  return (
    <main style={styles.page}>
      <section style={styles.panel}>
        <h1 style={styles.heading}>MISHTIKA</h1>
        <p style={styles.subtitle}>FIRST OWNER SETUP</p>

        {stage === "login" && (
          <>
            <h2 style={styles.title}>Owner Authentication</h2>
            <label style={styles.label}>Email</label>
            <input
              style={styles.input}
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Owner email"
            />

            <label style={styles.label}>Password</label>
            <input
              style={styles.input}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
            />

            <button
              style={styles.button}
              disabled={busy}
              onClick={() => run(beginLogin)}
            >
              {busy ? "PLEASE WAIT..." : "CONTINUE"}
            </button>
          </>
        )}

        {stage === "enroll" && (
          <>
            <h2 style={styles.title}>Set Up Authenticator</h2>
            <p style={styles.note}>
              Scan this QR code using your authenticator app.
            </p>

            <img
              src={qrCode}
              alt="Authenticator enrollment QR code"
              style={styles.qr}
            />

            <p style={styles.note}>Manual setup key</p>
            <code style={styles.secret}>{secret}</code>

            <label style={styles.label}>Six-digit code</label>
            <input
              style={styles.input}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="000000"
            />

            <button
              style={styles.button}
              disabled={busy}
              onClick={() => run(verifyTotp)}
            >
              {busy ? "VERIFYING..." : "VERIFY AUTHENTICATOR"}
            </button>
          </>
        )}

        {stage === "verify" && (
          <>
            <h2 style={styles.title}>Authenticator Verification</h2>
            <label style={styles.label}>Six-digit code</label>
            <input
              style={styles.input}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="000000"
            />

            <button
              style={styles.button}
              disabled={busy}
              onClick={() => run(verifyTotp)}
            >
              {busy ? "VERIFYING..." : "VERIFY"}
            </button>
          </>
        )}

        {stage === "claim" && (
          <>
            <h2 style={styles.title}>Claim First Owner</h2>
            <p style={styles.note}>
              Your email and authenticator have been verified. Continue only
              if this is the authorized first-owner account.
            </p>

            <button
              style={styles.button}
              disabled={busy}
              onClick={() => run(claimFirstOwner)}
            >
              {busy ? "PROCESSING..." : "CLAIM FIRST OWNER"}
            </button>
          </>
        )}

        {stage === "done" && (
          <>
            <h2 style={styles.title}>Setup Result</h2>
            <p style={styles.note}>
              Check the message below. First Owner setup does not automatically
              open the Admin Dashboard.
            </p>
            <button
              style={styles.button}
              disabled={busy}
              onClick={() => run(signOut)}
            >
              SIGN OUT
            </button>
          </>
        )}

        {message && <p style={styles.message}>{message}</p>}

        <p style={styles.footer}>
          Secure staging setup · MISHTIKA
        </p>
      </section>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#080808",
    color: "#f5f5f5",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    fontFamily: "Arial, sans-serif",
  },
  panel: {
    width: "100%",
    maxWidth: "420px",
    background: "#151515",
    border: "1px solid #80651c",
    borderRadius: "14px",
    padding: "26px",
    boxSizing: "border-box",
  },
  heading: {
    color: "#D4AF37",
    textAlign: "center",
    letterSpacing: "4px",
    margin: "0",
  },
  subtitle: {
    color: "#c9a43a",
    textAlign: "center",
    fontSize: "12px",
    letterSpacing: "2px",
    marginBottom: "28px",
  },
  title: {
    color: "#D4AF37",
    fontSize: "20px",
    marginBottom: "20px",
  },
  label: {
    display: "block",
    margin: "14px 0 7px",
    fontSize: "13px",
    color: "#ddd",
  },
  input: {
    width: "100%",
    padding: "13px",
    boxSizing: "border-box",
    background: "#080808",
    border: "1px solid #555",
    borderRadius: "7px",
    color: "#fff",
    fontSize: "16px",
  },
  button: {
    width: "100%",
    marginTop: "20px",
    padding: "14px",
    background: "#D4AF37",
    color: "#111",
    border: "none",
    borderRadius: "7px",
    fontWeight: "bold",
    cursor: "pointer",
  },
  note: {
    color: "#ccc",
    fontSize: "14px",
    lineHeight: 1.6,
  },
  qr: {
    display: "block",
    width: "210px",
    maxWidth: "100%",
    margin: "18px auto",
    background: "#fff",
    padding: "8px",
    borderRadius: "6px",
  },
  secret: {
    display: "block",
    padding: "12px",
    background: "#080808",
    color: "#D4AF37",
    overflowWrap: "anywhere",
    userSelect: "all",
  },
  message: {
    marginTop: "18px",
    padding: "12px",
    background: "#242014",
    borderRadius: "7px",
    color: "#f0d98b",
    fontSize: "13px",
    lineHeight: 1.5,
  },
  footer: {
    marginTop: "25px",
    textAlign: "center",
    color: "#777",
    fontSize: "11px",
  },
};
