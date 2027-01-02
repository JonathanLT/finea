// `npm run backup:check [file]`: restores a copy apart, the latest by default, and says if it is whole.
import path from "node:path";
import "./lib/prisma.js"; // Loads .env.
import { latestCopy } from "./modules/backups/backups.service.js";
import { checkRestore } from "./modules/backups/restore-check.service.js";

const [name] = process.argv.slice(2);
const file = name ? path.resolve(name) : (await latestCopy())?.file;
if (!file) {
  console.error("Aucune sauvegarde à essayer.");
  process.exit(1);
}
const { ok, copy, reason } = await checkRestore(file);
console.log(ok ? `Restauration réussie : ${copy}` : `Restauration ratée : ${copy}\n${reason}`);
process.exit(ok ? 0 : 1);
