# Finéa — La finance en toute simplicité

Application web de gestion budgétaire familiale. See `Finea.md` for the product principles
and `docs/DESIGN.md` for the design system.

## What it does

- **Household**: several members share one budget; admins invite them by email. Sign-in with Google.
- **Transactions**: record, search, filter (by category, account or member), verify, attach a receipt
  (photo or PDF); verify, edit, duplicate or delete several at once.
- **Accounts**: the main one, and any other to follow. A transfer between two of them is neither an
  expense nor an income; savings stay out of the household's balance.
- **Recurring transactions**: salaries, rent and subscriptions are recorded on their own, or skipped
  once; those typed by hand every month are suggested.
- **Dashboard and projections**: current balance, set to match the bank's at any time, projected
  end-of-month balance with the household's usual spending counted in, today's balance placed against
  that projection, analyses.
- **Categories**: eleven to start with, and those that the household adds.
- **Budgets and alerts**: a monthly amount per category, whose rest can be carried over, a warning
  before it is exceeded or before the balance goes below zero, in the app and by email.
- **Savings goals**, fed by hand or by the "Épargne" expenses.
- **Import** of a bank statement as downloaded, in CSV or OFX: each label is sorted once, and what the
  household already recorded is verified instead of added twice. **Export** in CSV.
- **Activity log** of who changed what.
- **For each member**: 6 languages, 4 themes, notifications by email and on their devices, and an
  account they can delete themselves. **For each household**: its currency.
- **Installable** on a phone, readable and able to take new transactions offline.

Each feature has its specification in `specs/` (`spec.md` for the what, `plan.md` for the how), and
`.specify/memory/constitution.md` holds the rules that none of them may break.

## Stack

- **Backend**: Express + TypeScript + Prisma + PostgreSQL (`backend/`)
- **Frontend**: React + Vite + TypeScript + Tailwind CSS (`frontend/`)

## Prerequisites

- Node.js 22 LTS (22.22.2 or later)
- PostgreSQL reachable via `DATABASE_URL` (a local Docker container works fine)
- A Google OAuth client, the only way to sign in: create one in the Google Cloud console, with
  `http://localhost:5173/api/auth/google/callback` as an authorized redirect URI
- A local SMTP catcher for the emails sent during development (e.g.
  [Mailpit](https://github.com/axllent/mailpit)), so you don't need real SMTP credentials

```bash
docker run -d --name finea-postgres -e POSTGRES_USER=finea -e POSTGRES_PASSWORD=finea_dev_password \
  -e POSTGRES_DB=finea -p 5432:5432 postgres:16-alpine
docker run -d --name finea-mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit
```

Mailpit's web UI (to read the captured emails) is at http://localhost:8025.

## Setup

```bash
cd backend
cp .env.example .env   # defaults match the containers above; fill in GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET
npm install
npx prisma migrate deploy   # re-run this to pick up new migrations (`migrate dev` would offer to reset the database)
cd ../frontend
npm install
```

## Run

```bash
cd backend && npm run dev     # API on http://localhost:3001
cd frontend && npm run dev    # SPA on http://localhost:5173
```

## Demo data

```bash
cd backend
npm run seed                    # adds a demo household with a year of data, leaving existing data alone
npm run demo -- you@gmail.com   # lets your own Google account open it, as an admin
```

Both refuse to run on a database that is not local.

## Emails

Invitations and notifications go through the SMTP server of `backend/.env` (`SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`). With the default values they stop at Mailpit and nobody
receives them: set a real server for them to leave.

Notifications are off until each member turns them on in the settings, where a button also sends a
test. The backend looks for what is due when it starts, then every hour, from 8 a.m. in its own time
zone (set `TZ` if the server runs in another one). An email that could not leave is tried again at
the next run, and recorded in the `signalements` table.

## Notifications on a device

They come with the emails above, and are only offered once the server has a pair of keys. Create it
once, then put it in `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`: with other keys, everyone would have to
turn their notifications on again.

```bash
cd backend && npx web-push generate-vapid-keys
```

Browsers only receive them over HTTPS or on `localhost`, from the built app (`npm run dev` has no
service worker), and an iPhone once Finéa is on its home screen.

## Backup

Set `BACKUP_DIR` in `backend/.env` to a folder, best on another disk or one that is synchronised: the
backend copies the database there when it starts and then once a day, and keeps the last 30 copies.
Receipts are in the database, so the copy holds everything. On a development machine the source code
is copied with it, without `.env`. `BACKUP_COMMAND` says how to run `pg_dump` when it is not installed;
the value of `.env.example` uses the container above. A copy that fails is recorded in `signalements`,
and tried again an hour later.

```bash
npm run backup   # one more copy, right now
```

To restore, **which replaces everything in the database**, with the backend stopped:

```bash
docker exec -i finea-postgres pg_restore -U finea -d finea --clean --if-exists --no-owner \
  --single-transaction < finea-base-2026-12-25.dump
```

The copies hold every amount and receipt in clear: keep them where only you can read them.

## Production

`docker-compose.yml` installs the database and the app on a server with Docker, to which the domain name
already points (an `A` record; no `AAAA` one, unless the web server also listens on IPv6). Send it the
code, from this folder; its own `.env` and backups stay as they are, and the ones of this machine are not
sent:

```bash
rsync -az --delete --exclude node_modules --exclude dist --exclude .env --exclude '*.rvf*' --exclude '*.db' \
  --exclude .swarm --exclude .claude-flow \
  backend frontend Dockerfile Caddyfile docker-compose.yml .dockerignore .env.example <server>:finea/
```

Then, on the server, in `finea/`:

```bash
cp .env.example .env                                # then fill it in
mkdir -p sauvegardes && sudo chown 1000 sauvegardes # the app does not run as root
docker compose up -d --build                        # the same command installs an update
```

The bottom of the menu shows the commit that was built, in white on the pale wave. A copy sent with `rsync` as
above has no Git history, so it shows none; a clone does.

The app then answers on `127.0.0.1:3010` (`APP_PORT`), for this server only. HTTPS comes from:

- **the web server already there**, when the server has another site. For nginx, in a new file of
  `/etc/nginx/sites-enabled/`; the other site does not change:

  ```nginx
  server {
      listen 80;
      server_name finea.example.com;

      client_max_body_size 15m; # receipts and imported files
      gzip on;
      gzip_proxied any;
      gzip_types text/css text/javascript application/json image/svg+xml;

      location / {
          proxy_pass http://127.0.0.1:3010;
          proxy_set_header Host $host;
          proxy_set_header X-Forwarded-For $remote_addr;
          proxy_set_header X-Forwarded-Proto $scheme; # without it, nobody can sign in
      }
  }
  ```

  Then `sudo nginx -t && sudo systemctl reload nginx`, and `sudo certbot --nginx -d finea.example.com` for
  the certificate. Another web server needs the same: 15 MB bodies, and the three headers.
- **[Caddy](https://caddyserver.com)**, which comes with Finéa and gets the certificate on its own, when the
  ports 80 and 443 are free: `COMPOSE_PROFILES=https` in `.env`.

- Add `https://<your domain>/api/auth/google/callback` to the redirect URIs of the Google client.
- Migrations run when the app starts; if one fails, the new version does not start.
- `SMTP_FROM` must be an address that the email provider may send for: a domain whose DNS records (SPF, DMARC)
  do not allow it gets its emails refused.
- With Gmail, `SMTP_PASS` is an [app password](https://myaccount.google.com/apppasswords) of the account that
  sends, which needs 2-Step Verification. Changing the password of the Google account revokes it: create a new
  one, then run `docker compose up -d`. Gmail stops sending for up to 24 hours beyond 500 emails a day. To check,
  turn on the notifications in Finéa's settings and use the button that sends a test.
- `/api/health` answers 200 as long as the app reaches its database: have a monitoring service call it. One
  that runs on the same server cannot tell when the whole server stops.
- `ALERT_EMAIL` receives an email when the app records an error, at most once a day for each one. A
  complete stop sends nothing: that is what the monitoring service is for.
- Backups go to `BACKUP_PATH`, on the same server, between midnight and 1 a.m.: they must then leave it.

For example with [Plakar](https://www.plakar.io), every night from 2 a.m., as root:

```bash
plakar at "@<store>" backup -check -ignore '*.partiel' /home/<you>/finea/sauvegardes /home/<you>/finea/.env
```

- **As root, or as user 1000**: for anyone else Plakar cannot read the folder, skips it, and still ends
  with the code 0. The output must say `backup completed without errors`.
- The store must be on another machine, such as an object storage: on this one, it would be lost with it.
- Keep its passphrase somewhere else than on the server: without it, nothing can be restored.
- To get a copy back: `plakar at "@<store>" restore -to ./rendu <snapshot>`, which gives `rendu/sauvegardes/`.

To restore a copy, **which replaces everything in the database**:

```bash
docker compose stop app
docker compose exec -T db pg_restore -U finea -d finea --clean --if-exists --no-owner \
  --single-transaction < sauvegardes/finea-base-2026-12-25.dump
docker compose up -d
```

### With Komodo

[Komodo](https://komo.do) clones this repository and runs the same `docker-compose.yml`, in place of the `rsync` and
the commands on the server above. On the server, once, a folder for the backups, outside the clone:

```bash
sudo mkdir -p /srv/finea/sauvegardes && sudo chown 1000 /srv/finea/sauvegardes
```

Then create a Stack from a Git repository:

| Setting | Value |
| --- | --- |
| Name | `finea`: it is also the Compose project. If Finéa already runs there, keep the name that `docker compose ls` gives, otherwise it starts on an empty database |
| `repo` | `JonathanLT/finea`, or your fork. Komodo clones over HTTPS, not SSH |
| `branch` | `main` |
| `run_directory` | empty |
| `file_paths` | `docker-compose.yml`: when empty, Komodo looks for `compose.yaml` and fails |
| `run_build` | on, otherwise an update starts the old image again |
| `environment` | the content of `.env.example`, filled in, with `BACKUP_PATH=/srv/finea/sauvegardes` |

- Komodo writes `.env` from `environment`: a change made in the file is lost. Put the passwords in secret
  variables of Komodo, and write `[[NAME]]` in their place.
- To update: `git push`, then **Deploy**.
- The folder and the file to back up are `/srv/finea/sauvegardes` and the `.env` that Komodo writes, by default
  `/etc/komodo/stacks/finea/.env`.
- To restore, run the commands above in `/etc/komodo/stacks/finea`, reading the copy from `/srv/finea/sauvegardes`;
  add `-p <name>` if the Stack is not named `finea`.
- HTTPS and the rest of this section do not change.

### Without Docker

Build both sides (`npm run build`), start `backend/` with `npm start`,
`NODE_ENV=production` and `SESSION_SECRET`. It serves `frontend/dist` itself. Behind a proxy, set
`TRUST_PROXY_HOPS` to the number of proxies, otherwise nobody can sign in, and let it accept request
bodies of 15 MB.

## Languages, themes and currencies

- A text is written in French in the code, `t("Mois suivant")`, and translated in `src/locales/`, on
  each side. The compiler reports a missing translation. See `specs/020-member-language/plan.md`.
- The colours of each theme are in `frontend/src/styles/themes.css`; a test checks their contrast.
- The currencies offered are listed in `frontend/src/lib/currency.ts`.

## Checks

```bash
npm run check   # at the root: types, style and tests of both sides, then what failed
```

It needs the Postgres container. The backend tests delete every row between runs, but never use the
`DATABASE_URL` database itself: they use a separate one with the same name plus `_test` (`finea_test`),
created and migrated automatically. `npm test` and `npm run lint` also work in each folder.

## License

Copyright © 2026 the Finéa contributors.

Finéa is free software under the [GNU General Public License, version 3](LICENSE) only, and comes without any
warranty. The [Licence ALF à la French](LICENSE-ALF.md), version 1.789, goes with it for the spirit: it is a moral
request, which adds no legal condition. Where the two differ, the GPL applies.
