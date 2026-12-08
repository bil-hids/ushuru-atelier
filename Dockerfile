# Atelier de procédures (Ushuru) : application web + API, prête à déployer.
# Build :  docker build -t ushuru .
# Lancer : docker run -p 38217:38217 -e DATABASE_URL=postgres://... -e APP_SECRET=... ushuru
# (ou, avec PostgreSQL inclus : docker compose up -d --build)
FROM node:22-alpine AS deps
WORKDIR /srv/server
COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:22-alpine
WORKDIR /srv
ENV NODE_ENV=production STATIC_DIR=/srv/app PORT=38217
COPY --from=deps /srv/server/node_modules server/node_modules
COPY server/package*.json server/
COPY server/src server/src
COPY app app
USER node
EXPOSE 38217
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/api/auth/me >/dev/null || exit 1
CMD ["node","server/src/index.js"]
