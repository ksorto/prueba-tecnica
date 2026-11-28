# Contexto de build: la raíz del repo (ver docker-compose.yml). Se replica la estructura del repo
# (/app/api y /app/data) para que las rutas relativas a la migración y al CSV funcionen igual que en local.
FROM node:22-alpine AS build
WORKDIR /app/api
COPY api/package.json api/package-lock.json ./
RUN npm ci
COPY api/ ./
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app/api
COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/api/dist ./dist
COPY api/drizzle ./drizzle
COPY data/productos.csv /app/data/productos.csv
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
