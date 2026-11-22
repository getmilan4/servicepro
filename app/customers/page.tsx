import { requireUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import WhimCard from "./WhimCard";

export default async function CustomersPage() {
  const user = await requireUser();

  if (!["ADMIN", "EMPLOYEE"].includes(user.role)) {
    redirect("/dashboard");
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Customers</h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage customer accounts, loyalty rewards, and support requests.
        </p>
      </div>

      {/* Cards Grid — ready for future cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6 items-start">
        <WhimCard />
        {/* Future cards can be added here */}
      </div>
    </div>
  );
}