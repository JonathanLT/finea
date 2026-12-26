import { FormEvent, useState } from "react";
import { errorMessage } from "../services/apiClient.js";

/** Runs a form's async action, exposing its error and blocking double submits. */
export function useSubmit(action: () => Promise<unknown>) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return { error, pending, handleSubmit };
}
