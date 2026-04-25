"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { formatCurrency, formatDateTime, getStatusBadgeColor } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default function AdminTransactionsPage() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setIsLoading(true);
    const res = await fetch(`/api/admin/transactions?page=${page}`);
    const data = await res.json();
    setTransactions(data.transactions || []);
    setTotal(data.total || 0);
    setIsLoading(false);
  }, [page]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin" className="text-gray-400 hover:text-gray-700"><ArrowLeft className="h-5 w-5" /></Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">All Transactions</h1>
          <p className="text-gray-500 text-sm">{total.toLocaleString()} total transactions</p>
        </div>
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
        <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
          <div className="col-span-1" />
          <div className="col-span-3">User / Description</div>
          <div className="col-span-2">Type</div>
          <div className="col-span-2">Date</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2 text-right">Amount</div>
        </div>

        {isLoading ? (
          <div className="p-6 space-y-3">{[...Array(8)].map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}</div>
        ) : transactions.map((tx: any) => {
          const isCredit = ["DEPOSIT", "INTEREST", "REFUND"].includes(tx.type);
          return (
            <div key={tx.id} className="grid grid-cols-12 gap-4 px-6 py-4 items-center border-b border-gray-50 last:border-0 hover:bg-gray-50">
              <div className="col-span-1">
                <div className={cn("w-9 h-9 rounded-full flex items-center justify-center", isCredit ? "bg-green-100" : "bg-red-100")}>
                  {isCredit ? <ArrowDownLeft className="h-4 w-4 text-green-600" /> : <ArrowUpRight className="h-4 w-4 text-red-600" />}
                </div>
              </div>
              <div className="col-span-3">
                <p className="font-medium text-gray-900 text-sm truncate">{tx.description}</p>
                <p className="text-gray-400 text-xs">{tx.fromAccount?.user?.email || tx.toAccount?.user?.email || "—"}</p>
              </div>
              <div className="col-span-2">
                <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">{tx.type.replace(/_/g, " ")}</span>
              </div>
              <div className="col-span-2 text-sm text-gray-500">{formatDateTime(tx.createdAt)}</div>
              <div className="col-span-2">
                <span className={cn("text-xs px-2 py-0.5 rounded font-medium", getStatusBadgeColor(tx.status))}>{tx.status}</span>
              </div>
              <div className={cn("col-span-2 text-right font-semibold text-sm", isCredit ? "text-green-600" : "text-red-600")}>
                {isCredit ? "+" : "-"}{formatCurrency(tx.amount)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">Page {page} of {Math.ceil(total / 20)}</p>
        <div className="flex gap-2">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm disabled:opacity-40">Prev</button>
          <button onClick={() => setPage(p => p + 1)} disabled={transactions.length < 20}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm disabled:opacity-40">Next</button>
        </div>
      </div>
    </div>
  );
}
