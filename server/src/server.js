const env = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');

async function main() {
  await connectDB(env.mongoUri);
  console.log('MongoDB connected');
  const server = createApp().listen(env.port, () => console.log(`CloudOps Desk API listening on :${env.port} (${env.nodeEnv})`));
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(`Failed to start: ${err.message}`);
  process.exit(1);
});
