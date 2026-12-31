# check=skip=InvalidDefaultArgInFrom

# Base images are pinned in config/toolchain.toml and always passed as build args.
ARG NODE_IMAGE
# The build context is the repository root, which holds the npm workspace.
FROM ${NODE_IMAGE} AS dependencies
WORKDIR /repo

# npm ci needs the manifest of every workspace in the lockfile, so each new app or package is added here.
COPY package.json package-lock.json ./
COPY apps/finance/frontend/package.json apps/finance/frontend/
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/tsconfig/package.json packages/tsconfig/
COPY packages/ui/package.json packages/ui/
COPY packages/auth-client/package.json packages/auth-client/
RUN --mount=type=cache,target=/root/.npm npm ci --workspace @forche-apps/finance

FROM ${NODE_IMAGE} AS build
WORKDIR /repo

# Next.js finds the workspace root, where the dependencies are, by its lockfile.
COPY --from=dependencies /repo/package.json /repo/package-lock.json ./
COPY --from=dependencies /repo/node_modules ./node_modules
COPY packages/ ./packages/
COPY apps/finance/frontend/ ./apps/finance/frontend/
WORKDIR /repo/apps/finance/frontend
RUN --mount=type=cache,target=/repo/apps/finance/frontend/.next/cache npm run build

# Workspace dependencies count as production dependencies, so tools used only in development, such as the ESLint
# config's plugins, are development dependencies of the root package.json instead.
FROM build AS production-dependencies
WORKDIR /repo
RUN npm prune --omit=dev --workspace @forche-apps/finance

FROM ${NODE_IMAGE} AS runtime
WORKDIR /repo/apps/finance/frontend
ENV NODE_ENV=production

# Passed by the build so this layer is rebuilt daily with current security updates.
ARG OS_PACKAGES_DATE
RUN echo "OS packages as of ${OS_PACKAGES_DATE}" \
    && apk upgrade --no-cache

COPY --from=production-dependencies --chown=node:node /repo/node_modules /repo/node_modules
COPY --from=build --chown=node:node /repo/apps/finance/frontend/.next ./.next
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

USER node
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3000/access-denied').then(response => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]
ENTRYPOINT ["/repo/node_modules/.bin/next", "start", "--port", "3000"]
