
import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";

const INITIAL_FORM = {
  public_name: "",
  legal_name: "",
  contact_phone: "",
  bio: "",
  time_zone: "Asia/Kolkata",
};

const STATUS = {
  pending: {
    label: "Pending Owner Review",
    color: "#e5c76a",
    message: "Your profile is waiting for MISHTIKA Owner Admin approval. Services and bookings are not active yet.",
  },
  approved: {
    label: "Approved",
    color: "#8ed6a0",
    message: "Your Artist profile has been approved. Service activation and availability setup are the next steps.",
  },
  rejected: {
    label: "Changes Required",
    color: "#ffb47d",
    message: "Your profile needs changes before it can be reviewed again. Update the details and submit again.",
  },
  suspended: {
    label: "Suspended",
    color: "#ff8585",
    message: "This profile is suspended. Contact MISHTIKA support for assistance.",
  },
};

export default function ArtistRegistration() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const status = profile?.approval_status || "";
  const statusInfo = STATUS[status] || null;
  const locked = status === "approved" || status === "suspended";

  useEffect(() => {
    let mounted = true;

    async function loadProfile() {
      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session) {
          throw new Error("Please sign in before registering as an Artist.");
        }

        const { data, error: functionError } =
          await supabase.functions.invoke("artist-registration", {
            body: { action: "get" },
          });

        if (functionError) throw functionError;

        if (!data?.ok) {
          throw new Error(data?.error || "Unable to load Artist profile.");
        }

        if (!mounted) return;

        setProfile(data.profile || null);

        if (data.profile) {
          setForm({
            public_name: data.profile.public_name || "",
            legal_name: data.profile.legal_name || "",
            contact_phone: data.profile.contact_phone || "",
            bio: data.profile.bio || "",
            time_zone: data.profile.time_zone || "Asia/Kolkata",
          });
        }
      } catch (err) {
        if (mounted) {
          setError(err.message || "Unable to load registration.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      mounted = false;
    };
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (locked) return;

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session) {
        throw new Error("Your session expired. Please sign in again.");
      }

      const publicName = form.public_name.trim();
      const legalName = form.legal_name.trim();
      const phone = form.contact_phone.trim();
      const digits = phone.replace(/\D/g, "");

      if (publicName.length < 2) {
        throw new Error("Enter a valid professional display name.");
      }

      if (legalName.length < 2) {
        throw new Error("Enter your legal name.");
      }

      if (digits.length < 10 || digits.length > 15) {
        throw new Error("Enter a valid contact phone number.");
      }

      const { data, error: functionError } =
        await supabase.functions.invoke("artist-registration", {
          body: {
            action: profile ? "update" : "submit",
            ...form,
            public_name: publicName,
            legal_name: legalName,
            contact_phone: phone,
            bio: form.bio.trim(),
            time_zone: "Asia/Kolkata",
          },
        });

      if (functionError) {
        let detail = functionError.message || "Registration failed.";

        if (functionError.context?.json) {
          try {
            const response = await functionError.context.json();
            if (response?.error) detail = response.error;
          } catch {
            // Keep the original error.
          }
        }

        throw new Error(detail);
      }

      if (!data?.ok) {
        throw new Error(data?.error || "Artist registration failed.");
      }

      if (data.profile) {
        setProfile(data.profile);
      } else {
        setProfile((current) => ({
          ...current,
          approval_status: "pending",
          rejection_reason: null,
        }));
      }

      setMessage(
        data.message ||
        "Your Artist profile has been submitted for Owner Admin review."
      );
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="artist-registration">
        <section className="artist-registration-card">
          <p className="artist-registration-brand">MISHTIKA</p>
          <p className="artist-registration-muted">
            Loading your Artist profile...
          </p>
        </section>
        <style>{styles}</style>
      </main>
    );
  }

  return (
    <main className="artist-registration">
      <section className="artist-registration-card">
        <header className="artist-registration-header">
          <p className="artist-registration-brand">MISHTIKA</p>
          <p className="artist-registration-kicker">
            ARTIST PARTNER PROGRAM
          </p>
          <h1>Artist Registration</h1>
          <p>
            Create your professional profile for MISHTIKA.
            Your information will be reviewed before activation.
          </p>
        </header>

        {profile && (
          <section className="artist-status-panel" aria-live="polite">
            <div className="artist-status-top">
              <span className="artist-status-label">PROFILE STATUS</span>
              <span
                className="artist-status-value"
                style={{ color: statusInfo?.color || "#e5c76a" }}
              >
                {statusInfo?.label || status || "Under Review"}
              </span>
            </div>

            <p>{statusInfo?.message || "Your profile status is being checked."}</p>

            {profile.rejection_reason && status === "rejected" && (
              <div className="artist-reason">
                <strong>Owner Admin feedback</strong>
                <p>{profile.rejection_reason}</p>
              </div>
            )}
          </section>
        )}

        {message && (
          <div className="artist-success" role="status">
            {message}
          </div>
        )}

        {error && (
          <div className="artist-error" role="alert">
            {error}
          </div>
        )}

        {locked ? (
          <div className="artist-locked">
            <strong>
              {status === "approved"
                ? "Profile approved"
                : "Profile editing unavailable"}
            </strong>
            <p>
              {status === "approved"
                ? "Your approved profile cannot be changed through this registration form."
                : "Please contact MISHTIKA support for assistance."}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="artist-section-heading">
              <span>01</span>
              <div>
                <h2>Professional Details</h2>
                <p>Tell us about your professional identity.</p>
              </div>
            </div>

            <label htmlFor="public_name">
              Professional / Display Name *
            </label>
            <input
              id="public_name"
              name="public_name"
              value={form.public_name}
              onChange={handleChange}
              placeholder="Your professional name"
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
            />

            <label htmlFor="legal_name">Legal Name *</label>
            <input
              id="legal_name"
              name="legal_name"
              value={form.legal_name}
              onChange={handleChange}
              placeholder="Name as per your identity document"
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
            />

            <label htmlFor="contact_phone">Contact Phone *</label>
            <input
              id="contact_phone"
              name="contact_phone"
              type="tel"
              value={form.contact_phone}
              onChange={handleChange}
              placeholder="Enter contact number"
              required
              maxLength={20}
              autoComplete="tel"
            />

            <label htmlFor="bio">Professional Experience</label>
            <textarea
              id="bio"
              name="bio"
              value={form.bio}
              onChange={handleChange}
              placeholder="Describe your experience, training and professional services."
              rows={5}
              maxLength={1000}
            />

            <div className="artist-info-note">
              <strong>Next steps after approval</strong>
              <p>
                Service pricing, Studio or Home Service mode,
                service areas and availability will be configured
                separately. Submission does not activate bookings.
              </p>
            </div>

            <button type="submit" disabled={saving}>
              {saving
                ? "Submitting securely..."
                : profile
                  ? "Update & Resubmit Profile"
                  : "Submit Artist Profile"}
            </button>

            <p className="artist-required-note">
              * Required fields. Your profile remains inactive
              until Owner Admin approval.
            </p>
          </form>
        )}

        <footer className="artist-registration-footer">
          MISHTIKA ARTIFICIAL JEWELLERY AND PIERCING
        </footer>
      </section>

      <style>{styles}</style>
    </main>
  );
}

const styles = `
.artist-registration {
  min-height: 100vh;
  padding: 28px 16px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  background: #0b0b0b;
  color: #f5f5f5;
  font-family: Arial, sans-serif;
  box-sizing: border-box;
}
.artist-registration-card {
  width: 100%;
  max-width: 540px;
  padding: 30px 24px;
  background: linear-gradient(155deg, #191919, #101010 72%);
  border: 1px solid #8f7025;
  border-radius: 16px;
  box-shadow: 0 18px 55px rgba(0,0,0,.45);
  box-sizing: border-box;
}
.artist-registration-header {
  text-align: center;
  margin-bottom: 26px;
}
.artist-registration-brand {
  color: #d4af37;
  font-size: 27px;
  font-weight: 900;
  letter-spacing: 6px;
  margin: 0 0 12px;
}
.artist-registration-kicker {
  color: #b89a4a;
  font-size: 10px;
  letter-spacing: 3px;
  font-weight: 700;
}
.artist-registration-header h1 {
  color: #f0d783;
  font-size: 26px;
  margin: 10px 0;
}
.artist-registration-header p:last-child {
  color: #bdbdbd;
  font-size: 13px;
  line-height: 1.7;
}
.artist-status-panel, .artist-info-note, .artist-locked {
  padding: 16px;
  margin: 0 0 20px;
  border: 1px solid #514321;
  border-radius: 10px;
  background: #11100d;
}
.artist-status-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 10px;
}
.artist-status-label {
  color: #999;
  font-size: 10px;
  letter-spacing: 2px;
  font-weight: 700;
}
.artist-status-value {
  font-size: 12px;
  font-weight: 800;
}
.artist-status-panel > p, .artist-info-note p, .artist-locked p {
  color: #c5c0b2;
  font-size: 13px;
  line-height: 1.6;
  margin: 10px 0 0;
}
.artist-reason {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #403820;
  color: #e5c76a;
  font-size: 13px;
}
.artist-reason p {
  color: #ddd;
  line-height: 1.6;
}
.artist-section-heading {
  display: flex;
  gap: 13px;
  align-items: center;
  padding: 15px 0;
  margin-bottom: 10px;
  border-bottom: 1px solid #393124;
}
.artist-section-heading > span {
  color: #d4af37;
  font-size: 22px;
  font-weight: 800;
}
.artist-section-heading h2 {
  color: #f0d783;
  font-size: 16px;
  margin: 0 0 4px;
}
.artist-section-heading p {
  color: #999;
  font-size: 11px;
  margin: 0;
}
.artist-registration form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.artist-registration label {
  color: #e5c76a;
  font-size: 13px;
  font-weight: 700;
  margin-top: 9px;
}
.artist-registration input, .artist-registration textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 14px;
  border: 1px solid #45413a;
  border-radius: 8px;
  background: #090909;
  color: #fff;
  font-size: 15px;
  outline: none;
}
.artist-registration input:focus, .artist-registration textarea:focus {
  border-color: #d4af37;
  box-shadow: 0 0 0 2px rgba(212,175,55,.12);
}
.artist-registration textarea {
  resize: vertical;
}
.artist-info-note {
  margin-top: 18px;
}
.artist-info-note strong, .artist-locked strong {
  color: #e5c76a;
  font-size: 13px;
}
.artist-registration button {
  margin-top: 12px;
  padding: 15px;
  border: 1px solid #f0d783;
  border-radius: 8px;
  background: linear-gradient(110deg, #b58b27, #f0d783, #b58b27);
  color: #100e08;
  font-size: 14px;
  font-weight: 900;
  cursor: pointer;
}
.artist-registration button:disabled {
  opacity: .55;
  cursor: wait;
}
.artist-success, .artist-error {
  padding: 13px;
  margin-bottom: 18px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.6;
}
.artist-success {
  background: #14291b;
  border: 1px solid #376d45;
  color: #b9e7c3;
}
.artist-error {
  background: #321919;
  border: 1px solid #713b3b;
  color: #ffbaba;
}
.artist-required-note {
  color: #999;
  font-size: 11px;
  line-height: 1.5;
  text-align: center;
}
.artist-registration-footer {
  margin-top: 28px;
  padding-top: 18px;
  border-top: 1px solid #393124;
  text-align: center;
  color: #8d805e;
  font-size: 9px;
  letter-spacing: 1.5px;
  line-height: 1.6;
}
@media (max-width: 420px) {
  .artist-registration { padding: 14px 10px; }
  .artist-registration-card { padding: 23px 16px; }
  .artist-registration-header h1 { font-size: 23px; }
}
`;
