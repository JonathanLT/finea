# Finéa in one image: the API, which also serves the built frontend (specs/028-production-deployment).
FROM node:22-alpine3.25 AS frontend
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend ./
# The commit that the menu shows. The brackets make it optional: a copy of the code may come without .git.
COPY .gi[t]/logs/HEAD /app/.git/logs/
RUN npm run build

FROM node:22-alpine3.25 AS backend
# Prisma picks its engine from the OpenSSL that it finds.
RUN apk add --no-cache openssl
WORKDIR /app/backend
# With the database schema, which the installation turns into code.
COPY backend/package*.json backend/prisma.config.ts ./
COPY backend/prisma ./prisma
RUN npm ci
COPY backend ./
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine3.25
# openssl for Prisma, time zones for "today", and pg_dump for the daily backup: the same version as the
# database (docker-compose.yml), and a pinned Alpine because each one only offers a few of them.
RUN apk add --no-cache openssl postgresql17-client tzdata
ENV NODE_ENV=production
WORKDIR /app/backend
COPY --from=backend /app/backend ./
COPY --from=frontend /app/frontend/dist ../frontend/dist
RUN mkdir /backups && chown node /backups
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --start-period=30s CMD wget -qO /dev/null http://127.0.0.1:3001/api/health
# The database is copied before a migration. If either fails, the new version does not start (046).
CMD ["sh", "-c", "node dist/src/upgrade.js && exec node dist/src/server.js"]
