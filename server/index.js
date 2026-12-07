import app from './app.js';
import { ensureDatabase, getDbMode } from './db.js';

const PORT = Number(process.env.PORT || 5000);

ensureDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Crafty server running on http://localhost:${PORT} (DB: ${getDbMode()})`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize Crafty database:', err);
    process.exit(1);
  });
