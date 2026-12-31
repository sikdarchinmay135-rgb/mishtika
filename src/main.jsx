
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import SiteNavigation from "./components/SiteNavigation.jsx";
import "./App.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <>
      <div style={{ paddingBottom: "88px" }}>
        <App />
      </div>
      <SiteNavigation />
    </>
  </React.StrictMode>
);
