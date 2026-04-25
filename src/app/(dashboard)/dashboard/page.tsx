"use client";

import { useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import {
  Wallet, ArrowRightLeft, TrendingUp, TrendingDown, CreditCard, Plus, ChevronRight,
  ArrowUpRight, ArrowDownLeft, ShieldCheck, AlertTriangle,
} from "lucide-react";
import {
  formatCurrency, formatDate, getStatusBadgeColor, getAccountTypeLabel,
} from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { Account, Transaction } from '@prisma/client';
import type { ComponentType } from 'react';

const CHART_COLORS = ["#2563eb", "#16a34a", "#9333ea", "#ea580c"];

function StatCard({
  title, value, change, icon: Icon, color, subtext,
}: {
  title: string; value: string; change?: number; icon: ComponentType<any>; color: string; subtext?: string;
}) {
  return (
    <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
      <div className="flex items-start justify-between mb-4">
        <p className="text-sm font-medium text-gray-500">{title}</p>
        <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", color)}>
          <Icon className="h-5 w-5 text-white" />
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      {(change !== undefined || subtext) && (
        <div className="flex items-center gap-1 mt-1">
          {change !== undefined && (
            <>
              {change >= 0 ? (
                <TrendingUp className="h-3.5 w-3.5 text-green-500" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5 text-red-500" />
              )}
              <span className={cn("text-xs font-medium", change >= 0 ? "text-green-600" : "text-red-600")}>
                {change >= 0 ? "+" : ""}{change.toFixed(1)}%
              </span>
            </>
          )}
          {subtext && <span className="text-xs text-gray-500">{subtext}</span>}
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { data: session } = useSession();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Get this month's date range
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    
    const startDate = firstDay.toISOString().split('T')[0];
    const endDate = lastDay.toISOString().split('T')[0];
    
    Promise.all([
      fetch("/api/accounts").then((r) => r.json()),
      fetch(`/api/transactions?limit=100&startDate=${startDate}&endDate=${endDate}`).then((r) => r.json()),
    ]).then(([accs, txData]) => {
      setAccounts(Array.isArray(accs) ? accs : []);
      setTransactions(txData?.transactions || []);
      setAccountIds(txData?.accountIds || []);
      setIsLoading(false);
    });
  }, []);

  const totalBalance = accounts.reduce(
    (sum, acc) => sum + Number(acc.balance || 0),
    0
  );
  const activeAccounts = accounts.filter((a) => a.status === "ACTIVE");

  // Generate spending area chart data (last 7 days) once
  const spendingData = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const income = Math.random() * 1000 + 200;
      const expenses = Math.random() * 800 + 100;
      return {
        day: d.toLocaleDateString("en-US", { weekday: "short" }),
        income: parseFloat(income.toFixed(2)),
        expenses: parseFloat(expenses.toFixed(2)),
      };
    });
  }, []);

  // Account type pie chart data
  const accountPieData = accounts.map((acc, i) => ({
    id: acc.id,
    name: getAccountTypeLabel(acc.accountType),
    value: Math.max(Number(acc.balance || 0), 0),
    color: CHART_COLORS[i % CHART_COLORS.length],
  }));

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl p-6 h-32 border border-gray-100" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* KYC Alert */}
      {accounts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-800">Complete your identity verification</p>
            <p className="text-xs text-amber-600 mt-0.5">Verify your identity to unlock higher transfer limits and all features.</p>
          </div>
          <Link href="/settings/kyc" className="text-xs font-semibold text-amber-700 border border-amber-300 px-3 py-1.5 rounded-lg hover:bg-amber-100 flex-shrink-0">
            Verify now
          </Link>
        </div>
      )}

      {/* Top Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Balance"
          value={formatCurrency(totalBalance)}
          icon={Wallet}
          color="bg-blue-600"
          subtext="across all accounts"
        />
        <StatCard
          title="Active Accounts"
          value={activeAccounts.length.toString()}
          icon={CreditCard}
          color="bg-green-500"
          subtext={`of ${accounts.length} total`}
        />
        <StatCard
          title="This Month's Spending"
          value={formatCurrency(transactions.reduce((s, t) => {
            const sign = ["DEPOSIT", "INTEREST", "REFUND", "CREDIT"].includes(String(t.type || "")) ? "+" : "-";
            const amt = Math.abs(Number(t.amount || 0) || 0);
            const fee = Math.abs(Number(t.fee || 0) || 0);
            return s + (sign === "-" ? (amt + fee) : 0);
          }, 0))}
          icon={TrendingDown}
          color="bg-red-500"
          change={-4.2}
        />
        <StatCard
          title="This Month's Income"
          value={formatCurrency(transactions.reduce((s, t) => {
            const sign = ["DEPOSIT", "INTEREST", "REFUND", "CREDIT"].includes(String(t.type || "")) ? "+" : "-";
            const amt = Math.abs(Number(t.amount || 0) || 0);
            return s + (sign === "+" ? amt : 0);
          }, 0))}
          icon={TrendingUp}
          color="bg-purple-500"
          change={12.5}
        />
      </div>

      {/* Main grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Spending Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-gray-900">Cash Flow</h2>
              <p className="text-sm text-gray-500">Income vs Expenses (last 7 days)</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={spendingData}>
              <defs>
                <linearGradient id="income" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.1} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="expenses" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.1} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#9ca3af" }} />
              <YAxis tick={{ fontSize: 12, fill: "#9ca3af" }} tickFormatter={(v) => `$${v}`} />
              <Tooltip formatter={(v?: number) => formatCurrency(v ?? 0)} />
              <Area type="monotone" dataKey="income" stroke="#2563eb" fill="url(#income)" strokeWidth={2} name="Income" />
              <Area type="monotone" dataKey="expenses" stroke="#ef4444" fill="url(#expenses)" strokeWidth={2} name="Expenses" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Account Breakdown */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <h2 className="text-lg font-bold text-gray-900 mb-6">Balance Breakdown</h2>
          {accounts.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-sm">
              No accounts yet
            </div>
          ) : (
            <>
              <div className="flex justify-center mb-4">
                <PieChart width={160} height={160}>
                  <Pie data={accountPieData} cx={75} cy={75} innerRadius={50} outerRadius={75} paddingAngle={4} dataKey="value">
                    {accountPieData.map((entry, index) => (
                      <Cell key={entry.id ?? index} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </div>
              <div className="space-y-3">
                {accounts.slice(0, 4).map((acc, i) => (
                  <div key={acc.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: CHART_COLORS[i] }} aria-hidden="true" />
                      <span className="text-sm text-gray-600">{getAccountTypeLabel(acc.accountType)}</span>
                    </div>
                    <span className="text-sm font-semibold text-gray-900">{formatCurrency(acc.balance)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Accounts + Quick Actions */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Accounts list */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">My Accounts</h2>
            <Link href="/accounts" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
              View all <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="space-y-3">
            {accounts.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 border border-gray-100 text-center">
                <Wallet className="h-10 w-10 mx-auto text-gray-400 mb-3" />
                <p className="text-gray-500">No accounts yet</p>
                <Link href="/accounts" className="text-blue-600 text-sm mt-2 inline-block">Open an account</Link>
              </div>
            ) : (
              accounts.map((acc, i) => (
                <Link key={acc.id} href={`/accounts/${acc.id}`}>
                  <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-md hover:border-blue-100 transition-all cursor-pointer">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div
                          className="w-12 h-12 rounded-xl flex items-center justify-center"
                          style={{ backgroundColor: CHART_COLORS[i] + "20" }}
                        >
                          <Wallet className="h-6 w-6" style={{ color: CHART_COLORS[i] }} aria-hidden="true" />
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">{acc.accountName}</p>
                          <p className="text-sm text-gray-500">
                            {getAccountTypeLabel(acc.accountType)} · ****{acc.accountNumber.slice(-4)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold text-gray-900">{formatCurrency(acc.balance)}</p>
                        <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", getStatusBadgeColor(acc.status))}>
                          {acc.status}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div>
          <h2 className="text-lg font-bold text-gray-900 mb-4">Quick Actions</h2>
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-2">
            {[
              { icon: ArrowRightLeft, label: "Transfer Money", href: "/transfers", color: "bg-blue-50 text-blue-700" },
              { icon: CreditCard, label: "Manage Cards", href: "/cards", color: "bg-purple-50 text-purple-700" },
              { icon: TrendingUp, label: "Apply for Loan", href: "/loans", color: "bg-orange-50 text-orange-700" },
              { icon: ShieldCheck, label: "Security Center", href: "/settings/security", color: "bg-red-50 text-red-700" },
            ].map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors group"
              >
                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", action.color)}>
                  <action.icon className="h-4 w-4" />
                </div>
                <span className="text-sm font-medium text-gray-700 group-hover:text-gray-900">{action.label}</span>
                <ChevronRight className="h-4 w-4 text-gray-400 ml-auto group-hover:text-gray-600" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">Recent Transactions</h2>
          <Link href="/transactions" className="text-sm text-blue-600 hover:underline flex items-center gap-1">
            View all <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {transactions.length === 0 ? (
          <div className="p-12 text-center">
            <ArrowRightLeft className="h-12 w-12 mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500">No transactions yet</p>
            <Link href="/transfers" className="text-blue-600 text-sm mt-2 inline-block">Make your first transfer</Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {transactions.map((txn) => {
              const sign = ["DEPOSIT", "INTEREST", "REFUND", "CREDIT"].includes(txn.type) ? "+" : "-";
              const isCredit = sign === "+";
              return (
                <Link key={txn.id} href={`/transactions/${txn.id}`} className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 transition-colors">
                  <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0", isCredit ? "bg-green-50" : "bg-red-50")}>
                    {isCredit ? (
                      <ArrowDownLeft className="h-5 w-5 text-green-600" />
                    ) : (
                      <ArrowUpRight className="h-5 w-5 text-red-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">
                      {txn.description || txn.type.replace("_", " ")}
                    </p>
                    <p className="text-xs text-gray-500">{formatDate(txn.createdAt)} · {txn.reference}</p>
                  </div>
                  <div className="text-right">
                    <p className={cn("font-semibold text-sm", isCredit ? "text-green-600" : "text-red-500")}>
                      {sign}{formatCurrency(txn.amount)}
                    </p>
                    <span className={cn("text-xs px-1.5 py-0.5 rounded-full", getStatusBadgeColor(txn.status))}>
                      {txn.status}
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
