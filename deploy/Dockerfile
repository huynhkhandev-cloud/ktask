# Build context is the repository root. Targets: api, web.
FROM node:24-bookworm-slim AS manifests
WORKDIR /repo
COPY package.json package-lock.json ./
COPY packages/contracts/package.json packages/contracts/
COPY api/package.json api/
COPY app/package.json app/

# The build output is plain JavaScript, so build on the native platform even when
# the images target another one.
FROM --platform=$BUILDPLATFORM node:24-bookworm-slim AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY packages/contracts/package.json packages/contracts/
COPY api/package.json api/
COPY app/package.json app/
RUN npm ci
COPY packages packages
COPY api api
COPY app app
RUN npm run build

FROM manifests AS api
ENV NODE_ENV=production
RUN npm ci --omit=dev --workspace api --workspace @ktask/contracts && npm cache clean --force
COPY --from=build /repo/packages/contracts/dist packages/contracts/dist
COPY --from=build /repo/api/dist api/dist
RUN mkdir -p /data/uploads && chown node:node /data/uploads
USER node
WORKDIR /repo/api
CMD ["node", "dist/main.js"]

FROM nginx:1.29-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/security-headers.inc /etc/nginx/security-headers.inc
COPY --from=build /repo/app/dist-ssr/app-routes.inc /etc/nginx/app-routes.inc
COPY --from=build /repo/app/dist /usr/share/nginx/html
