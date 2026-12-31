# check=skip=InvalidDefaultArgInFrom

# Base images are pinned in config/toolchain.toml and always passed as build args.
ARG DOTNET_SDK_IMAGE
ARG DOTNET_RUNTIME_IMAGE
FROM ${DOTNET_SDK_IMAGE} AS build
# The build context is the repository root, which holds the props shared by every app.
WORKDIR /repo

# Restore from the project files alone so source edits reuse the cached restore.
COPY Directory.Build.props Directory.Packages.props ./
COPY apps/hub/backend/Data/Data.csproj apps/hub/backend/Data/
COPY apps/hub/backend/Domain/Domain.csproj apps/hub/backend/Domain/
COPY apps/hub/backend/Models/Models.csproj apps/hub/backend/Models/
COPY apps/hub/backend/Rest/Rest.csproj apps/hub/backend/Rest/
COPY apps/hub/backend/Migrator/Migrator.csproj apps/hub/backend/Migrator/
WORKDIR /repo/apps/hub/backend
RUN dotnet restore Rest/Rest.csproj \
    && dotnet restore Migrator/Migrator.csproj

# Analyzers and OpenAPI generation are enforced by the backend CI job, so the
# image build skips them.
COPY apps/hub/backend/ ./
RUN dotnet publish Rest/Rest.csproj --configuration Release --no-restore \
        -p:RunAnalyzers=false -p:OpenApiGenerateDocuments=false \
    && dotnet publish Migrator/Migrator.csproj --configuration Release --no-restore \
        -p:RunAnalyzers=false

FROM ${DOTNET_RUNTIME_IMAGE} AS runtime
# Passed by the build so this layer is rebuilt daily with current security updates.
ARG OS_PACKAGES_DATE
RUN echo "OS packages as of ${OS_PACKAGES_DATE}" \
    && apt-get update \
    && apt-get upgrade --yes \
    && rm -rf /var/lib/apt/lists/*

FROM runtime AS migrator
WORKDIR /migrator
COPY --from=build --chown=$APP_UID /repo/apps/hub/backend/.artifacts/publish/Migrator .
USER $APP_UID
ENTRYPOINT ["dotnet", "./Migrator.dll"]

FROM runtime AS backend
# The service reads its app catalog from appsettings.json, in the folder it runs from.
WORKDIR /backend
RUN apt-get update \
    && apt-get install --yes --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=$APP_UID /repo/apps/hub/backend/.artifacts/publish/Rest .
USER $APP_UID
# The port comes from the environment: the local stacks share one network between the hub and an app, so the hub can't
# take the app's port.
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \
    CMD curl --fail --silent --show-error "http://127.0.0.1:${ASPNETCORE_HTTP_PORTS}/health/ready" || exit 1
ENTRYPOINT ["dotnet", "./Rest.dll"]
