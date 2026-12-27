FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# CI runs the type check and the tests before the deploy.
RUN pnpm exec vite build

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    ING_TUBO_WORKER=1
# Chromium matches the Playwright version in package.json; this layer is cached until that file changes.
COPY package.json ./
RUN apt-get update \
    && apt-get install -y --no-install-recommends tini \
    && npx --yes "playwright@$(node -p 'require("./package.json").dependencies.playwright')" install --with-deps --only-shell chromium \
    && rm -rf /var/lib/apt/lists/* /root/.npm
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
# tini reaps the processes Chromium leaves behind.
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", ".output/server/index.mjs"]
