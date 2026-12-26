# Implementation Plan: Mise en ligne

**Branch**: `028-production-deployment` | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One image (`Dockerfile`) holds the backend and the built frontend; `docker-compose.yml` starts it with
PostgreSQL and Caddy, which obtains the certificate. `docker compose up -d --build` installs and updates.

## Design Decisions

- **Express serves the built frontend** in production: one origin, one image, one place for the headers
  (029) and the cache rules (FR-009). Caddy only terminates HTTPS.
- **Caddy**: obtains and renews the certificate on its own (FR-002), in a four-line file.
- **Caddy only starts with `COMPOSE_PROFILES=https`** (FR-010): the server may already have a web server.
  The app then listens on `127.0.0.1:${APP_PORT}`, for that one to pass requests on. Not on every address:
  the ports that Docker publishes go around the firewall. 3010 by default, because
  other tools often take 3001.
- **`prisma migrate deploy`, then the server** in the same command (FR-005): if a migration fails, the
  new version does not answer. `prisma` becomes a runtime dependency.
- **`${VAR:?}`** in the compose file names a missing setting before anything starts.
- **`GET /api/health`** runs `SELECT 1`; the container's health check calls it.
- **`SIGTERM` closes the server** before leaving, so that requests under way finish.
- **`requireTLS`** as soon as there is an SMTP password in production (FR-008).
- **Backups (027)** land in a folder of the host, `BACKUP_PATH`.

## Constitution Check

| Principle | Assessment |
|---|---|
| I. Financial Accuracy | Migrations run before the first request. |
| II. Real vs. Projected | Not concerned. |
| III. Household & Member Integrity | The database has no open port; secrets stay out of the image. |
| IV. Accessibility | No screen changes. |
| V. Simplicity | Four files; no orchestrator, no separate static server. |

**Result**: PASS.

## Tests

`backend/tests/integration/production.test.ts` (health, static files, cache); the whole set built and
started on this machine with `DOMAIN=localhost`, alone and behind nginx.
