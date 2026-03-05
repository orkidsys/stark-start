FROM ghcr.io/foundry-rs/foundry:latest AS foundry

# Use a Python-based image that has scarb support
FROM python:3.11-slim

# Install system dependencies
RUN apt-get update && apt-get install -y \
    curl \
    git \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install scarb (Cairo package manager)
RUN curl --proto '=https' --tlsv1.2 -sSf https://docs.swmansion.com/scarb/install.sh | sh -s -- -v 2.9.2
ENV PATH="/root/.local/bin:${PATH}"

WORKDIR /app/contracts/furtim

# Copy contract files
COPY contracts/furtim/ .

# Build contracts
CMD ["scarb", "build"]
