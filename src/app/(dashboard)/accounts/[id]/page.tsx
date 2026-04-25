"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ArrowDownLeft, Settings, CreditCard, Download, RefreshCw } from "lucide-react";
import { formatCurrency, formatDate, formatDateTime, getStatusBadgeColor, getTransactionSign } from "@/lib/utils";
import type { Account, Transaction as PrismaTransaction, Card as PrismaCard } from '@prisma/client';

type AccountClient = Account & {
  transactions?: (PrismaTransaction & { fromAccount?: Partial<Account>; toAccount?: Partial<Account> })[];
  cards?: Partial<PrismaCard>[];
};
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function AccountDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [account, setAccount] = useState<AccountClient | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [editName, setEditName] = useState(false);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetch(`/api/accounts/${id}`)
      .then(async (r) => {
        if (r.redirected) {
          if (mounted) router.push("/auth/login");
          return;
        }

        const contentType = r.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          console.error("Unexpected content-type for account response:", contentType);
          if (mounted) router.push("/accounts");
          return;
        }

        let data: any;
        try {
          data = await r.json();
        } catch (err) {
          console.error("Failed parsing account JSON", err);
          if (mounted) router.push("/accounts");
          return;
        }

        if (data?.error) { if (mounted) { router.push("/accounts"); } return; }
        if (!mounted) return;
        setAccount(data);
        setNewName(data.accountName);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Fetch account failed", err);
        if (mounted) router.push("/accounts");
      });

    return () => {
      mounted = false;
    };
  }, [id]);

  const saveAccountName = async () => {
    setSaving(true);
    const res = await fetch(`/api/accounts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountName: newName }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error || "Failed to update"); }
    else { toast.success("Account name updated!"); setAccount((a: any) => ({ ...a, accountName: newName })); setEditName(false); }
    setSaving(false);
  };

  if (isLoading) return (
    <div className="animate-pulse max-w-4xl mx-auto space-y-4">
      <div className="h-8 bg-gray-200 rounded w-1/4" />
      <div className="h-48 bg-gray-200 rounded-2xl" />
      <div className="h-64 bg-gray-200 rounded-2xl" />
    </div>
  );

  if (!account) return <div className="max-w-4xl mx-auto">Account not found</div>;
  const colorMap: Record<string, string> = {
    CHECKING: "from-blue-500 to-blue-700",
    SAVINGS: "from-green-500 to-green-700",
    CREDIT: "from-purple-500 to-purple-700",
    INVESTMENT: "from-orange-500 to-orange-700",
  };
  const gradient = colorMap[account.accountType || ""] || "from-blue-500 to-blue-700";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Back */}
      <Link href="/accounts" className="inline-flex items-center gap-2 text-gray-500 hover:text-gray-800 text-sm font-medium">
        <ArrowLeft className="h-4 w-4" /> Back to Accounts
      </Link>

      {/* Account Card */}
      <div className={cn("bg-gradient-to-br text-white rounded-2xl p-8", gradient)}>
        <div className="flex items-start justify-between mb-6">
          <div>
            {editName ? (
              <div className="flex items-center gap-2">
                <label htmlFor="accountNameInput" className="sr-only">Account Name</label>
                <input
                  id="accountNameInput"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="bg-white/20 text-white placeholder-white/60 border border-white/30 rounded-lg px-3 py-1.5 text-sm outline-none"
                />
                <button onClick={saveAccountName} disabled={saving} className="bg-white text-blue-700 text-xs px-3 py-1.5 rounded-lg font-semibold">
                  {saving ? "..." : "Save"}
                </button>
                <button onClick={() => setEditName(false)} className="text-white/70 text-xs">Cancel</button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold">{account.accountName}</h1>
                <button onClick={() => setEditName(true)} className="opacity-70 hover:opacity-100" aria-label="Edit account name">
                  <Settings className="h-4 w-4" />
                </button>
              </div>
            )}
            <p className="text-white/70 text-sm mt-1">{(account.accountNumber || '').replace(/(\d{4})(?=\d)/g, "$1 ")}</p>
          </div>
          <span className={cn("text-xs px-2.5 py-1 rounded-full bg-white/20 font-medium")}>{account.status}</span>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <p className="text-white/60 text-xs mb-1 uppercase tracking-wider">Available Balance</p>
            <p className="text-4xl font-bold">{formatCurrency(Number(account.availableBalance))}</p>
          </div>
          <div>
            <p className="text-white/60 text-xs mb-1 uppercase tracking-wider">Total Balance</p>
            <p className="text-4xl font-bold">{formatCurrency(Number(account.balance))}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {Number(account.interestRate || 0) > 0 && (
            <div className="bg-white/20 px-3 py-1.5 rounded-lg text-sm">
              <span className="text-white/70">APY:</span> <span className="font-semibold">{(Number(account.interestRate || 0) * 100).toFixed(2)}%</span>
            </div>
          )}
          {Number(account.creditLimit || 0) > 0 && (
            <div className="bg-white/20 px-3 py-1.5 rounded-lg text-sm">
              <span className="text-white/70">Credit Limit:</span> <span className="font-semibold">{formatCurrency(Number(account.creditLimit))}</span>
            </div>
          )}
          <div className="bg-white/20 px-3 py-1.5 rounded-lg text-sm">
            <span className="text-white/70">Opened:</span> <span className="font-semibold">{formatDate(account.createdAt)}</span>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-3 gap-4">
        <Link href={`/transfers?from=${id}`} className="bg-white border border-gray-100 rounded-xl p-4 text-center hover:shadow-md transition-shadow">
          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2">
            <ArrowUpRight className="h-5 w-5 text-blue-700" />
          </div>
          <p className="text-sm font-medium text-gray-700">Transfer Out</p>
        </Link>
        <Link href={`/payments?from=${id}`} className="bg-white border border-gray-100 rounded-xl p-4 text-center hover:shadow-md transition-shadow">
          <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-2">
            <RefreshCw className="h-5 w-5 text-green-700" />
          </div>
          <p className="text-sm font-medium text-gray-700">Pay Bill</p>
        </Link>
        <Link href={`/statements?account=${id}`} className="bg-white border border-gray-100 rounded-xl p-4 text-center hover:shadow-md transition-shadow">
          <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-2">
            <Download className="h-5 w-5 text-purple-700" />
          </div>
          <p className="text-sm font-medium text-gray-700">Statement</p>
        </Link>
      </div>

      {/* Linked Cards */}
      {account.cards && account.cards.length > 0 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Linked Cards</h2>
            <Link href="/cards" className="text-blue-700 text-sm font-medium hover:underline">Manage</Link>
          </div>
          <div className="space-y-3">
            {account.cards.map((card: Partial<PrismaCard>) => (
              <div key={card.id} className="flex items-center gap-4 p-3 rounded-xl bg-gray-50">
                <CreditCard className="h-8 w-8 text-gray-400" />
                <div className="flex-1">
                  <p className="font-medium text-gray-900 text-sm">{card.cardType} Card</p>
                  <p className="text-gray-500 text-xs">•••• •••• •••• {(card.cardNumber || '').slice(-4)}</p>
                </div>
                <span className={cn("text-xs px-2 py-1 rounded-full font-medium", getStatusBadgeColor(String(card.status)))}>
                  {card.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transactions */}
      <div className="bg-white border border-gray-100 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-semibold text-gray-900">Transactions</h2>
          <Link href={`/transactions?account=${id}`} className="text-blue-700 text-sm font-medium hover:underline">View All</Link>
        </div>
        {!account.transactions || account.transactions.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <RefreshCw className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p>No transactions yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {account.transactions.map((tx: PrismaTransaction & { fromAccount?: Partial<Account>; toAccount?: Partial<Account> }) => {
              const sign = getTransactionSign(tx.type, tx.fromAccountId, [String(id)]);
              const txType = String(tx.type || "").toUpperCase();
              // For TRANSFER: credit only if money is being received TO this account, otherwise it's a debit (money out)
              // For other types: use the sign (+ for deposits/credits, - for withdrawals/debits)
              const isCredit = sign === "+";
              return (
                <Link key={tx.id} href={`/transactions/${tx.id}`} className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-50 transition-colors">
                  <div className={cn("w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0", isCredit ? "bg-green-100" : "bg-red-100")}>
                    {isCredit ? <ArrowDownLeft className="h-5 w-5 text-green-600" /> : <ArrowUpRight className="h-5 w-5 text-red-600" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">{tx.description}</p>
                    <p className="text-gray-500 text-xs">{formatDateTime(tx.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className={cn("font-semibold text-sm", isCredit ? "text-green-600" : "text-red-600")}>
                      {isCredit ? "+" : "-"}{formatCurrency(Number(tx.amount))}
                    </p>
                    <span className={cn("text-xs px-1.5 py-0.5 rounded font-medium", getStatusBadgeColor(tx.status))}>
                      {tx.status}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
