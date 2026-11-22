"use client";

import { useState, useActionState } from "react";
import { UserPlus, Wallet, RotateCcw, Sparkles } from "lucide-react";
import {
  createWhimrewardCustomer,
  checkRewardBalance,
  raiseRefundRequest,
  type CustomerActionState,
} from "./actions";

type TabOption = "create" | "balance" | "refund";

const initialState: CustomerActionState = {
  success: false,
  message: "",
};

export default function WhimCard() {
  const [activeTab, setActiveTab] = useState<TabOption>("create");

  const [createState, createAction, isCreating] = useActionState(
    createWhimrewardCustomer,
    initialState
  );
  const [balanceState, balanceAction, isChecking] = useActionState(
    checkRewardBalance,
    initialState
  );
  const [refundState, refundAction, isRefunding] = useActionState(
    raiseRefundRequest,
    initialState
  );

  const tabs: { id: TabOption; label: string; icon: React.ReactNode }[] = [
    { id: "create", label: "Create Customer", icon: <UserPlus size={15} /> },
    { id: "balance", label: "Reward Balance", icon: <Wallet size={15} /> },
    { id: "refund", label: "Raise Refund", icon: <RotateCcw size={15} /> },
  ];

  return (
    <div className="bg-white rounded-2xl border border-gray-200 shadow-sm flex flex-col overflow-hidden">
      {/* Card Header */}
      <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-slate-900 text-white">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <Sparkles size={18} />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Whim</h2>
            <p className="text-xs text-slate-400">
              WhimReward customer &amp; loyalty operations
            </p>
          </div>
        </div>
      </div>

      {/* Option Selector Tabs */}
      <div className="grid grid-cols-3 border-b border-gray-200 bg-gray-50 p-1.5 gap-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-medium transition ${isActive
                ? "bg-white text-blue-600 shadow-sm border border-gray-200/80"
                : "text-gray-600 hover:text-slate-900 hover:bg-gray-100"
                }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Card Body */}
      <div className="p-6 flex-1">
        {/* OPTION 1: Create WhimReward Customer */}
        {activeTab === "create" && (
          <form action={createAction} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Customer Full Name
              </label>
              <input
                type="text"
                name="fullName"
                required
                placeholder="e.g. Milan Debnath"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="customer@example.com"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="phone"
                  required
                  inputMode="numeric"
                  pattern="\d{10}"
                  maxLength={10}
                  title="Please enter a valid 10-digit phone number"
                  placeholder="9876543210"
                  onInput={(e) => {
                    e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 10);
                  }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium py-2.5 rounded-lg transition"
            >
              {isCreating ? "Creating Customer..." : "Create WhimReward Customer"}
            </button>

            {createState.message && (
              <p
                role="status"
                className={`text-xs font-medium p-2.5 rounded-lg ${createState.success
                  ? "bg-green-50 text-green-700 border border-green-200"
                  : "bg-red-50 text-red-700 border border-red-200"
                  }`}
              >
                {createState.message}
              </p>
            )}
          </form>
        )}

        {/* OPTION 2: Check Reward Balance */}
        {activeTab === "balance" && (
          <form action={balanceAction} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Customer Email, Phone, or WhimReward ID
              </label>
              <input
                type="text"
                name="identifier"
                required
                placeholder="Enter email, phone, or customer ID"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
              />
            </div>

            <button
              type="submit"
              disabled={isChecking}
              className="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-medium py-2.5 rounded-lg transition"
            >
              {isChecking ? "Checking Balance..." : "Check Reward Balance"}
            </button>

            {balanceState.message && (
              <div
                role="status"
                className={`text-xs p-3 rounded-lg border ${balanceState.success
                  ? "bg-blue-50/60 border-blue-200 text-slate-800"
                  : "bg-red-50 border-red-200 text-red-700 font-medium"
                  }`}
              >
                {balanceState.success && balanceState.data ? (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center border-b border-blue-100 pb-1.5">
                      <span className="text-gray-500">Customer</span>
                      <span className="font-semibold">
                        {String(balanceState.data.customerName)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-500">Available Points</span>
                      <span className="text-base font-bold text-blue-600">
                        {Number(balanceState.data.pointsBalance).toLocaleString("en-IN")} pts
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-500">Tier</span>
                      <span className="font-medium">
                        {String(balanceState.data.tier)}
                      </span>
                    </div>
                  </div>
                ) : (
                  balanceState.message
                )}
              </div>
            )}
          </form>
        )}

        {/* OPTION 3: Raise Refund Request (Email Manager + Save to NoSQL) */}
        {activeTab === "refund" && (
          <form action={refundAction} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Customer Email or Whim ID
              </label>
              <input
                type="text"
                name="identifier"
                required
                placeholder="customer@example.com or Whim ID"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Transaction / Order Ref
                </label>
                <input
                  type="text"
                  name="transactionId"
                  required
                  placeholder="TXN-102938"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Refund Points / Amount
                </label>
                <input
                  type="number"
                  name="amount"
                  required
                  min="1"
                  step="1"
                  placeholder="e.g. 250"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Manager Email
              </label>
              <input
                type="email"
                name="managerEmail"
                required
                placeholder="manager@company.com"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Reason for Refund
              </label>
              <textarea
                name="reason"
                required
                rows={2}
                placeholder="Describe why the customer is requesting a refund..."
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
              />
            </div>

            <button
              type="submit"
              disabled={isRefunding}
              className="w-full bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-sm font-medium py-2.5 rounded-lg transition"
            >
              {isRefunding ? "Submitting & Emailing Manager..." : "Raise Refund Request"}
            </button>

            {refundState.message && (
              <p
                role="status"
                className={`text-xs font-medium p-2.5 rounded-lg ${refundState.success
                  ? "bg-green-50 text-green-700 border border-green-200"
                  : "bg-red-50 text-red-700 border border-red-200"
                  }`}
              >
                {refundState.message}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}