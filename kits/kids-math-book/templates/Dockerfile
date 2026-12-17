FROM node:20-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server.js ./server.js
COPY lib ./lib
COPY public ./public
COPY tests ./tests
RUN node tests/boot_check.js
EXPOSE 3000
USER node
CMD ["node", "server.js"]
