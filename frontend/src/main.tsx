import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "./styles/index.css";
import { initLanguage } from "./lib/i18n.js";
import { registerServiceWorker } from "./lib/pwa.js";
import "./lib/theme.js";

await initLanguage();
const { default: App } = await import("./App.js");

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Not in development, where it would serve files that have changed since. It fails when the app
// opens offline: the files kept on the last visit are then still there.
if (import.meta.env.PROD) registerServiceWorker().catch(() => undefined);
