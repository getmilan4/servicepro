import crypto from "node:crypto";
import oracledb from "oracledb";
import { getPool } from "@/lib/db"; // adjust path to match your pool file

export type RefundTicketDoc = {
  ticketId: string;
  ticket_number: string;
  customerIdentifier: string;
  transactionReference: string;
  pointsOrAmount: number;
  reason: string;
  status: string;
  requestedBy: {
    userId: string;
    name: string;
    email: string;
    role: string;
  };
  managerEmail: string;
  emailSent: boolean;
  createdAt: string;
  [key: string]: unknown;
};
function computeVersion(jsonString: string): string {
  return crypto.createHash("sha256").update(jsonString).digest("hex").slice(0, 16);
}

export async function saveRefundRequestDocument(doc: RefundTicketDoc): Promise<string> {
  const normalizedDoc: RefundTicketDoc = {
    ...doc,
    ticket_number: doc.ticket_number || doc.ticketId,
  };

  const jsonStr = JSON.stringify(normalizedDoc);
  const jsonBuf = Buffer.from(jsonStr, "utf8");
  const version = computeVersion(jsonStr);

  const pool = await getPool();
  const conn = await pool.getConnection();

  try {
    await conn.execute(
      `INSERT INTO "ADMIN"."TICKETS" ("ID", "VERSION", "JSON_DOCUMENT")
       VALUES (:id, :version, :jsonDoc)`,
      {
        id: normalizedDoc.ticketId,
        version,
        jsonDoc: { val: jsonBuf, type: oracledb.BLOB },
      },
      { autoCommit: true }
    );
    return normalizedDoc.ticketId;
  } finally {
    await conn.close();
  }
}

export async function updateRefundRequestDocument(
  ticketId: string,
  updates: Partial<RefundTicketDoc>
): Promise<void> {
  const pool = await getPool();
  const conn = await pool.getConnection();

  try {
    const result = await conn.execute<{ JSON_DOCUMENT?: Buffer | null }>(
      `SELECT "JSON_DOCUMENT" FROM "ADMIN"."TICKETS" WHERE "ID" = :id`,
      { id: ticketId },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );

    const row = result.rows?.[0];
    if (!row?.JSON_DOCUMENT) {
      return;
    }

    const currentDoc = JSON.parse(row.JSON_DOCUMENT.toString("utf8")) as RefundTicketDoc;
    const updatedDoc: RefundTicketDoc = {
      ...currentDoc,
      ...updates,
    };

    const updatedJsonStr = JSON.stringify(updatedDoc);
    const updatedBuf = Buffer.from(updatedJsonStr, "utf8");
    const nextVersion = computeVersion(updatedJsonStr);

    await conn.execute(
      `UPDATE "ADMIN"."TICKETS"
       SET "VERSION" = :version,
           "JSON_DOCUMENT" = :jsonDoc,
           "LAST_MODIFIED" = sys_extract_utc(SYSTIMESTAMP)
       WHERE "ID" = :id`,
      {
        id: ticketId,
        version: nextVersion,
        jsonDoc: { val: updatedBuf, type: oracledb.BLOB },
      },
      { autoCommit: true }
    );
  } finally {
    await conn.close();
  }
}