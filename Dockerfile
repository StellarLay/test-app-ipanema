FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/contracts/package.json packages/contracts/
RUN npm ci
COPY . .
RUN npm run build
CMD ["node", "apps/api/dist/main.js"]
