import { getPool } from "@/lib/db";

export type RefundRequestDocument = {
  ticketId: string;
  customerIdentifier: string;
  transactionReference: string;
  pointsOrAmount: number;
  reason: string;
  status: "PENDING_MANAGER_APPROVAL";
  requestedBy: {
    userId: number;
    name: string;
    email: string;
    role: string;
  };
  managerEmail: string;
  emailSent: boolean;
  createdAt: string;
};

export async function saveRefundRequestDocument(doc: RefundRequestDocument) {
  const pool = await getPool();
  const connection = await pool.getConnection();

  try {
    const soda = connection.getSodaDatabase();
    const collection = await soda.createCollection("whim_refund_requests");
    const insertedDoc = await collection.insertOneAndGet(doc);
    return insertedDoc.key;
  } finally {
    await connection.close();
  }
}