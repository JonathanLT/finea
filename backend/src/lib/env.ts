// Loads .env, which only exists on a development machine. Several modules read their settings as soon as
// they are imported: an entry point imports this one before all the others.
if (!process.env.DATABASE_URL) process.loadEnvFile();
