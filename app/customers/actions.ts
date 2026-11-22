"use server";

import { requireUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { saveRefundRequestDocument } from "@/lib/nosql";
import { sendManagerRefundEmail } from "@/lib/mailer";
import { redirect } from "next/navigation";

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
      body: JSON.stringify({ name, email }),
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
export async function raiseRefundRequest(
  _prevState: CustomerActionState,
  formData: FormData
): Promise<CustomerActionState> {
  const staff = await requireStaff();

  const customerIdentifier = String(formData.get("identifier") ?? "").trim();
  const transactionReference = String(formData.get("transactionId") ?? "").trim();
  const pointsOrAmount = Number(formData.get("amount"));
  const reason = String(formData.get("reason") ?? "").trim();
  const managerEmail =
    String(formData.get("managerEmail") ?? "").trim().toLowerCase() ||
    process.env.REFUND_MANAGER_EMAIL ||
    "";

  if (
    !customerIdentifier ||
    !transactionReference ||
    !reason ||
    !managerEmail ||
    !Number.isFinite(pointsOrAmount) ||
    pointsOrAmount <= 0
  ) {
    return {
      success: false,
      message: "Please fill in all fields, including a valid manager email and refund amount.",
    };
  }

  const ticketId = `RFD-${Date.now().toString(36).toUpperCase()}`;

  const ticketDoc = {
    ticketId,
    customerIdentifier,
    transactionReference,
    pointsOrAmount,
    reason,
    status: "PENDING_MANAGER_APPROVAL" as const,
    requestedBy: {
      userId: staff.id,
      name: staff.name,
      email: staff.email,
      role: staff.role,
    },
    managerEmail,
    emailSent: false,
    createdAt: new Date().toISOString(),
  };

  try {
    // 1. Send email notification to the manager
    await sendManagerRefundEmail(ticketDoc);
    ticketDoc.emailSent = true;

    // 2. Store the refund request document in NoSQL (Oracle SODA)
    await saveRefundRequestDocument(ticketDoc);

    return {
      success: true,
      message: `Refund request ${ticketId} saved and emailed to ${managerEmail}.`,
    };
  } catch (error) {
    console.error("RAISE REFUND REQUEST ERROR:", error);
    return {
      success: false,
      message: "Unable to process refund request. Check SMTP or database configuration.",
    };
  }
}