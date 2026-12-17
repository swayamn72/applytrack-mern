const env = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');

connectDB(env.mongoUri)
  .then(() => {
    app.listen(env.port, () => console.log(`API listening on http://localhost:${env.port}`));
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
