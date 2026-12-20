# The Next.js + Payload app. Two targets:
#   runner  (default) the web server; with APP_ROLE=worker the same image runs the job queues
#   migrate runs `payload migrate` once per deploy, before the new runner starts

FROM node:24-alpine AS base
RUN apk add --no-cache libc6-compat
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The build needs no database: every page that reads data is dynamic.
# Placeholders only for the build step; real values come from the runtime environment.
RUN PAYLOAD_SECRET=build-only-placeholder DATABASE_URL=postgres://build:build@localhost:5432/build npm run build

# Full source and node_modules, so the Payload CLI can run the committed migrations.
FROM builder AS migrate
ENV NODE_ENV=production
CMD ["npm", "run", "migrate"]

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Uploads (judge portraits) and local audio live here; production mounts a volume on it.
RUN mkdir -p /app/media /app/.cache && chown -R nextjs:nodejs /app/media /app/.cache
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "server.js"]
