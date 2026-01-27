# ============================================
# NITC Hostel Management System - API Dockerfile
# Multi-stage build for optimized production image
# ============================================

# Build stage
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy solution and project files
COPY src/HostelMS.Domain/*.csproj ./HostelMS.Domain/
COPY src/HostelMS.Application/*.csproj ./HostelMS.Application/
COPY src/HostelMS.Infrastructure/*.csproj ./HostelMS.Infrastructure/
COPY src/HostelMS.API/*.csproj ./HostelMS.API/

# Restore dependencies
WORKDIR /src/HostelMS.API
RUN dotnet restore

# Copy all source code
WORKDIR /src
COPY src/ ./

# Build and publish
WORKDIR /src/HostelMS.API
RUN dotnet publish -c Release -o /app/publish --no-restore

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

# Install additional packages if needed
RUN apt-get update && apt-get install -y \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Create non-root user for security
RUN groupadd -r appuser && useradd -r -g appuser appuser

# Create directories
RUN mkdir -p /app/logs /app/uploads && \
    chown -R appuser:appuser /app

# Copy published application
COPY --from=build /app/publish .

# Set ownership
RUN chown -R appuser:appuser /app

# Switch to non-root user
USER appuser

# Expose port
EXPOSE 5000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:5000/health || exit 1

# Entry point
ENTRYPOINT ["dotnet", "HostelMS.API.dll"]
