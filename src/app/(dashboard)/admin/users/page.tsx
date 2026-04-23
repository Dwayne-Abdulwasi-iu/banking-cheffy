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
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin" className="text-gray-400 hover:text-gray-700"><ArrowLeft className="h-5 w-5" /></Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
          <p className="text-gray-500 text-sm">{total} total users</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input type="text" placeholder="Search by name or email..." value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
          className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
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

      {/* Pagination */}
      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">Showing {users.length} of {total}</p>
        <div className="flex gap-2">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm disabled:opacity-40">Prev</button>
          <button onClick={() => setPage(p => p + 1)} disabled={users.length < 20}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm disabled:opacity-40">Next</button>
        </div>
      </div>
        {/* Adjust Balance Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/50" onClick={closeModal} />
            <div className="relative w-full max-w-2xl mx-4 bg-white rounded-2xl shadow-lg p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">Adjust Balance</h2>
                  <p className="text-sm text-black">User: {modalUserName || modalUserId}</p>
                </div>
                <div>
                  <button onClick={closeModal} className="text-black hover:text-gray-700">Close</button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-black">Original Balance</label>
                  <div className="mt-1 font-medium text-black">{formatCurrency(origBalance)}</div>
                  <label className="mt-4 text-sm text-black block">Amount (use negative to debit)</label>
                  <input type="number" value={amountInput} onChange={(e)=>setAmountInput(e.target.value)} className="mt-1 w-full px-3 py-2 border rounded-lg" />
                  <div className="mt-2 text-sm text-black">New Balance: {formatCurrency(origBalance + (Number(amountInput) || 0))}</div>
                </div>
                <div>
                  <label className="text-sm text-black">Counterparty Name</label>
                  <input value={counterpartyNameInput} onChange={(e)=>setCounterpartyNameInput(e.target.value)} className="mt-1 w-full px-3 py-2 border rounded-lg" />
                  <label className="mt-4 text-sm text-black block">Counterparty Account Number</label>
                  <input value={counterpartyAccountInput} onChange={(e)=>setCounterpartyAccountInput(e.target.value)} className="mt-1 w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>

              <div className="mt-6">
                <label className="text-sm text-black">Recent Transactions</label>
                <div className="mt-2 max-h-40 overflow-auto space-y-2">
                          {recentTxs.length ? recentTxs.map((t) => (
                              <div key={String(t._id ?? t.id)} className="flex justify-between text-sm text-black border-b pb-2">
                                <div>{t.description || t.type || ''}</div>
                                <div className="text-black">{t.amount ? formatCurrency(t.amount) : ''} <span className="text-xs text-black">{t.createdAt ? new Date(t.createdAt).toLocaleString() : ''}</span></div>
                              </div>
                            )) : <div className="text-sm text-black">No recent transactions</div>}
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button onClick={closeModal} className="px-4 py-2 rounded-lg border">Cancel</button>
                <button onClick={submitAdjust} disabled={modalLoading} className="px-4 py-2 rounded-lg bg-blue-600 text-white">{modalLoading ? 'Saving...' : 'Save'}</button>
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
