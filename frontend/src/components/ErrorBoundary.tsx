import { Component, type ReactNode } from "react";
import { t } from "../lib/i18n.js";

/** Keeps the menu usable when a page crashes, instead of leaving a blank screen. */
export default class ErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="card p-2xl text-center">
        <p className="mb-lg">{t("Cette page n'a pas pu s'afficher. Vos données sont intactes.")}</p>
        <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
          {t("Recharger la page")}
        </button>
      </div>
    );
  }
}
