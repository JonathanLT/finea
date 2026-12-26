import "./lib/env.js";
import { createApp } from "./app.js";
import { backUpDaily } from "./modules/backups/backups.service.js";
import { sendDueNotifications } from "./modules/notifications/notifications.service.js";
import { registerProcessErrorHandlers } from "./modules/observability/process-error-handlers.js";

registerProcessErrorHandlers();

const port = Number(process.env.PORT ?? 3001);
const app = createApp();

const server = app.listen(port, () => {
  console.log(`Finéa backend listening on http://localhost:${port}`);
});

// An update stops the server: the requests under way are answered first.
process.on("SIGTERM", () => server.close(() => process.exit(0)));

if (process.env.NODE_ENV === "production" && !process.env.BACKUP_DIR) {
  console.warn("BACKUP_DIR is not set: nothing is backed up");
}

// Each email is sent once, and each day backed up once, whatever the number of runs: a restart is
// harmless.
function runDueTasks() {
  backUpDaily().catch((err) => {
    console.error("Failed to back up:", err);
  });
  sendDueNotifications().catch((err) => {
    console.error("Failed to send notifications:", err);
  });
}
runDueTasks();
setInterval(runDueTasks, 60 * 60 * 1000);
