# Frontend build. Runs on the host architecture since the output is the same everywhere
FROM --platform=$BUILDPLATFORM node:22-bookworm AS assets

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY src ./src
COPY public ./public
COPY scripts ./scripts
RUN npm run build

FROM node:22-bookworm AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
COPY public ./public
COPY scripts ./scripts
COPY README.md LICENSE ./

FROM node:22-bookworm-slim AS runner

WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/src ./src
COPY --from=builder /app/public ./public
COPY --from=builder /app/scripts ./scripts
COPY --from=assets /app/dist ./dist
COPY --from=builder /app/README.md /app/LICENSE ./

EXPOSE 8787
CMD ["npm", "start"]
