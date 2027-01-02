// Before each start in production: copies the database if this version changes it, then changes it.
import "./lib/env.js";
import { spawnSync } from "node:child_process";
import { backUpIfMigrating } from "./modules/backups/before-upgrade.js";

try {
  const copy = await backUpIfMigrating();
  if (copy) console.log(`Database copied before the upgrade: ${copy}`);
} catch (err) {
  console.error("The upgrade stops here, the database is unchanged. No copy could be made:", err);
  console.error("To go on without a copy: UPGRADE_WITHOUT_BACKUP=true");
  process.exit(1);
}
const { status } = spawnSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit" });
process.exit(status ?? 1);
