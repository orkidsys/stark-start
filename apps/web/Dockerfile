FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY apps/web/package.json apps/web/package-lock.json* ./apps/web/
COPY packages/shared/package.json ./packages/shared/

# Install web dependencies
WORKDIR /app/apps/web
RUN npm install

# Copy source files
WORKDIR /app
COPY packages/shared/ ./packages/shared/
COPY apps/web/ ./apps/web/

WORKDIR /app/apps/web

EXPOSE 5173

CMD ["npx", "vite", "--host", "0.0.0.0"]
