import nodemailer from "nodemailer";
import type { RefundRequestDocument } from "./nosql";

export async function sendManagerRefundEmail(ticket: RefundRequestDocument) {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;

  if (!host || !user || !pass) {
    throw new Error("SMTP configuration is missing.");
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"Whimstack Portal" <${from}>`,
    to: ticket.managerEmail,
    replyTo: ticket.requestedBy.email,
    subject: `[Refund Request ${ticket.ticketId}] Customer: ${ticket.customerIdentifier}`,
    text: [
      `A new WhimReward refund request has been raised via Whimstack.`,
      ``,
      `Ticket ID: ${ticket.ticketId}`,
      `Customer: ${ticket.customerIdentifier}`,
      `Transaction / Order Ref: ${ticket.transactionReference}`,
      `Requested Refund (Points/Amount): ${ticket.pointsOrAmount}`,
      `Reason: ${ticket.reason}`,
      ``,
      `Raised By: ${ticket.requestedBy.name} (${ticket.requestedBy.email} - ${ticket.requestedBy.role})`,
      `Submitted At: ${ticket.createdAt}`,
      `Status: ${ticket.status}`,
    ].join("\n"),
  });
}