import React from "react";

export default function MarketplaceHome() {
  return (
    <main className="mp-home">
      <header className="mp-header">
        <h1>MISHTIKA</h1>
        <p>ARTIFICIAL JEWELLERY AND PIERCING</p>
      </header>

      <section className="mp-hero">
        <h2>Discover Your Style</h2>
        <p>Premium Jewellery & Professional Piercing Services</p>

        <div className="mp-actions">
          <button>Shop Jewellery</button>
          <button>Book Your Piercing</button>
        </div>
      </section>

      <section className="mp-categories">
        <h2>Explore MISHTIKA</h2>
        <div className="mp-grid">
          <article>Artificial Jewellery</article>
          <article>Ear Piercing</article>
          <article>Nose Piercing</article>
          <article>Body Piercing</article>
          <article>New Arrivals</article>
          <article>Our Services</article>
        </div>
      </section>

      <footer className="mp-footer">
        MISHTIKA ARTIFICIAL JEWELLERY AND PIERCING
      </footer>
    </main>
  );
}
