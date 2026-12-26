import { defineConfig } from "prisma/config";

// Prisma's own commands no longer read .env. Absent once installed: the settings come from Docker.
if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile();
  } catch {
    // `prisma generate`, which builds the image, needs no database.
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: process.env.DATABASE_URL }
});
