# Deployment: VM behind a Cloudflare Tunnel

`https://tasks.kwork.io.vn` -> Cloudflare -> existing `cloudflared` -> `ktask-web` (nginx) -> `ktask-api`

The VM (<VM_IP>, 1 CPU, 1 GB RAM) also runs the `kynguyenrong` project. Ktask is
its own Compose project (`ktask-prod`), publishes no port, and reuses that project's
tunnel by joining its `kynguyenrong_edge` network. Because of that, `docker compose down`
in `kynguyenrong` cannot remove the network while Ktask is attached: stop Ktask first.
Service names keep the `ktask-` prefix, as the shared network already has `web` and `api`.

## Tunnel (once, in the Cloudflare dashboard)

In the existing tunnel add a public hostname: `tasks.kwork.io.vn` -> `HTTP` -> `ktask-web:80`.

## Release

Build on your machine, not on the VM (it does not have the memory):

```bash
DOCKER_DEFAULT_PLATFORM=linux/amd64 docker compose -f deploy/docker-compose.yml build
```

```bash
docker save ktask-api:latest ktask-web:latest | gzip | ssh root@<VM_IP> 'gunzip | docker load'
```

```bash
scp deploy/docker-compose.yml root@<VM_IP>:/root/ktask/deploy/
```

```bash
ssh root@<VM_IP> 'cd /root/ktask && docker compose -f deploy/docker-compose.yml up -d --no-build'
```

The production env lives in `/root/ktask/api/.env` (mode 600). Copy your local `api/.env`
there only when you mean to replace it. Never add `-v` to `down`: it deletes uploads.

## Provider settings

- Google redirect URI: `https://tasks.kwork.io.vn/api/auth/oauth/google/callback`
- GitHub callback URL: `https://tasks.kwork.io.vn/api/auth/oauth/github/callback`
- SePay webhook: `https://tasks.kwork.io.vn/api/webhooks/sepay` (HMAC-SHA256), then set `SEPAY_ENABLED=true`
- MCP: `claude mcp add --transport http ktask https://tasks.kwork.io.vn/mcp`
- Redis: set the eviction policy to `noeviction`
