# ---- Build Stage ----
FROM node:20-alpine AS builder
WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm ci --only=production

# ---- Runtime Stage ----
FROM node:20-alpine
WORKDIR /app

# Create non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Copy production deps & source
COPY --from=builder /app/node_modules ./node_modules
COPY src ./src
COPY package.json ./

# Create data directory for SQLite
RUN mkdir -p /app/data && chown -R appuser:appgroup /app/data

EXPOSE 3000

USER appuser
ENV NODE_ENV=production
CMD ["node", "src/index.js"]
