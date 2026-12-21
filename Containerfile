FROM oven/bun:1.5.0

WORKDIR /app

COPY package.json bun.lock ./
COPY packages/core/package.json packages/core/
COPY apps/bot/package.json apps/bot/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN bun install --frozen-lockfile --production --ignore-scripts

COPY packages/core packages/core
COPY apps/bot apps/bot

RUN mkdir -p /data && chown -R bun:bun /data

ENV NODE_ENV=production
ENV DATABASE_PATH=/data/hades.db
VOLUME ["/data"]

USER bun

CMD ["bun", "apps/bot/src/index.ts"]
