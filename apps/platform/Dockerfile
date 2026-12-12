FROM node:24.22.1-alpine AS base
WORKDIR /app
RUN corepack enable
RUN apk add --no-cache fontconfig font-dejavu

FROM base AS dependencies
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM dependencies AS development
COPY . .
EXPOSE 3000

FROM dependencies AS migrations
COPY . .
ENV NODE_ENV=production
CMD ["pnpm", "production:migrate"]

FROM dependencies AS build
COPY . .
# Route collection imports server configuration but must not receive production
# credentials. These values exist only for this command, not in the runtime ENV.
RUN DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build \
    PAYLOAD_SECRET=build-only-placeholder-not-a-runtime-secret \
    BETTER_AUTH_SECRET=build-only-placeholder-not-a-runtime-secret \
    APP_URL=http://localhost:3000 \
    GRAMPS_API_URL=http://127.0.0.1:5000 \
    GRAMPS_WEB_URL=http://127.0.0.1:5000 \
    GRAMPS_BROKER_KEY=build-only-placeholder-not-a-runtime-secret \
    pnpm build

FROM node:24.22.1-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
# Uploads are the only path the server writes to.
RUN mkdir -p /app/media /app/.next/cache && chown -R node:node /app/media /app/.next/cache
USER node
EXPOSE 3000
CMD ["node", "server.js"]
