// `npm run backup`: a copy at once, replacing the one of the day.
import "./lib/prisma.js"; // Loads .env.
import { backUp } from "./modules/backups/backups.service.js";

console.log(`Sauvegarde faite : ${await backUp()}`);
