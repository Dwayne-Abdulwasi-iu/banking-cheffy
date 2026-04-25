"use client";

import { useEffect, useState } from "react";
import { Search, ShieldCheck, UserX, UserCheck, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { formatDate, formatCurrency, getStatusBadgeColor } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { User } from '@prisma/client';

type RecentTx = { _id?: unknown; id?: string; description?: string; type?: string; amount?: number; createdAt?: string };
type AdminActionPayload = { userId: string; action: string };
type AdminAdjustPayload = { userId: string; action: 'adjust-balance'; amount: number; counterpartyName?: string; counterpartyAccountNumber?: string };
import { toast } from "sonner";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalUserId, setModalUserId] = useState<string | null>(null);
  const [modalUserName, setModalUserName] = useState<string | null>(null);
  const [origBalance, setOrigBalance] = useState<number>(0);
  const [recentTxs, setRecentTxs] = useState<RecentTx[]>([]);
  const [amountInput, setAmountInput] = useState<string>("0");
  const [counterpartyNameInput, setCounterpartyNameInput] = useState<string>("");
  const [counterpartyAccountInput, setCounterpartyAccountInput] = useState<string>("");

  useEffect(() => { load(); }, [search, page]);

  async function load() {
    const params = new URLSearchParams({ page: String(page), ...(search && { search }) });
    const res = await fetch(`/api/admin/users?${params}`);
    const data = await res.json();
    setUsers(data.users || []);
    setTotal(data.total || 0);
    setIsLoading(false);
  }

  const action = async (userId: string, act: string) => {
    if (act === "adjust-balance") {
      openAdjustModal(userId);
      return;
    }

    const payload: AdminActionPayload = { userId, action: act };
    const res = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (res.ok) { toast.success("User updated"); load(); }
    else toast.error("Failed to update user");
  };

  const openAdjustModal = async (userId: string) => {
    setModalLoading(true);
    setModalUserId(userId);
    try {
      const infoRes = await fetch(`/api/admin/users/adjust-info?userId=${userId}`);
      if (!infoRes.ok) { toast.error("Failed to get account info"); setModalLoading(false); return; }
      const info = await infoRes.json();
      setOrigBalance(Number(info.account?.balance ?? info.account?.availableBalance ?? 0));
      setRecentTxs(info.recentTransactions || []);
      // derive user display name from users list
      const u = users.find((x) => x.id === userId);
      setModalUserName(u ? `${u.firstName || ''} ${u.lastName || ''}`.trim() : null);
      setAmountInput("0");
      setCounterpartyNameInput("");
      setCounterpartyAccountInput("");
      setModalOpen(true);
    } catch (e) {
      console.error(e);
      toast.error("Failed to load preview");
    } finally { setModalLoading(false); }
  };

  const closeModal = () => {
    setModalOpen(false);
    setModalUserId(null);
  };

  const submitAdjust = async () => {
    if (!modalUserId) return;
    const num = Number(amountInput);
    if (isNaN(num)) { toast.error("Invalid amount"); return; }
    setModalLoading(true);
    try {
      const payload: any = { userId: modalUserId, action: 'adjust-balance', amount: num, counterpartyName: counterpartyNameInput, counterpartyAccountNumber: counterpartyAccountInput };
      const res = await fetch('/api/admin/users', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!res.ok) { const j = await res.json().catch(()=>({})); toast.error(j?.error || 'Failed to update'); return; }
      const data = await res.json().catch(()=>null);
      toast.success('Balance adjusted');
      if (data?.originalBalance !== undefined) {
        // show brief non-blocking toast with balances
        toast.success(`Original: ${formatCurrency(data.originalBalance)} — New: ${formatCurrency(data.newBalance)}`);
      }
      closeModal();
      load();
    } catch (e) { console.error(e); toast.error('Failed to update'); }
    finally { setModalLoading(false); }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4 px-4 sm:px-6 lg:px-0">
      <div className="flex items-center gap-2 sm:gap-3">
        <Link href="/admin" className="text-gray-400 hover:text-gray-700 flex-shrink-0"><ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" /></Link>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 truncate">User Management</h1>
          <p className="text-gray-500 text-xs sm:text-sm">{total} total users</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input type="text" placeholder="Search by name or email..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="w-full pl-11 pr-4 py-2 sm:py-3 bg-white border border-gray-200 rounded-lg sm:rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white border border-gray-100 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
          <div className="col-span-3">User</div>
          <div className="col-span-3">Email</div>
          <div className="col-span-1">Role</div>
          <div className="col-span-1">Status</div>
          <div className="col-span-2">Joined</div>
          <div className="col-span-2">Actions</div>
        </div>

        {isLoading ? (
          <div className="p-6 space-y-3">{[...Array(6)].map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}</div>
        ) : users.map((u) => (
          <div key={u.id} className="grid grid-cols-12 gap-4 px-6 py-4 items-center border-b border-gray-50 last:border-0 hover:bg-gray-50 transition-colors">
            <div className="col-span-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                {u.firstName?.[0]}{u.lastName?.[0]}
              </div>
              <div>
                <p className="font-medium text-gray-900 text-sm">{u.firstName} {u.lastName}</p>
                <p className="text-gray-400 text-xs">{(u as any)._count?.accounts || 0} accounts</p>
              </div>
            </div>
            <div className="col-span-3 text-sm text-gray-600 truncate">{u.email}</div>
            <div className="col-span-1">
              <span className={cn("text-xs px-2 py-0.5 rounded font-medium",
                u.role === "ADMIN" ? "bg-purple-100 text-purple-700" : "bg-gray-100 text-gray-600")}>
                {u.role}
              </span>
            </div>
            <div className="col-span-1">
              <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium",
                u.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700")}>
                {u.isActive ? "Active" : "Inactive"}
              </span>
            </div>
            <div className="col-span-2 text-sm text-gray-500">{formatDate(u.createdAt)}</div>
            <div className="col-span-2 flex gap-1">
              <button onClick={() => action(u.id, u.isActive ? "deactivate" : "activate")}
                className={cn("p-1.5 rounded-lg text-xs", u.isActive ? "text-red-600 hover:bg-red-50" : "text-green-600 hover:bg-green-50")}
                title={u.isActive ? "Deactivate" : "Activate"}>
                {u.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
              </button>
              {u.role !== "ADMIN" && (
                <button onClick={() => action(u.id, "make-admin")}
                  className="p-1.5 rounded-lg text-purple-600 hover:bg-purple-50" title="Make Admin">
                  <ShieldCheck className="h-4 w-4" />
                </button>
              )}
              <button onClick={() => action(u.id, "adjust-balance")}
                className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50" title="Adjust Balance">+
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden space-y-3">
        {isLoading ? (
          <div className="space-y-3">{[...Array(6)].map((_, i) => <div key={i} className="h-32 bg-gray-100 rounded-lg animate-pulse" />)}</div>
        ) : users.map((u) => (
          <div key={u.id} className="bg-white border border-gray-100 rounded-lg p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {u.firstName?.[0]}{u.lastName?.[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-gray-900 text-sm truncate">{u.firstName} {u.lastName}</p>
                  <p className="text-gray-400 text-xs">{u.email}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <p className="text-gray-500 mb-1">Role</p>
                <span className={cn("inline-block px-2 py-0.5 rounded font-medium",
                  u.role === "ADMIN" ? "bg-purple-100 text-purple-700" : "bg-gray-100 text-gray-600")}>
                  {u.role}
                </span>
              </div>
              <div>
                <p className="text-gray-500 mb-1">Status</p>
                <span className={cn("inline-block px-2 py-0.5 rounded-full font-medium",
                  u.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700")}>
                  {u.isActive ? "Active" : "Inactive"}
                </span>
              </div>
            </div>

            <div className="text-xs text-gray-500">
              <p>Joined: {formatDate(u.createdAt)}</p>
              <p>{(u as any)._count?.accounts || 0} accounts</p>
            </div>

            <div className="flex gap-2 pt-2">
              <button onClick={() => action(u.id, u.isActive ? "deactivate" : "activate")}
                className={cn("flex-1 p-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1", 
                  u.isActive ? "text-red-600 bg-red-50 hover:bg-red-100" : "text-green-600 bg-green-50 hover:bg-green-100")}
                title={u.isActive ? "Deactivate" : "Activate"}>
                {u.isActive ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                <span>{u.isActive ? "Deactivate" : "Activate"}</span>
              </button>
              {u.role !== "ADMIN" && (
                <button onClick={() => action(u.id, "make-admin")}
                  className="flex-1 p-2 rounded-lg text-xs font-medium text-purple-600 bg-purple-50 hover:bg-purple-100 flex items-center justify-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </button>
              )}
              <button onClick={() => action(u.id, "adjust-balance")}
                className="flex-1 p-2 rounded-lg text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 flex items-center justify-center">
                Balance
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Pagination */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-4">
        <p className="text-xs sm:text-sm text-gray-500">Showing {users.length} of {total}</p>
        <div className="flex gap-2 w-full sm:w-auto">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="flex-1 sm:flex-none px-3 py-1.5 border border-gray-200 rounded-lg text-xs sm:text-sm disabled:opacity-40 disabled:cursor-not-allowed">Prev</button>
          <button onClick={() => setPage(p => p + 1)} disabled={users.length < 20}
            className="flex-1 sm:flex-none px-3 py-1.5 border border-gray-200 rounded-lg text-xs sm:text-sm disabled:opacity-40 disabled:cursor-not-allowed">Next</button>
        </div>
      </div>
        {/* Adjust Balance Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
            <div className="absolute inset-0 bg-black/50" onClick={closeModal} />
            <div className="relative w-full md:max-w-2xl mx-0 md:mx-4 md:rounded-2xl bg-white rounded-t-3xl shadow-lg p-4 sm:p-6 max-h-[90vh] md:max-h-none overflow-y-auto">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-gray-200">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold text-gray-900">Adjust Balance</h2>
                  <p className="text-sm text-gray-600 truncate">User: {modalUserName || modalUserId}</p>
                </div>
                <button onClick={closeModal} className="text-gray-400 hover:text-gray-600 flex-shrink-0 text-2xl leading-none">×</button>
              </div>

              <div className="mt-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-900">Original Balance</label>
                    <div className="mt-2 text-lg font-semibold text-gray-900">{formatCurrency(origBalance)}</div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-900 block">Amount (negative to debit)</label>
                    <input type="number" value={amountInput} onChange={(e)=>setAmountInput(e.target.value)} 
                      className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    <div className="mt-2 text-sm text-gray-600">New Balance: {formatCurrency(origBalance + (Number(amountInput) || 0))}</div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-900">Counterparty Name</label>
                    <input value={counterpartyNameInput} onChange={(e)=>setCounterpartyNameInput(e.target.value)} 
                      className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-900 block">Counterparty Account Number</label>
                    <input value={counterpartyAccountInput} onChange={(e)=>setCounterpartyAccountInput(e.target.value)} 
                      className="mt-2 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-900">Recent Transactions</label>
                  <div className="mt-2 max-h-40 overflow-auto space-y-2 bg-gray-50 rounded-lg p-3">
                    {recentTxs.length ? recentTxs.map((t) => (
                      <div key={String(t._id ?? t.id)} className="flex justify-between text-xs text-gray-700 border-b border-gray-200 pb-2 last:border-0">
                        <div className="flex-1 min-w-0 pr-2">{t.description || t.type || ''}</div>
                        <div className="flex-shrink-0 text-right">
                          <div className="font-medium text-gray-900">{t.amount ? formatCurrency(t.amount) : ''}</div>
                          <div className="text-gray-500 text-xs">{t.createdAt ? new Date(t.createdAt).toLocaleString() : ''}</div>
                        </div>
                      </div>
                    )) : <div className="text-sm text-gray-600">No recent transactions</div>}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3 justify-end pt-4 border-t border-gray-200">
                <button onClick={closeModal} className="flex-1 sm:flex-none px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-900 hover:bg-gray-50">Cancel</button>
                <button onClick={submitAdjust} disabled={modalLoading} className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed">{modalLoading ? 'Saving...' : 'Save'}</button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
