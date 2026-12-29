# Compila aqui e leva só o necessário para rodar. A imagem é feita fora do servidor (infra/deploy.sh).
FROM node:22-alpine AS build
# openssl: sem ele o Prisma 5 não acha a libssl no Alpine, e a migração falha ao subir.
RUN apk add --no-cache openssl
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY prisma ./prisma
COPY src ./src
COPY tsconfig*.json nest-cli.json ./
RUN npx prisma generate && NODE_OPTIONS=--max-old-space-size=1024 npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-alpine
RUN apk add --no-cache openssl && mkdir -p /data/documents && chown -R node:node /data
WORKDIR /app
ENV NODE_ENV=production STORAGE_DIR=/data/documents
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3017
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/main"]
