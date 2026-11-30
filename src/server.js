// Local / traditional hosting entry point: `npm start`
require('dotenv').config();
const { createApp } = require('./app');
const { connectDB } = require('./db');

const PORT = process.env.PORT || 4000;

async function start() {
  for (const name of ['MONGODB_URI', 'JWT_SECRET']) {
    if (!process.env[name]) {
      console.error(`Missing required environment variable: ${name}. Check your .env file.`);
      process.exit(1);
    }
  }
  if (process.env.JWT_SECRET.length < 32) {
    console.error('JWT_SECRET must be at least 32 characters long.');
    process.exit(1);
  }
  await connectDB();
  console.log('Connected to MongoDB.');
  createApp().listen(PORT, () => console.log(`Sarhang API running on http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
