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
    setTotal(data.total || 0);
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
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Transaction History</h1>
          <p className="text-sm text-gray-500 mt-1">{total} total transactions</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => loadTransactions()} disabled={isLoading} className="flex items-center gap-2 border border-gray-300 text-gray-700 px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} /> Refresh
          </button>
          <button onClick={exportCSV} className="flex items-center gap-2 border border-gray-300 text-gray-700 px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-50">
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-100 rounded-2xl p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search transactions..."
              value={filters.search}
              onChange={(e) => { setFilters(f => ({ ...f, search: e.target.value })); setPage(1); }}
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Account */}
          <select
            value={filters.accountId}
            onChange={(e) => { setFilters(f => ({ ...f, accountId: e.target.value })); setPage(1); }}
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            aria-label="Filter by account"
          >
            <option value="">All Accounts</option>
            {accounts.map((a: any) => <option key={a.id} value={a.id}>{a.accountName}</option>)}
          </select>

          {/* Type */}
          <select
            value={filters.type}
            onChange={(e) => { setFilters(f => ({ ...f, type: e.target.value })); setPage(1); }}
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            aria-label="Filter by transaction type"
          >
            {TX_TYPES.map(t => <option key={t} value={t}>{t === "ALL" ? "All Types" : t.replace("_", " ")}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Status */}
          <select
            value={filters.status}
            onChange={(e) => { setFilters(f => ({ ...f, status: e.target.value })); setPage(1); }}
            className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            aria-label="Filter by transaction status"
          >
            {TX_STATUS.map(s => <option key={s} value={s}>{s === "ALL" ? "All Statuses" : s}</option>)}
          </select>

          {/* Date Range */}
          <div>
            <label htmlFor="fromDate" className="sr-only">From Date</label>
            <input id="fromDate" type="date" value={filters.from} onChange={(e) => { setFilters(f => ({ ...f, from: e.target.value })); setPage(1); }}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label htmlFor="toDate" className="sr-only">To Date</label>
            <input id="toDate" type="date" value={filters.to} onChange={(e) => { setFilters(f => ({ ...f, to: e.target.value })); setPage(1); }}
              className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 space-y-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            <RefreshCw className="h-16 w-16 mx-auto mb-4 opacity-20" />
            <p className="font-medium text-gray-500">No transactions found</p>
            <p className="text-sm mt-1">Try adjusting your filters</p>
          </div>
        ) : (
          <>
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <div className="col-span-1" />
              <div className="col-span-4">Description</div>
              <div className="col-span-2">Type</div>
              <div className="col-span-2">Date</div>
              <div className="col-span-1">Status</div>
              <div className="col-span-2 text-right">Amount</div>
            </div>

            {transactions.map((tx) => {
              const txType = String(tx.type || "").toUpperCase();
              const isCredit = ["DEPOSIT", "INTEREST", "REFUND", "CREDIT"].includes(txType);
              return (
                <Link key={tx.id} href={`/transactions/${tx.id}`} className="grid grid-cols-12 gap-4 px-6 py-4 items-center border-b border-gray-50 hover:bg-gray-50 transition-colors last:border-0">
                  <div className="col-span-1">
                    <div className={cn("w-9 h-9 rounded-full flex items-center justify-center", isCredit ? "bg-green-100" : "bg-red-100")}>
                      {isCredit ? <ArrowDownLeft className="h-4 w-4 text-green-600" /> : <ArrowUpRight className="h-4 w-4 text-red-600" />}
                    </div>
                  </div>
                  <div className="col-span-4">
                    <p className="font-medium text-gray-900 text-sm truncate">{tx.description}</p>
                    <p className="text-gray-400 text-xs font-mono">{tx.reference}</p>
                  </div>
                  <div className="col-span-2">
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-medium">
                      {tx.type.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="col-span-2 text-sm text-gray-500">{formatDateTime(tx.createdAt)}</div>
                  <div className="col-span-1">
                    <span className={cn("text-xs px-2 py-0.5 rounded font-medium", getStatusBadgeColor(tx.status))}>
                      {tx.status}
                    </span>
                  </div>
                  <div className={cn("col-span-2 text-right font-semibold text-sm", isCredit ? "text-green-600" : "text-red-600")}>
                    {isCredit ? "+" : "-"}{formatCurrency(tx.amount)}
                  </div>
                </Link>
              );
            })}
          </>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}</p>
          <div className="flex items-center gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="p-2 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
              aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-medium px-3">Page {page} of {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="p-2 border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
              aria-label="Next page">
              <ChevronRight className="h-4 w-4" />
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
