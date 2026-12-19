FROM oven/bun:1.4.4 AS base
WORKDIR /app

# Build Tailwind styles and Bun browser/server bundles with development dependencies.
FROM base AS build
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY config.ts tsconfig.json ./
COPY app ./app
COPY src ./src
COPY scripts ./scripts
RUN bun run build

# Keep runtime dependencies separate from the build toolchain.
FROM base AS production-deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

FROM base AS runner
ENV NODE_ENV=production

COPY --chown=bun:bun --from=production-deps /app/node_modules ./node_modules
COPY --chown=bun:bun --from=build /app/build ./build
COPY --chown=bun:bun package.json ./
COPY --chown=bun:bun src/content ./src/content
COPY --chown=bun:bun public ./public

USER bun
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD bun -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/robots.txt').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# One native Bun server serves the API, static assets, and React Router SSR.
CMD ["bun", "build/server/index.js"]
