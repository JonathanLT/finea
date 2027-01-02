import "./lib/env.js";
import { createApp } from "./app.js";
import { backUpDaily, reportLateBackup } from "./modules/backups/backups.service.js";
import { checkRestoreWeekly } from "./modules/backups/restore-check.service.js";
import { isInvitationOnly } from "./modules/auth/sign-up.js";
import { forgetOldSends } from "./modules/invitations/invitation-limits.js";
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

if (isInvitationOnly()) {
  console.warn("SIGNUP_EMAILS is not set: only an invitation opens an account");
}

let backingUp = false;
/** One after the other, and never twice at once: they can last more than an hour. */
async function runBackups() {
  if (backingUp) return;
  backingUp = true;
  try {
    await backUpDaily();
    await reportLateBackup();
    await checkRestoreWeekly();
  } finally {
    backingUp = false;
  }
}

// Each email is sent once, and each day backed up once, whatever the number of runs: a restart is
// harmless.
function runDueTasks() {
  runBackups().catch((err) => {
    console.error("Failed to back up:", err);
  });
  forgetOldSends().catch((err) => {
    console.error("Failed to delete the old invitation sends:", err);
  });
  sendDueNotifications().catch((err) => {
    console.error("Failed to send notifications:", err);
  });
}
runDueTasks();
setInterval(runDueTasks, 60 * 60 * 1000);
