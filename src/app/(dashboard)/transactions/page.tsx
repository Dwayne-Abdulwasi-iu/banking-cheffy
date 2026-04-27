"use client";

import { useEffect, useState, Suspense, useCallback } from "react";
import Link from "next/link";
import {
  ArrowUpRight, ArrowDownLeft, Search, Download, RefreshCw, ChevronLeft, ChevronRight,
} from "lucide-react";
import { formatCurrency, formatDateTime, getStatusBadgeColor } from "@/lib/utils";
import { cn } from "@/lib/utils";

const TX_TYPES = ["ALL", "DEPOSIT", "CREDIT", "WITHDRAWAL", "TRANSFER", "BILL_PAYMENT", "LOAN_PAYMENT", "FEE", "INTEREST", "REFUND"];
const TX_STATUS = ["ALL", "PENDING", "COMPLETED", "FAILED", "REVERSED"];

function TransactionsContent() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState(() => {
    if (typeof window === "undefined") return { search: "", type: "ALL", status: "ALL", accountId: "", from: "", to: "" };
    try {
      const sp = new URLSearchParams(window.location.search);
      return { search: "", type: "ALL", status: "ALL", accountId: sp.get("account") || "", from: "", to: "" };
    } catch {
      return { search: "", type: "ALL", status: "ALL", accountId: "", from: "", to: "" };
    }
  });
  const pageSize = 20;

  const loadTransactions = useCallback(async () => {
    setIsLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
      ...(filters.type !== "ALL" && { type: filters.type }),
      ...(filters.status !== "ALL" && { status: filters.status }),
      ...(filters.accountId && { accountId: filters.accountId }),
      ...(filters.search && { search: filters.search }),
      ...(filters.from && { from: filters.from }),
      ...(filters.to && { to: filters.to }),
    });
    const res = await fetch(`/api/transactions?${params}`);
    const data = await res.json();
    setTransactions(data.transactions || []);
    setTotal(data.pagination?.total || data.total || 0);
    setIsLoading(false);
  }, [filters, page, pageSize]);

  useEffect(() => {
    fetch("/api/accounts").then(r => r.json()).then(d => setAccounts(Array.isArray(d) ? d : []));
  }, []);

  // `filters.accountId` initialized from URL during state initialization above

  useEffect(() => {
    const t = setTimeout(() => loadTransactions(), 0);
    return () => clearTimeout(t);
  }, [page, filters, loadTransactions]);

  // Auto-refresh transactions every 5 seconds to catch admin approvals/declines
  useEffect(() => {
    const interval = setInterval(() => {
      loadTransactions();
    }, 5000);
    return () => clearInterval(interval);
  }, [loadTransactions]);

  const exportCSV = () => {
    const rows = [
      ["Date", "Description", "Type", "Amount", "Status", "Reference"],
      ...transactions.map(tx => [
        formatDateTime(tx.createdAt),
        tx.description,
        tx.type,
        tx.amount,
        tx.status,
        tx.reference,
      ]),
    ];
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "transactions.csv"; a.click();
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="max-w-6xl mx-auto space-y-4 px-3 sm:px-0 py-4 sm:py-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Transaction History</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">{total} total transactions</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => loadTransactions()} disabled={isLoading} className="flex items-center gap-1 sm:gap-2 border border-gray-300 text-gray-700 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-medium hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={cn("h-3.5 w-3.5 sm:h-4 sm:w-4", isLoading && "animate-spin")} /> <span className="hidden sm:inline">Refresh</span>
          </button>
          <button onClick={exportCSV} className="flex items-center gap-1 sm:gap-2 border border-gray-300 text-gray-700 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-medium hover:bg-gray-50">
            <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-100 rounded-lg sm:rounded-2xl p-3 sm:p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 mb-2 sm:mb-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 sm:h-4 sm:w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search..."
              value={filters.search}
              onChange={(e) => { setFilters(f => ({ ...f, search: e.target.value })); setPage(1); }}
              className="w-full pl-8 pr-3 py-2 sm:py-2.5 border border-gray-200 rounded-lg sm:rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Account */}
          <select
            value={filters.accountId}
            onChange={(e) => { setFilters(f => ({ ...f, accountId: e.target.value })); setPage(1); }}
            className="w-full px-2.5 sm:px-3 py-2 sm:py-2.5 border border-gray-200 rounded-lg sm:rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            aria-label="Filter by account"
          >
            <option value="">All Accounts</option>
            {accounts.map((a: any) => <option key={a.id} value={a.id}>{a.accountName}</option>)}
          </select>

          {/* Type */}
          <select
            value={filters.type}
            onChange={(e) => { setFilters(f => ({ ...f, type: e.target.value })); setPage(1); }}
            className="w-full px-2.5 sm:px-3 py-2 sm:py-2.5 border border-gray-200 rounded-lg sm:rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            aria-label="Filter by transaction type"
          >
            {TX_TYPES.map(t => <option key={t} value={t}>{t === "ALL" ? "All Types" : t.replace("_", " ")}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
          {/* Status */}
          <select
            value={filters.status}
            onChange={(e) => { setFilters(f => ({ ...f, status: e.target.value })); setPage(1); }}
            className="w-full px-2.5 sm:px-3 py-2 sm:py-2.5 border border-gray-200 rounded-lg sm:rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            aria-label="Filter by transaction status"
          >
            {TX_STATUS.map(s => <option key={s} value={s}>{s === "ALL" ? "All Statuses" : s}</option>)}
          </select>

          {/* Date Range */}
          <div>
            <label htmlFor="fromDate" className="sr-only">From Date</label>
            <input id="fromDate" type="date" value={filters.from} onChange={(e) => { setFilters(f => ({ ...f, from: e.target.value })); setPage(1); }}
              className="w-full px-2.5 sm:px-3 py-2 sm:py-2.5 border border-gray-200 rounded-lg sm:rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label htmlFor="toDate" className="sr-only">To Date</label>
            <input id="toDate" type="date" value={filters.to} onChange={(e) => { setFilters(f => ({ ...f, to: e.target.value })); setPage(1); }}
              className="w-full px-2.5 sm:px-3 py-2 sm:py-2.5 border border-gray-200 rounded-lg sm:rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white border border-gray-100 rounded-lg sm:rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="p-4 sm:p-8 space-y-3 sm:space-y-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-12 sm:h-16 bg-gray-100 rounded-lg sm:rounded-xl animate-pulse" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-12 sm:py-16 text-center text-gray-400 px-4">
            <RefreshCw className="h-12 sm:h-16 w-12 sm:w-16 mx-auto mb-3 sm:mb-4 opacity-20" />
            <p className="font-medium text-gray-500 text-sm sm:text-base">No transactions found</p>
            <p className="text-xs sm:text-sm mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <>
            {/* Table Header - Hidden on Mobile */}
            <div className="hidden sm:grid grid-cols-12 gap-4 px-4 sm:px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <div className="col-span-1" />
              <div className="col-span-4">Description</div>
              <div className="col-span-2">Type</div>
              <div className="col-span-2">Date</div>
              <div className="col-span-1">Status</div>
              <div className="col-span-2 text-right">Amount</div>
            </div>

            {/* Mobile Card View / Desktop Table View */}
            {transactions.map((tx) => {
              const txType = String(tx.type || "").toUpperCase();
              const isCredit = ["DEPOSIT", "INTEREST", "REFUND", "CREDIT"].includes(txType);
              
              return (
                <Link
                  key={tx.id}
                  href={`/transactions/${tx.id}`}
                  className="block sm:grid sm:grid-cols-12 sm:gap-4 px-3 sm:px-6 py-3 sm:py-4 border-b border-gray-50 hover:bg-gray-50 transition-colors last:border-0"
                >
                  {/* Mobile Layout */}
                  <div className="sm:hidden flex items-start gap-3">
                    <div className={cn("w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5", isCredit ? "bg-green-100" : "bg-red-100")}>
                      {isCredit ? <ArrowDownLeft className="h-3.5 w-3.5 text-green-600" /> : <ArrowUpRight className="h-3.5 w-3.5 text-red-600" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p className="font-medium text-gray-900 text-xs sm:text-sm truncate">{tx.description}</p>
                        <p className={cn("font-semibold text-xs whitespace-nowrap flex-shrink-0", isCredit ? "text-green-600" : "text-red-600")}>
                          {tx.amount ? `${isCredit ? "+" : "-"}${formatCurrency(tx.amount)}` : "N/A"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-medium">
                          {tx.type.replace(/_/g, " ")}
                        </span>
                        <span className={cn("text-xs px-1.5 py-0.5 rounded font-medium", getStatusBadgeColor(tx.status))}>
                          {tx.status}
                        </span>
                        <p className="text-gray-400 text-xs ml-auto">{formatDateTime(tx.createdAt)}</p>
                      </div>
                      <p className="text-gray-400 text-xs font-mono mt-1 truncate">{tx.reference}</p>
                    </div>
                  </div>

                  {/* Desktop Layout */}
                  <div className="hidden sm:col-span-1 sm:flex sm:items-center">
                    <div className={cn("w-9 h-9 rounded-full flex items-center justify-center", isCredit ? "bg-green-100" : "bg-red-100")}>
                      {isCredit ? <ArrowDownLeft className="h-4 w-4 text-green-600" /> : <ArrowUpRight className="h-4 w-4 text-red-600" />}
                    </div>
                  </div>
                  <div className="hidden sm:col-span-4 sm:block">
                    <p className="font-medium text-gray-900 text-sm truncate">{tx.description}</p>
                    <p className="text-gray-400 text-xs font-mono">{tx.reference}</p>
                  </div>
                  <div className="hidden sm:col-span-2 sm:block">
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-medium">
                      {tx.type.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="hidden sm:col-span-2 sm:block">
                    <p className="text-sm text-gray-500">{formatDateTime(tx.createdAt)}</p>
                  </div>
                  <div className="hidden sm:col-span-1 sm:block">
                    <span className={cn("text-xs px-2 py-0.5 rounded font-medium", getStatusBadgeColor(tx.status))}>
                      {tx.status}
                    </span>
                  </div>
                  <div className="hidden sm:col-span-2 sm:block sm:text-right">
                    <p className={cn("font-semibold text-sm", isCredit ? "text-green-600" : "text-red-600")}>
                      {tx.amount ? `${isCredit ? "+" : "-"}${formatCurrency(tx.amount)}` : "—"}
                    </p>
                  </div>
                </Link>
              );
            })}
          </>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-3 sm:px-0">
          <p className="text-xs sm:text-sm text-gray-500 text-center sm:text-left">Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}</p>
          <div className="flex items-center justify-center sm:justify-end gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="p-1.5 sm:p-2 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
              aria-label="Previous page">
              <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
            <span className="text-xs sm:text-sm font-medium px-2 sm:px-3 whitespace-nowrap">Page {page} of {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="p-1.5 sm:p-2 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
              aria-label="Next page">
              <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense>
      <TransactionsContent />
    </Suspense>
  );
}
