// The demo accounts' fake googleId is public: never create these on a shared database.
const { hostname } = new URL(process.env.DATABASE_URL!);
if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname)) {
  throw new Error(`Refusing to seed demo accounts on "${hostname}": not a local database`);
}
