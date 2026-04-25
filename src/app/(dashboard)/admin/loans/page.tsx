"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle, XCircle, Clock } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function AdminLoansPage() {
  const [loans, setLoans] = useState<any[]>([]);
  const [filter, setFilter] = useState("PENDING");
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    const res = await fetch(`/api/admin/loans?status=${filter}`);
    const data = await res.json();
    setLoans(data.loans || []);
    setIsLoading(false);
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const updateLoan = async (loanId: string, action: "approve" | "reject") => {
    const res = await fetch("/api/admin/loans", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ loanId, action }),
    });
    if (res.ok) { toast.success(`Loan ${action === "approve" ? "approved" : "rejected"}`); load(); }
    else toast.error("Failed to update loan");
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin" className="text-gray-400 hover:text-gray-700"><ArrowLeft className="h-5 w-5" /></Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Loan Management</h1>
          <p className="text-gray-500 text-sm">Review and manage loan applications</p>
        </div>
      </div>

      <div className="flex gap-2">
        {["PENDING", "ACTIVE", "REJECTED", "PAID_OFF"].map(s => (
          <button key={s} onClick={() => setFilter(s)}
            className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all",
              filter === s ? "bg-blue-700 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50")}>
            {s.replace("_", " ")}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-32 bg-gray-100 rounded-2xl animate-pulse" />)}</div>
      ) : loans.length === 0 ? (
        <div className="bg-white border border-gray-100 rounded-2xl p-16 text-center text-gray-400">
          <Clock className="h-12 w-12 mx-auto mb-3 opacity-20" />
          <p>No {filter.toLowerCase()} loans</p>
        </div>
      ) : (
        <div className="space-y-4">
          {loans.map((loan: any) => (
            <div key={loan.id} className="bg-white border border-gray-100 rounded-2xl p-5">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <p className="font-semibold text-gray-900">{loan.loanType} Loan — {formatCurrency(loan.amount)}</p>
                  <p className="text-gray-500 text-sm mt-0.5">{loan.user?.firstName} {loan.user?.lastName} · {loan.user?.email}</p>
                  <p className="text-gray-400 text-xs mt-0.5">Applied: {formatDate(loan.createdAt)}</p>
                </div>
                <span className={cn("text-xs px-3 py-1 rounded-full font-semibold",
                  loan.status === "PENDING" ? "bg-yellow-100 text-yellow-700" :
                  loan.status === "ACTIVE" ? "bg-green-100 text-green-700" :
                  "bg-red-100 text-red-700")}>
                  {loan.status}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-4 text-sm mb-4">
                <div><p className="text-gray-400 text-xs">Term</p><p className="font-medium">{loan.termMonths} months</p></div>
                <div><p className="text-gray-400 text-xs">Rate</p><p className="font-medium">{(loan.interestRate * 100).toFixed(2)}%</p></div>
                <div><p className="text-gray-400 text-xs">Monthly</p><p className="font-medium">{formatCurrency(loan.monthlyPayment)}</p></div>
                <div><p className="text-gray-400 text-xs">Purpose</p><p className="font-medium truncate">{loan.purpose}</p></div>
              </div>

              {loan.status === "PENDING" && (
                <div className="flex gap-3">
                  <button onClick={() => updateLoan(loan.id, "approve")}
                    className="flex items-center gap-1.5 px-4 py-2 bg-green-100 text-green-700 hover:bg-green-200 rounded-lg text-sm font-medium">
                    <CheckCircle className="h-4 w-4" /> Approve
                  </button>
                  <button onClick={() => updateLoan(loan.id, "reject")}
                    className="flex items-center gap-1.5 px-4 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg text-sm font-medium">
                    <XCircle className="h-4 w-4" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
