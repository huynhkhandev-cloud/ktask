# Development

Requirements: Node 22.12 or newer, npm, Docker.

All commands run from the repository root. Docker must be running.

## First run

1. Install dependencies.

```bash
npm install
```

2. Build the shared contracts package. The API and web app import its build output.

```bash
npm run build:contracts
```

3. Create the API configuration (an existing file is kept).

```bash
cp -n api/.env.example api/.env
```

4. Start MongoDB.

```bash
docker compose -f infra/docker-compose.yml up -d --wait mongo
```

5. Start the API in one terminal and leave it running.

```bash
npm run dev:api
```

6. Start the web app in a second terminal.

```bash
npm run dev:app
```

Open http://localhost:5180. The dashboard shows "Server and database are up" when everything is connected. The API health check is at http://localhost:3100/api/health. The web server proxies `/api` to the API.

## Daily run

Repeat steps 4 to 6.

## Stop

Press `Ctrl+C` in both terminals, then stop the database. Its data is kept.

```bash
docker compose -f infra/docker-compose.yml stop
```

## Troubleshooting

| Symptom | Cause and fix |
|---------|---------------|
| Dashboard says "The server cannot be reached" | The API is not running. Read its terminal output. |
| `port is already allocated` or `EADDRINUSE` | Another program uses 27019, 3100 or 5180. `lsof -nP -iTCP:3100 -sTCP:LISTEN` shows which. |
| `Cannot find module '@ktask/contracts'` | Run `npm run build:contracts`. |
| `Invalid configuration. MONGO_URI` | `api/.env` is missing. Do step 3. |
| Cannot connect to the Docker daemon | Start Docker Desktop. |

## Email

`api/.env` decides where mail goes. With `SMTP_HOST` empty it is only logged (recipient and subject).

For local testing, start the mail catcher and read the messages at http://localhost:8025:

```bash
docker compose -f infra/docker-compose.yml --profile full up -d mail
```

For real delivery, use Cloudflare Email Sending: onboard your domain, create an API token with the Email Sending: Edit permission, then set `SMTP_HOST=smtp.mx.cloudflare.net`, `SMTP_PORT=465`, `SMTP_USER=api_token`, `SMTP_PASSWORD=<token>` and a `MAIL_FROM` on that domain. Restart the API after editing `api/.env`. Never commit the token.

## Ports

| Service | Port |
|---------|------|
| Web | 5180 |
| API | 3100 |
| MongoDB | 27019 |
| Redis, MinIO, mail catcher (`--profile full`, used from later phases) | 6380, 9000/9001, 1025/8025 |

## Checks

| Command | What it does |
|---------|--------------|
| `npm run check` | lint, types, layer rules, unit tests, build |
| `npm run test:e2e` | API tests against MongoDB (needs the `mongo` service) |
| `npm run test:cov:all -w api` | API unit and e2e tests with the coverage gate |
| `npm run test:browser` | Playwright tests in Google Chrome (needs the `mongo` service; starts its own API on 3190 and app on 5190) |
| `npm run check:deps` | layer rules only |

After changing `packages/contracts`, run `npm run build:contracts`.

## API reference

With the API running outside production, Swagger UI is at http://localhost:3100/api/docs and the OpenAPI file at http://localhost:3100/api/docs-json. Request bodies are validated with the zod schemas in `packages/contracts`, which the generated file does not describe.

## Tenant collections

Every tenant schema must apply `workspacePlugin` (and `softDeletePlugin` where deletes are soft). Run queries inside `runInWorkspace`. `bypassWorkspaceIsolation` is for sign-in, platform and job code only. The plugin cannot guard direct `collection.*` driver calls: do not use them for tenant data.
