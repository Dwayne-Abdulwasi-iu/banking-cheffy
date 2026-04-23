"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Users, DollarSign, TrendingUp, AlertCircle, ArrowUpRight, ShieldAlert } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function AdminDashboard() {
  const [stats, setStats] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/stats").then(r => r.json()).then(d => { setStats(d); setIsLoading(false); });
  }, []);

  if (isLoading) return <div className="animate-pulse space-y-4"><div className="h-8 bg-gray-200 rounded w-1/4" /><div className="grid grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <div key={i} className="h-32 bg-gray-200 rounded-2xl" />)}</div></div>;

  const statCards = [
    { label: "Total Users", value: stats?.totalUsers || 0, change: stats?.newUsersThisMonth || 0, icon: Users, color: "text-blue-600", bg: "bg-blue-100", fmt: (v: number) => v.toLocaleString() },
    { label: "Total Accounts", value: stats?.totalAccounts || 0, change: null, icon: DollarSign, color: "text-green-600", bg: "bg-green-100", fmt: (v: number) => v.toLocaleString() },
    { label: "Total Deposits", value: stats?.totalDeposits || 0, change: null, icon: TrendingUp, color: "text-purple-600", bg: "bg-purple-100", fmt: formatCurrency },
    { label: "Pending Loans", value: stats?.pendingLoans || 0, change: null, icon: AlertCircle, color: "text-orange-600", bg: "bg-orange-100", fmt: (v: number) => v.toLocaleString() },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Admin Banner */}
      <div className="bg-gradient-to-r from-purple-700 to-indigo-800 text-white rounded-2xl p-6 flex items-center gap-4">
        <ShieldAlert className="h-10 w-10 text-purple-200" />
        <div>
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-purple-200 text-sm mt-0.5">Full system overview — CHAFFEY BANK Administration</p>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map(s => (
          <div key={s.label} className="bg-white border border-gray-100 rounded-2xl p-5">
            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center mb-3", s.bg)}>
              <s.icon className={cn("h-5 w-5", s.color)} />
            </div>
            <p className="text-2xl font-bold text-gray-900">{s.fmt(s.value)}</p>
            <p className="text-gray-500 text-sm mt-0.5">{s.label}</p>
            {s.change !== null && <p className="text-green-600 text-xs mt-1">+{s.change} this month</p>}
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Monthly Chart */}
        <div className="md:col-span-2 bg-white border border-gray-100 rounded-2xl p-6">
          <h2 className="font-semibold text-gray-900 mb-4">Transaction Volume (Last 6 Months)</h2>
          {stats?.monthlyStats && stats.monthlyStats.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={stats.monthlyStats}>
                <defs>
                  <linearGradient id="adminGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: any) => {
                  const val = Array.isArray(v) ? v[0] : v;
                  return formatCurrency(val ?? 0);
                }} />
                <Area type="monotone" dataKey="volume" fill="url(#adminGrad)" stroke="#7c3aed" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-60 flex items-center justify-center text-gray-400 text-sm">No transaction data yet</div>
          )}
        </div>

        {/* Quick Links */}
        <div className="bg-white border border-gray-100 rounded-2xl p-6">
          <h2 className="font-semibold text-gray-900 mb-4">Admin Actions</h2>
          <div className="space-y-2">
            {[
              { href: "/admin/users", label: "Manage Users", sub: `${stats?.totalUsers || 0} total users` },
              { href: "/admin/transactions", label: "All Transactions", sub: `${stats?.totalTransactions || 0} transactions` },
              { href: "/admin/loans", label: "Review Loans", sub: `${stats?.pendingLoans || 0} pending review` },
              { href: "/admin/kyc", label: "KYC Reviews", sub: `${stats?.pendingKYC || 0} pending` },
            ].map(item => (
              <Link key={item.href} href={item.href}
                className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 border border-gray-100 transition-all group">
                <div>
                  <p className="text-sm font-medium text-gray-900">{item.label}</p>
                  <p className="text-xs text-gray-400">{item.sub}</p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-gray-400 group-hover:text-blue-600 transition-colors" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Users */}
      {stats?.recentUsers && stats.recentUsers.length > 0 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900">Recent Registrations</h2>
            <Link href="/admin/users" className="text-sm text-blue-700 font-medium hover:underline">View All</Link>
          </div>
          <div className="space-y-3">
            {stats.recentUsers.map((u: any) => (
              <div key={u.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-sm font-bold">
                  {u.firstName?.[0]}{u.lastName?.[0]}
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900 text-sm">{u.firstName} {u.lastName}</p>
                  <p className="text-gray-500 text-xs">{u.email}</p>
                </div>
                <div className="text-right">
                  <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", u.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700")}>
                    {u.isActive ? "Active" : "Inactive"}
                  </span>
                  <p className="text-gray-400 text-xs mt-1">{formatDate(u.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
