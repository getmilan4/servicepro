import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: Number(process.env.SMTP_PORT) === 465, // true for 465, false for 587
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendManagerRefundEmail(ticketDoc: {
  ticketId: string;
  customerIdentifier: string;
  transactionReference: string;
  pointsOrAmount: number;
  reason: string;
  managerEmail: string;
  requestedBy: { name: string; email: string };
}) {
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: ticketDoc.managerEmail,
    subject: `Refund Approval Needed: ${ticketDoc.ticketId}`,
    text: [
      `Ticket ID: ${ticketDoc.ticketId}`,
      `Customer: ${ticketDoc.customerIdentifier}`,
      `Transaction: ${ticketDoc.transactionReference}`,
      `Amount / Points: ${ticketDoc.pointsOrAmount}`,
      `Reason: ${ticketDoc.reason}`,
      `Requested By: ${ticketDoc.requestedBy.name} (${ticketDoc.requestedBy.email})`,
    ].join("\n"),
  });
}