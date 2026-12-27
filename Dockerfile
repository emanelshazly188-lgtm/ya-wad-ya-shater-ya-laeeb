FROM node:24-slim

LABEL org.opencontainers.image.source="https://github.com/emanelshazly188-lgtm/ya-wad-ya-shater-ya-laeeb"
LABEL org.opencontainers.image.description="Ya Wad Ya Shater Ya Laeeb — AI-Powered Personalized Educational Platform"

WORKDIR /app

# Install backend dependencies
COPY backend/package.json backend/package-lock.json* ./backend/
RUN npm --prefix backend install --omit=dev --no-audit --no-fund

# Install frontend dependencies and build production bundle
COPY frontend/package.json frontend/package-lock.json* ./frontend/
RUN npm --prefix frontend install --no-audit --no-fund

# Copy project sources
COPY package.json ./
COPY database ./database
COPY ai_services ./ai_services
COPY backend/src ./backend/src
COPY backend/storage/.gitkeep ./backend/storage/.gitkeep
COPY frontend ./frontend

# Build React + TypeScript frontend into frontend/dist
RUN npm --prefix frontend run build

# Remove frontend devDependencies to keep runtime container slim
RUN rm -rf frontend/node_modules

ENV NODE_ENV=production
EXPOSE 4000

CMD ["node", "backend/src/server.mjs"]
