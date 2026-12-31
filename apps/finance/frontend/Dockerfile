# check=skip=InvalidDefaultArgInFrom

# Base images are pinned in config/toolchain.toml and always passed as build args.
ARG NODE_IMAGE
# The build context is the repository root, which holds the npm workspace.
FROM ${NODE_IMAGE} AS dependencies
WORKDIR /repo

# npm ci needs the manifest of every workspace in the lockfile, so each new app or package is added here.
COPY package.json package-lock.json ./
COPY apps/finance/frontend/package.json apps/finance/frontend/
COPY apps/hub/frontend/package.json apps/hub/frontend/
COPY shared/eslint-config/package.json shared/eslint-config/
COPY shared/tsconfig/package.json shared/tsconfig/
COPY shared/ui/package.json shared/ui/
COPY shared/auth-client/package.json shared/auth-client/
RUN --mount=type=cache,target=/root/.npm npm ci --workspace @forche-apps/finance

FROM ${NODE_IMAGE} AS build
WORKDIR /repo

# Next.js finds the workspace root, where the dependencies are, by its lockfile.
COPY --from=dependencies /repo/package.json /repo/package-lock.json ./
COPY --from=dependencies /repo/node_modules ./node_modules
COPY shared/ ./shared/
COPY apps/finance/frontend/ ./apps/finance/frontend/
WORKDIR /repo/apps/finance/frontend
RUN --mount=type=cache,target=/repo/apps/finance/frontend/.next/cache npm run build

FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production
# The standalone server listens on HOSTNAME, which Docker sets to the container's id.
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

# Passed by the build so this layer is rebuilt daily with current security updates.
ARG OS_PACKAGES_DATE
RUN echo "OS packages as of ${OS_PACKAGES_DATE}" \
    && apk upgrade --no-cache

# The standalone build holds only the files the server uses, laid out as in the repository. Its static assets are
# copied beside it.
COPY --from=build --chown=node:node /repo/apps/finance/frontend/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/finance/frontend/.next/static ./apps/finance/frontend/.next/static
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

USER node
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/access-denied').then(response => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]
ENTRYPOINT ["node", "apps/finance/frontend/server.js"]
