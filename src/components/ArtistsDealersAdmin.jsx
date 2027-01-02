import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase.js";

const GOLD = "#D4AF37";

const styles = {
  page: {
    color: "#f5f5f5",
    width: "100%",
    padding: "16px",
    boxSizing: "border-box",
  },
  heading: {
    color: GOLD,
    fontSize: "21px",
    fontWeight: 700,
    marginBottom: "6px",
  },
  subtitle: {
    color: "#aaa",
    fontSize: "13px",
    marginBottom: "20px",
    lineHeight: 1.6,
  },
  toolbar: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    alignItems: "center",
    marginBottom: "20px",
  },
  button: {
    background: GOLD,
    color: "#111",
    border: `1px solid ${GOLD}`,
    borderRadius: "7px",
    padding: "10px 15px",
    fontWeight: 700,
    cursor: "pointer",
  },
  rejectButton: {
    background: "#301818",
    color: "#ffaaaa",
    border: "1px solid #854444",
    borderRadius: "7px",
    padding: "10px 15px",
    fontWeight: 700,
    cursor: "pointer",
  },
  select: {
    background: "#171717",
    color: "#f5f5f5",
    border: "1px solid #806b2d",
    borderRadius: "7px",
    padding: "10px",
    minWidth: "150px",
  },
  section: {
    background: "#111",
    border: "1px solid #5c4b20",
    borderRadius: "10px",
    padding: "15px",
    marginBottom: "16px",
    overflow: "hidden",
  },
  sectionTitle: {
    color: GOLD,
    fontSize: "16px",
    fontWeight: 700,
    marginBottom: "12px",
  },
  card: {
    background: "#1a1a1a",
    border: "1px solid #333",
    borderRadius: "8px",
    padding: "12px",
    marginBottom: "10px",
    overflowWrap: "anywhere",
  },
  label: {
    color: "#999",
    fontSize: "12px",
  },
  value: {
    color: "#eee",
    fontSize: "14px",
    marginBottom: "8px",
    whiteSpace: "pre-wrap",
  },
  empty: {
    color: "#aaa",
    fontSize: "13px",
    padding: "12px 0",
  },
  error: {
    color: "#ff8585",
    background: "#351818",
    border: "1px solid #713333",
    borderRadius: "7px",
    padding: "12px",
    marginBottom: "15px",
    overflowWrap: "anywhere",
  },
  success: {
    color: "#a8e6b0",
    background: "#142419",
    border: "1px solid #356342",
    borderRadius: "7px",
    padding: "12px",
    marginBottom: "15px",
  },
  status: {
    color: GOLD,
    fontSize: "12px",
    fontWeight: 700,
    textTransform: "uppercase",
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "14px",
  },
};

function getArray(data, keys) {
  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  return [];
}

function showValue(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return String(value);
}

function DataField({ label, value }) {
  return (
    <div>
      <div style={styles.label}>{label}</div>
      <div style={styles.value}>{showValue(value)}</div>
    </div>
  );
}

function RecordCard({ children, status }) {
  return (
    <div style={styles.card}>
      {status && <div style={styles.status}>{status}</div>}
      {children}
    </div>
  );
}

export default function ArtistsDealersAdmin() {
  const [artists, setArtists] = useState([]);
  const [applications, setApplications] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [artistStatus, setArtistStatus] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [processingId, setProcessingId] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const artistPayload = {
        action: "list",
        status: artistStatus === "all" ? undefined : artistStatus,
        limit: 50,
        offset: 0,
      };

      const [artistResult, applicationResult, dealerResult] =
        await Promise.all([
          supabase.functions.invoke("artist-owner-review", {
            body: artistPayload,
          }),
          supabase.functions.invoke("dealer-application-owner-review", {
            body: { action: "list" },
          }),
          supabase.functions.invoke("dealer-application-owner-review", {
            body: { action: "list_dealers" },
          }),
        ]);

      const errors = [
        artistResult.error,
        applicationResult.error,
        dealerResult.error,
      ].filter(Boolean);

      if (errors.length) {
        throw new Error(
          errors.map((item) => item.message || String(item)).join(" | ")
        );
      }

      if (artistResult.data?.error) {
        throw new Error(artistResult.data.error);
      }

      if (applicationResult.data?.error) {
        throw new Error(applicationResult.data.error);
      }

      if (dealerResult.data?.error) {
        throw new Error(dealerResult.data.error);
      }

      setArtists(
        getArray(artistResult.data, [
          "artists",
          "profiles",
          "data",
          "items",
        ])
      );

      setApplications(
        getArray(applicationResult.data, [
          "applications",
          "dealer_applications",
          "data",
          "items",
        ])
      );

      setDealers(
        getArray(dealerResult.data, [
          "dealers",
          "dealer_profiles",
          "data",
          "items",
        ])
      );
    } catch (err) {
      setError(
        err?.message ||
          "Unable to load Artists and Dealers information."
      );
    } finally {
      setLoading(false);
    }
  }, [artistStatus]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const decideArtist = async (artist, decision) => {
    const artistName = artist.public_name || "this Artist";
    const accepted = decision === "approve";

    if (
      !window.confirm(
        accepted
          ? `Accept ${artistName} as a MISHTIKA Artist?`
          : `Reject ${artistName}'s Artist application?`
      )
    ) {
      return;
    }

    let reason = "";

    if (!accepted) {
      reason = window.prompt("Optional rejection reason:", "") || "";
      reason = reason.trim();
    }

    setProcessingId(artist.id);
    setError("");
    setMessage("");

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke("artist-owner-review", {
          body: {
            action: "profile_decision",
            artist_id: artist.id,
            decision,
            reason,
          },
        });

      if (functionError) {
        throw new Error(
          functionError.message || "Artist decision failed."
        );
      }

      if (!data?.ok) {
        throw new Error(
          data?.error || "Artist decision could not be saved."
        );
      }

      setMessage(
        accepted
          ? `${artistName} has been accepted.`
          : `${artistName} has been rejected.`
      );

      await loadData();
    } catch (err) {
      setError(err?.message || "Artist decision failed.");
    } finally {
      setProcessingId("");
    }
  };

  const markDealerUnderReview = async (application) => {
    const businessName =
      application.business_name || "this Dealer application";

    if (
      !window.confirm(
        `Move ${businessName} to Under Review status?`
      )
    ) {
      return;
    }

    setProcessingId(application.id);
    setError("");
    setMessage("");

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke(
          "dealer-application-owner-review",
          {
            body: {
              action: "mark_under_review",
              application_id: application.id,
            },
          }
        );

      if (functionError) {
        throw new Error(
          functionError.message ||
            "Dealer application review update failed."
        );
      }

      if (!data?.ok) {
        throw new Error(
          data?.error ||
            "Dealer application could not be moved to review."
        );
      }

      setMessage(
        `${businessName} has been moved to Under Review.`
      );

      await loadData();
    } catch (err) {
      setError(
        err?.message ||
          "Dealer application review update failed."
      );
    } finally {
      setProcessingId("");
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.heading}>Artists & Dealers</div>

      <div style={styles.subtitle}>
        Review Artist profiles and Dealer applications.
        Manage pending Artist decisions and move submitted
        Dealer applications into the review process.
      </div>

      <div style={styles.toolbar}>
        <select
          aria-label="Artist status filter"
          style={styles.select}
          value={artistStatus}
          onChange={(event) => setArtistStatus(event.target.value)}
        >
          <option value="all">All Artist Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </select>

        <button
          type="button"
          style={styles.button}
          onClick={loadData}
          disabled={loading || !!processingId}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div role="alert" style={styles.error}>
          {error}
        </div>
      )}

      {message && (
        <div role="status" style={styles.success}>
          {message}
        </div>
      )}

      <section style={styles.section}>
        <div style={styles.sectionTitle}>
          Artist Profiles ({artists.length})
        </div>

        {loading && artists.length === 0 ? (
          <div style={styles.empty}>
            Loading artist profiles...
          </div>
        ) : artists.length === 0 ? (
          <div style={styles.empty}>
            No artist profiles found. No demo or fake records are displayed.
          </div>
        ) : (
          artists.map((artist, index) => (
            <RecordCard
              key={artist.id || index}
              status={artist.approval_status}
            >
              <DataField
                label="Artist Name"
                value={artist.public_name}
              />

              <DataField
                label="Artist ID"
                value={artist.id}
              />

              <DataField
                label="Legal Name"
                value={artist.legal_name}
              />

              <DataField
                label="Phone"
                value={artist.contact_phone}
              />

              <DataField
                label="Bio / Professional Details"
                value={artist.bio}
              />

              <DataField
                label="Services"
                value={artist.service_count}
              />

              <DataField
                label="Studio Locations"
                value={artist.studio_count}
              />

              <DataField
                label="Home Service PIN Codes"
                value={artist.home_pin_count}
              />

              <DataField
                label="Status"
                value={artist.approval_status}
              />

              <DataField
                label="Active"
                value={artist.is_active ? "Yes" : "No"}
              />

              <DataField
                label="Created At"
                value={artist.created_at}
              />

              {artist.rejection_reason && (
                <DataField
                  label="Review Feedback"
                  value={artist.rejection_reason}
                />
              )}

              {artist.approval_status === "pending" && (
                <div style={styles.actions}>
                  <button
                    type="button"
                    style={styles.button}
                    disabled={!!processingId}
                    onClick={() => decideArtist(artist, "approve")}
                  >
                    {processingId === artist.id
                      ? "Processing..."
                      : "Accept Artist"}
                  </button>

                  <button
                    type="button"
                    style={styles.rejectButton}
                    disabled={!!processingId}
                    onClick={() => decideArtist(artist, "reject")}
                  >
                    {processingId === artist.id
                      ? "Processing..."
                      : "Reject Artist"}
                  </button>
                </div>
              )}
            </RecordCard>
          ))
        )}
      </section>

      <section style={styles.section}>
        <div style={styles.sectionTitle}>
          Dealer Applications ({applications.length})
        </div>

        {loading && applications.length === 0 ? (
          <div style={styles.empty}>
            Loading dealer applications...
          </div>
        ) : applications.length === 0 ? (
          <div style={styles.empty}>
            No dealer applications found.
          </div>
        ) : (
          applications.map((application, index) => (
            <RecordCard
              key={application.id || index}
              status={application.application_status}
            >
              <DataField
                label="Business Name"
                value={application.business_name}
              />

              <DataField
                label="Contact Name"
                value={application.contact_name}
              />

              <DataField
                label="Email"
                value={application.email}
              />

              <DataField
                label="Phone"
                value={application.phone}
              />

              <DataField
                label="City"
                value={application.city}
              />

              <DataField
                label="State"
                value={application.state}
              />

              <DataField
                label="Status"
                value={application.application_status}
              />

              <DataField
                label="Applied At"
                value={application.created_at}
              />

              {application.application_status === "submitted" && (
                <div style={styles.actions}>
                  <button
                    type="button"
                    style={styles.button}
                    disabled={!!processingId}
                    onClick={() =>
                      markDealerUnderReview(application)
                    }
                  >
                    {processingId === application.id
                      ? "Processing..."
                      : "Mark Under Review"}
                  </button>
                </div>
              )}
            </RecordCard>
          ))
        )}
      </section>

      <section style={styles.section}>
        <div style={styles.sectionTitle}>
          Approved Dealers ({dealers.length})
        </div>

        {loading && dealers.length === 0 ? (
          <div style={styles.empty}>
            Loading approved dealers...
          </div>
        ) : dealers.length === 0 ? (
          <div style={styles.empty}>
            No dealer profiles found.
          </div>
        ) : (
          dealers.map((dealer, index) => (
            <RecordCard
              key={dealer.id || index}
              status={dealer.status}
            >
              <DataField
                label="Business Name"
                value={dealer.business_name}
              />

              <DataField
                label="Dealer Code"
                value={dealer.dealer_code}
              />

              <DataField
                label="Contact Name"
                value={dealer.contact_name}
              />

              <DataField
                label="Email"
                value={dealer.email}
              />

              <DataField
                label="Phone"
                value={dealer.phone}
              />

              <DataField
                label="City"
                value={dealer.city}
              />

              <DataField
                label="State"
                value={dealer.state}
              />

              <DataField
                label="Commission (%)"
                value={dealer.commission_percent}
              />

              <DataField
                label="All Categories"
                value={
                  dealer.can_sell_all_categories === true
                    ? "Yes"
                    : dealer.can_sell_all_categories === false
                    ? "No"
                    : "—"
                }
              />

              <DataField
                label="Created At"
                value={dealer.created_at}
              />
            </RecordCard>
          ))
        )}
      </section>
    </div>
  );
}
