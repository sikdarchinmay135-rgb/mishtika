import React, { useState } from "react";
import OwnerAdminLogin from "./components/OwnerAdminLogin";
import OwnerAdminGate from "./components/OwnerAdminGate";
import { supabase } from "./components/lib/supabase";
const DEFAULT_PIERCINGS = [
  "Ear Piercing",
  "Nose Piercing",
  "Lip Piercing",
  "Belly Piercing",
];

export default function App() {
  const [page, setPage] = useState("home");
  const [piercingOptions, setPiercingOptions] = useState(DEFAULT_PIERCINGS);
  const [newPiercing, setNewPiercing] = useState("");
  const [selectedPiercing, setSelectedPiercing] = useState("");

  function handleAddPiercing(e) {
    e.preventDefault();
    const trimmed = newPiercing.trim();
    if (!trimmed) return;

    const exists = piercingOptions.some(
      (item) => item.toLowerCase() === trimmed.toLowerCase()
    );
    if (!exists) {
      setPiercingOptions((prev) => [...prev, trimmed]);
    }
    setSelectedPiercing(trimmed);
    setNewPiercing("");
  }

  function handleRemovePiercing(optionToRemove) {
    setPiercingOptions((prev) => prev.filter((item) => item !== optionToRemove));
    if (selectedPiercing === optionToRemove) {
      setSelectedPiercing("");
    }
  }

  return (
    <main className="app">
      <header className="header">
        <h1>MISHTIKA</h1>
        <p>ARTIFICIAL JEWELLERY AND PIERCING</p>
      </header>

      {page === "home" && (
        <section className="welcome">
          <h2>Welcome to MISHTIKA</h2>
          <p>
            Discover artificial jewellery and professional piercing services.
          </p>
          <div className="actions">
            <button type="button" onClick={() => setPage("piercing")}>
              Book Your Piercing
            </button>
            <button type="button" onClick={() => setPage("shop")}>
              Shop Jewellery
            </button>
            <button type="button" onClick={() => setPage("admin")}>
              Owner Admin Login
            </button>
          </div>
        </section>
      )}

      {page === "piercing" && (
        <section className="welcome">
          <h2>Book Your Piercing</h2>
          <p>Choose your preferred piercing service.</p>

          <div className="actions">
            {piercingOptions.map((option) => (
              <div key={option} className="piercing-option-row">
                <button
                  type="button"
                  onClick={() => setSelectedPiercing(option)}
                >
                  {option}
                </button>
                {!DEFAULT_PIERCINGS.includes(option) && (
                  <button
                    type="button"
                    onClick={() => handleRemovePiercing(option)}
                    aria-label={`Remove ${option}`}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          {selectedPiercing && (
            <p>Selected: {selectedPiercing}</p>
          )}

          <form onSubmit={handleAddPiercing} className="dealer-add-form">
            <label htmlFor="new-piercing-input">
              Dealer: Add new piercing option
            </label>
            <input
              id="new-piercing-input"
              type="text"
              value={newPiercing}
              onChange={(e) => setNewPiercing(e.target.value)}
              placeholder="e.g. Septum Piercing"
            />
            <button type="submit">Add Piercing Option</button>
          </form>

          <div className="actions">
            <button type="button" onClick={() => setPage("home")}>
              Back to Home
            </button>
          </div>
        </section>
      )}

      {page === "shop" && (
        <section className="welcome">
          <h2>Shop Jewellery</h2>
          <p>Explore MISHTIKA jewellery collection.</p>
          <div className="actions">
            <button type="button">View Collection</button>
            <button type="button" onClick={() => setPage("home")}>
              Back to Home
            </button>
          </div>
        </section>
      )}

      {page === "admin" && (
        <section className="welcome">
          <OwnerAdminGate supabase={supabase}>
            <OwnerAdminLogin supabase={supabase} />
          </OwnerAdminGate>
          <div className="actions">
            <button type="button" onClick={() => setPage("home")}>
              Back to Home
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
