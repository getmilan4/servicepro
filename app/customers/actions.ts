"use server";

import { requireUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { saveRefundRequestDocument } from "@/lib/nosql";
import { sendManagerRefundEmail } from "@/lib/email";
import { redirect } from "next/navigation";
import crypto from "node:crypto";



export type CustomerActionState = {
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
};

async function requireStaff() {
  const user = await requireUser();
  if (!["ADMIN", "EMPLOYEE"].includes(user.role)) {
    redirect("/dashboard");
  }
  return user;
}

function getWhimRewardConfig() {
  const apiUrl = process.env.WHIMREWARD_API_URL?.replace(/\/+$/, "");
  const apiSecret = process.env.WHIMREWARD_API_SECRET;
  if (!apiUrl || !apiSecret) {
    throw new Error("WhimReward API configuration is missing.");
  }
  return { apiUrl, apiSecret };
}

/**
 * 1. Create a WhimReward Customer
 */
export async function createWhimrewardCustomer(
  _prevState: CustomerActionState,
  formData: FormData
): Promise<CustomerActionState> {
  await requireStaff();

  const name = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!name || !email) {
    return { success: false, message: "Full name and email are required." };
  }

  const phone = String(formData.get("phone") ?? "").trim();

  if (!/^\d{10}$/.test(phone)) {
    return {
      success: false,
      message: "Phone number must be exactly 10 digits.",
    };
  }

  try {
    const { apiUrl, apiSecret } = getWhimRewardConfig();

    const response = await fetch(`${apiUrl}/integration/profiles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiSecret,
      },
      body: JSON.stringify({ name, email, phone }),
      cache: "no-store",
    });

    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.customer?.id) {
      return {
        success: false,
        message: result?.error || "Failed to create customer profile in WhimReward.",
      };
    }

    const whimCustomer = result.customer;
    const displayId = whimCustomer.whim_id || whimCustomer.id;

    return {
      success: true,
      message: result.created
        ? `WhimReward customer created (Whim ID: ${displayId}).`
        : `Existing WhimReward profile linked (Whim ID: ${displayId}).`,
    };
  } catch (error) {
    console.error("CREATE WHIMREWARD CUSTOMER ERROR:", error);
    return {
      success: false,
      message: "Unable to connect to WhimReward. Please try again.",
    };
  }
}

/**
 * 2. View Reward Balance for a Customer
 */
export async function checkRewardBalance(
  _prevState: CustomerActionState,
  formData: FormData
): Promise<CustomerActionState> {
  await requireStaff();

  const identifier = String(formData.get("identifier") ?? "").trim();

  if (!identifier) {
    return { success: false, message: "Please enter a customer email, Whim ID, or UUID." };
  }

  try {
    const { apiUrl, apiSecret } = getWhimRewardConfig();

    const response = await fetch(
      `${apiUrl}/integration/customers/balance?identifier=${encodeURIComponent(identifier)}`,
      {
        method: "GET",
        headers: {
          "x-api-key": apiSecret,
        },
        cache: "no-store",
      }
    );

    const result = await response.json().catch(() => null);

    if (!response.ok || !result?.customer) {
      return {
        success: false,
        message: result?.error || "Customer not found in WhimReward.",
      };
    }

    return {
      success: true,
      message: "Balance retrieved successfully.",
      data: {
        customerName: result.customer.name,
        email: result.customer.email ?? "—",
        whimId: result.customer.whim_id ?? result.customer.id,
        pointsBalance: Number(result.balance ?? 0),
      },
    };
  } catch (error) {
    console.error("CHECK REWARD BALANCE ERROR:", error);
    return {
      success: false,
      message: "Service unavailable while checking reward balance.",
    };
  }
}

/**
 * 3. Raise Refund Request -> Store in NoSQL DB & Email Manager
 */


const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function raiseRefundRequest(
  _prevState: CustomerActionState,
  formData: FormData
): Promise<CustomerActionState> {
  const staff = await requireStaff();

  const customerIdentifier = String(formData.get("identifier") ?? "").trim();
  const transactionReference = String(formData.get("transactionId") ?? "").trim();
  const rawAmount = String(formData.get("amount") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  const managerEmail = (
    String(formData.get("managerEmail") ?? "").trim() ||
    process.env.REFUND_MANAGER_EMAIL?.trim() ||
    ""
  ).toLowerCase();

  const pointsOrAmount = rawAmount ? Number(rawAmount) : NaN;

  if (
    !customerIdentifier ||
    !transactionReference ||
    !reason ||
    !EMAIL_REGEX.test(managerEmail) ||
    !Number.isFinite(pointsOrAmount) ||
    pointsOrAmount <= 0
  ) {
    return {
      success: false,
      message:
        "Please fill in all fields with a valid manager email and positive refund amount.",
    };
  }

  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  const ticketId = `RFD-${Date.now().toString(36).toUpperCase()}-${suffix}`;

  const ticketDoc = {
    ticketId,
    ticket_number: ticketId,
    customerIdentifier,
    transactionReference,
    pointsOrAmount,
    reason,
    status: "PENDING_MANAGER_APPROVAL" as const,
    requestedBy: {
      userId: String(staff.id),
      name: staff.name,
      email: staff.email,
      role: staff.role,
    },
    managerEmail,
    emailSent: false,
    createdAt: new Date().toISOString(),
  };

  // 1. Raise/save the ticket first—this is the primary operation
  try {
    await saveRefundRequestDocument(ticketDoc);
  } catch (error) {
    console.error("SAVE REFUND REQUEST ERROR:", error);
    return {
      success: false,
      message: "Unable to raise refund ticket. Please try again.",
    };
  }

  // 2. Attempt email notification independently; do not fail ticket creation if this errors
  try {
    await sendManagerRefundEmail(ticketDoc);
    return {
      success: true,
      message: `Refund ticket ${ticketId} raised and sent to ${managerEmail}.`,
    };
  } catch (error) {
    console.error("SEND REFUND EMAIL ERROR:", error);
    return {
      success: true,
      message: `Refund ticket ${ticketId} was raised, though email notification to ${managerEmail} could not be sent.`,
    };
  }
}