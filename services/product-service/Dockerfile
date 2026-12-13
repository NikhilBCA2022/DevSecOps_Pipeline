FROM node:22-slim
# Prisma's query engine needs OpenSSL
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npx prisma generate
ENV NODE_ENV=production
USER node
EXPOSE 4002
CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
