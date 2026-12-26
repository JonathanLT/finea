import nodemailer from "nodemailer";
import { renderEmail, type Email } from "./emailLayout.js";

export interface EmailSender {
  send(to: string, email: Email): Promise<void>;
}

export class SmtpEmailSender implements EmailSender {
  private transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_PORT === "465",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
    // The password must never travel in the clear; a local catcher has none.
    requireTLS: process.env.NODE_ENV === "production" && Boolean(process.env.SMTP_USER),
    // Someone may be waiting for the answer: by default, an unreachable server takes 2 minutes.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000
  });

  async send(to: string, email: Email): Promise<void> {
    await this.transport.sendMail({
      from: process.env.SMTP_FROM ?? "Finéa <no-reply@finea.app>",
      to,
      ...renderEmail(email)
    });
  }
}

export const emailSender: EmailSender = new SmtpEmailSender();
