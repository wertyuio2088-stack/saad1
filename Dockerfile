FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
# tsx (يشغّل السيرفر) موجود في devDependencies لذلك نثبّت الكل
RUN npm install --include=dev --no-audit --no-fund
COPY . .
RUN npm run build
EXPOSE 3000
ENV NODE_ENV=production \
    PORT=3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["npx", "tsx", "server.ts"]
