"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Wallet, Plus, ArrowRightLeft, Eye, MoreHorizontal, TrendingUp, CreditCard, PiggyBank, Building2,
} from "lucide-react";
import {
  formatCurrency, getAccountTypeLabel, getStatusBadgeColor, formatDate, generateAccountNumber,
} from "@/lib/utils";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const ACCOUNT_TYPES = [
  { value: "CHECKING", label: "Checking Account", icon: Wallet, desc: "For everyday use, no fees", color: "bg-blue-500" },
  { value: "SAVINGS", label: "Savings Account", icon: PiggyBank, desc: "4.50% APY, grow your money", color: "bg-green-500" },
  { value: "CREDIT", label: "Credit Account", icon: CreditCard, desc: "$5,000 credit limit", color: "bg-purple-500" },
  { value: "INVESTMENT", label: "Investment Account", icon: TrendingUp, desc: "Grow your portfolio", color: "bg-orange-500" },
];

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedType, setSelectedType] = useState("");
  const [accountName, setAccountName] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    const res = await fetch("/api/accounts");
    const data = await res.json();
    setAccounts(Array.isArray(data) ? data : []);
    setIsLoading(false);
  };

  const createAccount = async () => {
    if (!selectedType || !accountName) {
      toast.error("Please select an account type and enter a name");
      return;
    }
    setIsCreating(true);
    const res = await fetch("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountType: selectedType, accountName }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed to create account");
    } else {
      toast.success("Account created successfully!");
      setShowCreate(false);
      setSelectedType("");
      setAccountName("");
      fetchAccounts();
    }
    setIsCreating(false);
  };

  const totalBalance = accounts.reduce((sum, a) => sum + parseFloat(a.balance || 0), 0);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Accounts</h1>
          <p className="text-gray-500 text-sm mt-1">Manage all your bank accounts</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2.5 rounded-xl font-medium hover:bg-blue-800 transition-colors text-sm"
        >
          <Plus className="h-4 w-4" />
          Open New Account
        </button>
      </div>

      {/* Total Balance Card */}
      <div className="bg-gradient-to-br from-blue-700 to-indigo-800 text-white rounded-2xl p-8">
        <p className="text-blue-200 text-sm font-medium">Total Balance (All Accounts)</p>
        <p className="text-5xl font-bold mt-2">{formatCurrency(totalBalance)}</p>
        <p className="text-blue-200 text-sm mt-3">{accounts.length} account{accounts.length !== 1 ? "s" : ""} · CHAFFEY BANK</p>
      </div>

      {/* Accounts Grid */}
      {isLoading ? (
        <div className="grid md:grid-cols-2 gap-6">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl p-6 h-48 border border-gray-100 animate-pulse" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-gray-100 text-center">
          <Building2 className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">No accounts yet</h3>
          <p className="text-gray-500 mb-6">Open your first account to get started with CHAFFEY BANK</p>
          <button onClick={() => setShowCreate(true)} className="bg-blue-700 text-white px-6 py-3 rounded-xl font-medium hover:bg-blue-800">
            Open Account
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {accounts.map((acc, i) => {
            const colors = ["from-blue-500 to-blue-700", "from-green-500 to-green-700", "from-purple-500 to-purple-700", "from-orange-500 to-orange-700"];
            return (
              <div key={acc.id} className={cn("bg-gradient-to-br rounded-2xl p-6 text-white relative overflow-hidden", colors[i % colors.length])}>
                {/* Pattern */}
                <div className="absolute top-0 right-0 w-40 h-40 opacity-10">
                  <div className="w-40 h-40 rounded-full border-4 border-white -translate-y-1/2 translate-x-1/2" />
                </div>
                <div className="absolute bottom-0 left-0 w-24 h-24 opacity-10">
                  <div className="w-24 h-24 rounded-full border-4 border-white translate-y-1/2 -translate-x-1/2" />
                </div>

                <div className="relative">
                  <div className="flex items-start justify-between mb-6">
                    <div>
                      <p className="text-white/70 text-xs font-medium uppercase tracking-wider">CHAFFEY BANK</p>
                      <p className="font-bold text-lg mt-1">{acc.accountName}</p>
                    </div>
                    <span className={cn("text-xs px-2 py-1 rounded-full bg-white/20 font-medium")}>
                      {acc.status}
                    </span>
                  </div>

                  <div className="mb-6">
                    <p className="text-white/60 text-xs mb-1">Account Number</p>
                    <p className="font-mono text-sm tracking-wider">
                      {acc.accountNumber.replace(/(\d{4})(?=\d)/g, "$1 ")}
                    </p>
                  </div>

                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-white/60 text-xs mb-1">Available Balance</p>
                      <p className="text-3xl font-bold">{formatCurrency(acc.availableBalance)}</p>
                      {acc.balance !== acc.availableBalance && (
                        <p className="text-white/60 text-xs mt-1">Total: {formatCurrency(acc.balance)}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-white/60 text-xs">{getAccountTypeLabel(acc.accountType)}</p>
                      {acc.interestRate > 0 && (
                        <p className="text-sm font-medium">{(acc.interestRate * 100).toFixed(2)}% APY</p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 mt-6">
                    <Link href={`/transfers?from=${acc.id}`} className="flex-1 bg-white/20 hover:bg-white/30 text-white text-sm font-medium py-2 rounded-lg flex items-center justify-center gap-1.5 transition-colors">
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      Transfer
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Account Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-bold text-gray-900 mb-1">Open New Account</h2>
            <p className="text-sm text-gray-500 mb-6">Choose an account type to get started</p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              {ACCOUNT_TYPES.map((type) => (
                <button
                  key={type.value}
                  onClick={() => {
                    setSelectedType(type.value);
                    setAccountName(type.label);
                  }}
                  className={cn(
                    "p-4 rounded-xl border-2 text-left transition-all",
                    selectedType === type.value
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-200 hover:border-gray-300"
                  )}
                >
                  <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center mb-2", type.color)}>
                    <type.icon className="h-4 w-4 text-white" />
                  </div>
                  <p className="text-sm font-semibold text-gray-900">{type.label}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{type.desc}</p>
                </button>
              ))}
            </div>

            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Account nickname</label>
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="e.g. My Savings Account"
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>

            <div className="flex gap-3">
              <button onClick={() => setShowCreate(false)} className="flex-1 py-3 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50">
                Cancel
              </button>
              <button onClick={createAccount} disabled={isCreating} className="flex-1 py-3 bg-blue-700 text-white rounded-xl text-sm font-semibold hover:bg-blue-800 disabled:opacity-60">
                {isCreating ? "Creating..." : "Open Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
