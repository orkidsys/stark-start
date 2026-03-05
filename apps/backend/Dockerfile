FROM node:20-alpine

WORKDIR /app

# Copy root package files
COPY apps/backend/package.json apps/backend/package-lock.json* ./apps/backend/
COPY packages/shared/package.json ./packages/shared/

# Install backend dependencies
WORKDIR /app/apps/backend
RUN npm install

# Copy source files
WORKDIR /app
COPY packages/shared/ ./packages/shared/
COPY apps/backend/ ./apps/backend/

WORKDIR /app/apps/backend

EXPOSE 3001

CMD ["npx", "tsx", "src/index.ts"]
