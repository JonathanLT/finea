/** Lets a Google account open the demo household, as an admin: `npm run demo -- you@gmail.com`. */
import { prisma } from "../src/lib/prisma.js";
import "./local-only.js";

const email = process.argv[2];
if (!email) throw new Error("Usage: npm run demo -- <your Google address>");

const demo = await prisma.foyerMembership.findFirst({
  where: { user: { googleId: "demo-admin" } }
});
if (!demo) throw new Error("There is no demo household yet: run `npm run seed` first");

// An account that never signed in is linked to Google at its first sign-in (010 FR-005a).
const user = await prisma.user.upsert({ where: { email }, update: {}, create: { email } });
const key = { foyerId: demo.foyerId, userId: user.id };
await prisma.foyerMembership.upsert({
  where: { userId_foyerId: key },
  update: { role: "admin" },
  create: { ...key, role: "admin" }
});

await prisma.$disconnect();
