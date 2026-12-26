import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import express, { type Express } from "express";

/** Serves the built frontend, from the same origin as the API (028). */
export function serveFrontend(app: Express, directory: string) {
  const page = readFileSync(path.join(directory, "index.html"), "utf8");
  // The one inline script sets the theme before the first paint: allowed by its hash (029).
  const inline = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    ([, script]) => `'sha256-${createHash("sha256").update(script).digest("base64")}'`
  );
  const policy = [
    "default-src 'none'",
    `script-src 'self' ${inline.join(" ")}`,
    "style-src 'self'",
    // The members' photos stay at Google's (040).
    "img-src 'self' data: blob: https://*.googleusercontent.com",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "form-action 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'"
  ].join("; ");

  app.use(
    express.static(directory, {
      index: false,
      setHeaders: (res, file) =>
        res.set(
          "Cache-Control",
          // Named after their content: a copy is never out of date.
          path.dirname(file).endsWith(`${path.sep}assets`)
            ? "public, max-age=31536000, immutable"
            : "no-cache"
        )
    })
  );
  // Any other address is a page of the app; a missing file or API route stays a 404.
  app.get("/{*splat}", (req, res, next) => {
    if (/^\/(api|assets)\//.test(req.path)) return next();
    res
      .set({ "Content-Security-Policy": policy, "Cache-Control": "no-cache" })
      .type("html")
      .send(page);
  });
}
