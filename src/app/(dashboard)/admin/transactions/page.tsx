"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { formatCurrency, formatDateTime, getStatusBadgeColor, getTransactionSign } from "@/lib/utils";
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
    <div className="max-w-6xl mx-auto space-y-4 px-4 md:px-0 md:space-y-6">
      <div className="flex items-center gap-2 md:gap-3">
        <Link href="/admin" className="text-gray-400 hover:text-gray-700 flex-shrink-0"><ArrowLeft className="h-5 w-5" /></Link>
        <div className="min-w-0">
          <h1 className="text-xl md:text-2xl font-bold text-gray-900 truncate">All Transactions</h1>
          <p className="text-gray-500 text-xs md:text-sm">{total.toLocaleString()} total</p>
        </div>
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">

        {/* Desktop Header */}
        <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
          <div className="col-span-1" />
          <div className="col-span-3">User / Description</div>
          <div className="col-span-2">Type</div>
          <div className="col-span-2">Date</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2 text-right">Amount</div>
        </div>

        {isLoading ? (
          <div className="p-4 md:p-6 space-y-3">
            {[...Array(8)].map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}
          </div>
        ) : transactions.length > 0 ? (
          <>
            {/* Desktop View */}
            <div className="hidden md:block">
              {transactions.map((tx: any) => {
                let sign = getTransactionSign(tx.type, tx.fromAccountId, []);
                if (tx.type === "TRANSFER" && tx.status === "COMPLETED") {
                  sign = "-";
                }
                const isCredit = sign === "+";
                return (
                  <Link
                    key={tx.id}
                    href={`/transactions/${tx.id}`}
                    className="grid grid-cols-12 gap-4 px-6 py-4 items-center border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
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
                  </Link>
                );
              })}
            </div>

            {/* Mobile View */}
            <div className="md:hidden space-y-3 p-4">
              {transactions.map((tx: any) => {
                let sign = getTransactionSign(tx.type, tx.fromAccountId, []);
                if (tx.type === "TRANSFER" && tx.status === "COMPLETED") {
                  sign = "-";
                }
                const isCredit = sign === "+";
                return (
                  <div key={tx.id} className="bg-gray-50 rounded-lg p-4 border border-gray-100">
                    <div className="flex items-start gap-3 mb-3">
                      <div className={cn("w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0", isCredit ? "bg-green-100" : "bg-red-100")}>
                        {isCredit ? <ArrowDownLeft className="h-4 w-4 text-green-600" /> : <ArrowUpRight className="h-4 w-4 text-red-600" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 text-sm truncate">{tx.description}</p>
                        <p className="text-gray-400 text-xs truncate">{tx.fromAccount?.user?.email || tx.toAccount?.user?.email || "—"}</p>
                      </div>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-gray-500">Type:</span>
                        <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded">{tx.type.replace(/_/g, " ")}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Date:</span>
                        <span className="text-gray-600">{formatDateTime(tx.createdAt)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Status:</span>
                        <span className={cn("px-2 py-0.5 rounded font-medium", getStatusBadgeColor(tx.status))}>{tx.status}</span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-gray-200">
                        <span className="text-gray-500">Amount:</span>
                        <span className={cn("font-semibold", isCredit ? "text-green-600" : "text-red-600")}> 
                          {isCredit ? "+" : "-"}{formatCurrency(tx.amount)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-gray-500">No transactions found</div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <p className="text-xs md:text-sm text-gray-500">Page {page} of {Math.ceil(total / 20)}</p>
        <div className="flex gap-2 w-full sm:w-auto">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="flex-1 sm:flex-none px-3 py-1.5 border border-gray-200 rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50">Prev</button>
          <button onClick={() => setPage(p => p + 1)} disabled={transactions.length < 20}
            className="flex-1 sm:flex-none px-3 py-1.5 border border-gray-200 rounded-lg text-sm disabled:opacity-40 hover:bg-gray-50">Next</button>
        </div>
      </div>
    </div>
  );
}
