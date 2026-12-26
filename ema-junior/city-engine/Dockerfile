FROM node:22.13-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
ENV HOST=0.0.0.0
ENV PORT=10000
ENV IMA_MODE=app
ENV IMA_DB=/var/data/ima.sqlite
EXPOSE 10000
CMD ["node", "server/main.mjs"]
