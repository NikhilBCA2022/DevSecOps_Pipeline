const app = require('./app');
const config = require('./config');
const { prisma } = require('./db');

const server = app.listen(config.port, () => {
  console.log(`product-service listening on port ${config.port}`);
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
