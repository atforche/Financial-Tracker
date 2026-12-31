# check=skip=InvalidDefaultArgInFrom

# Base images are pinned in config/toolchain.toml and always passed as build args.
ARG DOTNET_SDK_IMAGE
ARG DOTNET_RUNTIME_IMAGE
FROM ${DOTNET_SDK_IMAGE} AS build
# The build context is the repository root, which holds the props shared by every app.
WORKDIR /repo

# Restore from the project files alone so source edits reuse the cached restore.
COPY Directory.Build.props Directory.Packages.props ./
COPY apps/finance/backend/Data/Data.csproj apps/finance/backend/Data/
COPY apps/finance/backend/Domain/Domain.csproj apps/finance/backend/Domain/
COPY apps/finance/backend/Models/Models.csproj apps/finance/backend/Models/
COPY apps/finance/backend/Rest/Rest.csproj apps/finance/backend/Rest/
COPY apps/finance/backend/Migrator/Migrator.csproj apps/finance/backend/Migrator/
COPY shared/dotnet/Shared.Authentication/Shared.Authentication.csproj shared/dotnet/Shared.Authentication/
WORKDIR /repo/apps/finance/backend
RUN dotnet restore Rest/Rest.csproj \
    && dotnet restore Migrator/Migrator.csproj

# Analyzers and OpenAPI generation are enforced by the backend CI job, so the
# image build skips them.
COPY shared/dotnet/Shared.Authentication/ /repo/shared/dotnet/Shared.Authentication/
COPY apps/finance/backend/ ./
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
COPY --from=build --chown=$APP_UID /repo/apps/finance/backend/.artifacts/publish/Migrator .
USER $APP_UID
ENTRYPOINT ["dotnet", "./Migrator.dll"]

FROM runtime AS backend
WORKDIR /backend
RUN apt-get update \
    && apt-get install --yes --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=$APP_UID /repo/apps/finance/backend/.artifacts/publish/Rest ./Rest
USER $APP_UID
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=3 \
    CMD curl --fail --silent --show-error http://127.0.0.1:8080/health/ready || exit 1
ENTRYPOINT ["dotnet", "./Rest/Rest.dll"]
