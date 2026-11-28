FROM node:22.11.0-alpine3.20
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY catalog ./catalog
COPY src ./src
COPY web ./web
RUN mkdir -p data/logs && chown -R node:node data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "src/server.js"]
