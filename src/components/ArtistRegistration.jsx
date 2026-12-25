
import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";

export default function ArtistRegistration() {
  const [form, setForm] = useState({
    public_name: "",
    legal_name: "",
    contact_phone: "",
    bio: "",
    time_zone: "Asia/Kolkata",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profileExists, setProfileExists] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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
          throw new Error("Please sign in before registering as an artist.");
        }

        const { data, error: functionError } =
          await supabase.functions.invoke("artist-registration", {
            body: { action: "get" },
          });

        if (functionError) throw functionError;
        if (!data?.ok) {
          throw new Error(data?.error || "Unable to load artist profile.");
        }

        if (!mounted) return;

        if (data.profile) {
          setProfileExists(true);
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
        throw new Error("Your session has expired. Please sign in again.");
      }

      const { data, error: functionError } =
        await supabase.functions.invoke("artist-registration", {
          body: {
            action: profileExists ? "update" : "submit",
            ...form,
          },
        });

      if (functionError) throw functionError;

      if (!data?.ok) {
        throw new Error(data?.error || "Artist registration failed.");
      }

      setProfileExists(true);
      setMessage(
        data.message ||
          (profileExists
            ? "Artist profile updated successfully."
            : "Artist registration submitted successfully.")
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
        <p>Loading artist registration...</p>
      </main>
    );
  }

  return (
    <main className="artist-registration">
      <section className="artist-registration-card">
        <header className="artist-registration-header">
          <p className="artist-registration-brand">MISHTIKA</p>
          <h1>Artist Registration</h1>
          <p>
            Register your professional piercing artist profile.
          </p>
        </header>

        {message && (
          <div className="artist-registration-success" role="status">
            {message}
          </div>
        )}

        {error && (
          <div className="artist-registration-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <label htmlFor="public_name">Professional / Display Name</label>
          <input
            id="public_name"
            name="public_name"
            type="text"
            value={form.public_name}
            onChange={handleChange}
            placeholder="Enter your professional name"
            required
            maxLength={100}
          />

          <label htmlFor="legal_name">Legal Name</label>
          <input
            id="legal_name"
            name="legal_name"
            type="text"
            value={form.legal_name}
            onChange={handleChange}
            placeholder="Enter your legal name"
            required
            maxLength={120}
          />

          <label htmlFor="contact_phone">Contact Phone</label>
          <input
            id="contact_phone"
            name="contact_phone"
            type="tel"
            value={form.contact_phone}
            onChange={handleChange}
            placeholder="Enter your phone number"
            required
            maxLength={20}
          />

          <label htmlFor="bio">Professional Experience / Bio</label>
          <textarea
            id="bio"
            name="bio"
            value={form.bio}
            onChange={handleChange}
            placeholder="Describe your piercing experience and services"
            rows={5}
            maxLength={1000}
          />

          <label htmlFor="time_zone">Time Zone</label>
          <select
            id="time_zone"
            name="time_zone"
            value={form.time_zone}
            onChange={handleChange}
            required
          >
            <option value="Asia/Kolkata">India (Asia/Kolkata)</option>
          </select>

          <button type="submit" disabled={saving}>
            {saving
              ? "Please wait..."
              : profileExists
                ? "Update Artist Profile"
                : "Submit Artist Registration"}
          </button>
        </form>

        <footer className="artist-registration-footer">
          MISHTIKA ARTIFICIAL JEWELLERY AND PIERCING
        </footer>
      </section>

      <style>{`
        .artist-registration {
          min-height: 100vh;
          padding: 28px 16px;
          display: flex;
          justify-content: center;
          align-items: flex-start;
          background: #0b0b0b;
          color: #f5f5f5;
          font-family: Arial, sans-serif;
        }

        .artist-registration-card {
          width: 100%;
          max-width: 520px;
          padding: 28px 22px;
          background: #151515;
          border: 1px solid #8f7025;
          border-radius: 14px;
          box-sizing: border-box;
        }

        .artist-registration-header {
          text-align: center;
          margin-bottom: 28px;
        }

        .artist-registration-brand {
          color: #d4af37;
          font-size: 24px;
          font-weight: 800;
          letter-spacing: 5px;
          margin: 0 0 12px;
        }

        .artist-registration-header h1 {
          color: #d4af37;
          font-size: 25px;
          margin: 0 0 10px;
        }

        .artist-registration-header p:last-child {
          color: #bdbdbd;
          font-size: 14px;
          line-height: 1.5;
        }

        .artist-registration form {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .artist-registration label {
          color: #e5c76a;
          font-size: 14px;
          font-weight: 600;
          margin-top: 8px;
        }

        .artist-registration input,
        .artist-registration textarea,
        .artist-registration select {
          width: 100%;
          box-sizing: border-box;
          padding: 13px;
          border: 1px solid #444;
          border-radius: 8px;
          background: #0b0b0b;
          color: #fff;
          font-size: 15px;
          outline: none;
        }

        .artist-registration input:focus,
        .artist-registration textarea:focus,
        .artist-registration select:focus {
          border-color: #d4af37;
        }

        .artist-registration textarea {
          resize: vertical;
        }

        .artist-registration button {
          margin-top: 20px;
          padding: 15px;
          border: none;
          border-radius: 8px;
          background: #d4af37;
          color: #0b0b0b;
          font-size: 15px;
          font-weight: 800;
          cursor: pointer;
        }

        .artist-registration button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .artist-registration-success,
        .artist-registration-error {
          padding: 12px;
          margin-bottom: 18px;
          border-radius: 8px;
          font-size: 14px;
          line-height: 1.5;
        }

        .artist-registration-success {
          background: #17351f;
          color: #a8e6b5;
        }

        .artist-registration-error {
          background: #3b1717;
          color: #ffb4b4;
        }

        .artist-registration-footer {
          margin-top: 26px;
          text-align: center;
          color: #888;
          font-size: 10px;
          letter-spacing: 1px;
          line-height: 1.5;
        }

        @media (max-width: 420px) {
          .artist-registration {
            padding: 16px 10px;
          }

          .artist-registration-card {
            padding: 23px 16px;
          }
        }
      `}</style>
    </main>
  );
}
