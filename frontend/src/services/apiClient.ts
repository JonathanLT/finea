import { language, t } from "../lib/i18n.js";
import { offline } from "../lib/pwa.js";

const BASE_URL = "/api";
const DEFAULT_MESSAGE = t("Une erreur est survenue");

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : DEFAULT_MESSAGE;
}

const RETURN_KEY = "finea-return-to";
/** The page a member wanted when asked to sign in, such as a link in an email. Given only once. */
export function takeReturnPage(): string | null {
  const page = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  return page;
}

const MAX_RETRIES = 3;

async function send(path: string, options: RequestInit = {}, retries = 0): Promise<Response> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    // The server words its error messages in the language chosen in the app.
    headers: {
      "Content-Type": "application/json",
      "Accept-Language": language,
      ...options.headers
    }
  }).catch(() => {
    offline.set(true);
    // Status 0: the server was not reached.
    throw new ApiError(
      0,
      options.method
        ? t("Connexion impossible. Vérifiez votre accès à internet et réessayez.")
        : t("Ces données ne sont pas disponibles hors connexion. Vérifiez votre accès à internet.")
    );
  });
  // Set by public/sw.js on the copy it gives when the server cannot be reached.
  offline.set(res.headers.has("X-Finea-Copy"));

  // Too many requests in this minute, such as a bulk action: this one was not executed, and can be
  // sent again (045 FR-016). The longer limits do not say when to come back.
  const seconds = Number(res.headers.get("Retry-After"));
  if (res.status === 429 && seconds > 0 && seconds <= 60 && retries < MAX_RETRIES) {
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    return send(path, options, retries + 1);
  }

  if (!res.ok) {
    let message = DEFAULT_MESSAGE;
    try {
      const body = await res.json();
      if (body?.message) message = body.message;
    } catch {
      // response had no JSON body
    }
    const onOwnAuthPage =
      window.location.pathname === "/auth" || window.location.pathname.startsWith("/invitations/");
    if (res.status === 401 && !onOwnAuthPage) {
      const { pathname, search, hash } = window.location;
      sessionStorage.setItem(RETURN_KEY, pathname + search + hash);
      window.location.href = "/auth";
    }
    throw new ApiError(res.status, message);
  }
  return res;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await send(path, options);
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path),
  getFile: async (path: string) => (await send(path)).blob(),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: "PATCH", body: body ? JSON.stringify(body) : undefined }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body) }),
  putFile: async (path: string, file: File) => {
    await send(path, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
  },
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" })
};
