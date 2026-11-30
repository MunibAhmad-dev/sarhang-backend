// Local entry point: `npm start` (http://localhost:4000).
// On Vercel this file may be loaded too; it then just exports the app and never listens or exits.
require('dotenv').config({ quiet: true });
const app = require('./app');
const { connectDB } = require('./db');

module.exports = app;

async function start() {
  const PORT = process.env.PORT || 4000;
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
  app.listen(PORT, () => console.log(`Sarhang API running on http://localhost:${PORT}`));
}

// Only start a server when run directly (node src/server.js), never when imported by Vercel
if (require.main === module && !process.env.VERCEL) {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
