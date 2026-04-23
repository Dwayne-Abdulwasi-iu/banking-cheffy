"use client";

import { useEffect, useState } from "react";
import { Users, Plus, Trash2, ArrowRightLeft, Search } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/ConfirmDialog";
import { cn } from "@/lib/utils";

export default function BeneficiariesPage() {
  const [beneficiaries, setBeneficiaries] = useState<Array<{ id: string; beneficiaryName: string; bankName?: string; accountNumber?: string; nickname?: string; email?: string }>>([]);
  const [filtered, setFiltered] = useState<Array<{ id: string; beneficiaryName: string; bankName?: string; accountNumber?: string; nickname?: string; email?: string }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({ beneficiaryName: "", bankName: "", accountNumber: "", routingNumber: "", nickname: "", email: "" });

  async function load() {
    const res = await fetch("/api/beneficiaries");
    const data = await res.json();
    setBeneficiaries(Array.isArray(data) ? data : []);
    setIsLoading(false);
  }

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(beneficiaries.filter(b => b.beneficiaryName.toLowerCase().includes(q) || b.bankName?.toLowerCase().includes(q) || b.accountNumber?.includes(q)));
  }, [search, beneficiaries]);

  const addBeneficiary = async () => {
    if (!form.beneficiaryName || !form.accountNumber) { toast.error("Name and account number are required"); return; }
    setIsSubmitting(true);
    const res = await fetch("/api/beneficiaries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error || "Failed to add beneficiary"); }
    else { toast.success("Beneficiary added!"); setShowAdd(false); setForm({ beneficiaryName: "", bankName: "", accountNumber: "", routingNumber: "", nickname: "", email: "" }); load(); }
    setIsSubmitting(false);
  };

  const deleteBeneficiary = async (id: string, name: string) => {
    setConfirmTarget(id);
    setConfirmOpen(true);
  };

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<string | null>(null);

  const doDeleteBeneficiary = async () => {
    if (!confirmTarget) return;
    setConfirmOpen(false);
    const res = await fetch(`/api/beneficiaries?id=${confirmTarget}`, { method: "DELETE" });
    if (res.ok) { toast.success("Beneficiary removed"); load(); }
    else toast.error("Failed to remove");
    setConfirmTarget(null);
  };

  const getInitials = (name: string) => name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
  const COLORS = ["bg-blue-500", "bg-green-500", "bg-purple-500", "bg-orange-500", "bg-pink-500", "bg-teal-500"];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Beneficiaries</h1>
          <p className="text-gray-500 text-sm mt-1">Manage saved recipients for transfers</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-blue-800">
          <Plus className="h-4 w-4" /> Add Beneficiary
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input type="text" placeholder="Search by name, bank, or account number..." value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-gray-100 rounded-2xl p-16 text-center">
          <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h3 className="font-semibold text-gray-700 mb-2">{search ? "No matches found" : "No beneficiaries yet"}</h3>
          {!search && <p className="text-gray-400 text-sm mb-6">Add frequent recipients to quickly send money</p>}
          {!search && <button onClick={() => setShowAdd(true)} className="bg-blue-700 text-white px-6 py-2.5 rounded-xl text-sm font-medium">Add First Beneficiary</button>}
        </div>
      ) : (
        <div className="bg-white border border-gray-100 rounded-2xl divide-y divide-gray-50">
          {filtered.map((b, i) => (
            <div key={b.id} className="flex items-center gap-4 p-5 hover:bg-gray-50 transition-colors">
              <div className={cn("w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 text-white font-bold text-sm", COLORS[i % COLORS.length])}>
                {getInitials(b.beneficiaryName)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900">{b.beneficiaryName}</p>
                <p className="text-gray-500 text-sm">{b.nickname ? `"${b.nickname}" · ` : ""}{b.bankName || "External Bank"}</p>
                <p className="text-gray-400 text-xs font-mono mt-0.5">&bull;&bull;&bull;&bull; {b.accountNumber?.slice(-4)}</p>
              </div>
              <div className="flex items-center gap-2">
                <a href={`/transfers?beneficiary=${b.id}`}
                  className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-blue-100 text-blue-700 hover:bg-blue-200">
                  <ArrowRightLeft className="h-3.5 w-3.5" /> Transfer
                </a>
                <button onClick={() => deleteBeneficiary(b.id, b.beneficiaryName)}
                  className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-bold text-gray-900 mb-5">Add Beneficiary</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1.5">Full Name *</label>
                  <input type="text" value={form.beneficiaryName} onChange={e => setForm(f => ({ ...f, beneficiaryName: e.target.value }))}
                    placeholder="John Doe"
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1.5">Nickname</label>
                  <input type="text" value={form.nickname} onChange={e => setForm(f => ({ ...f, nickname: e.target.value }))}
                    placeholder="e.g. Mom"
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Account Number *</label>
                <input type="text" value={form.accountNumber} onChange={e => setForm(f => ({ ...f, accountNumber: e.target.value }))}
                  placeholder="Enter account number"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1.5">Bank Name</label>
                  <input type="text" value={form.bankName} onChange={e => setForm(f => ({ ...f, bankName: e.target.value }))}
                    placeholder="e.g. Chase Bank"
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1.5">Routing Number</label>
                  <input type="text" value={form.routingNumber} onChange={e => setForm(f => ({ ...f, routingNumber: e.target.value }))}
                    placeholder="9 digits"
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Email (optional)</label>
                <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  placeholder="beneficiary@email.com"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowAdd(false)} className="flex-1 py-3 border border-gray-300 rounded-xl text-sm font-medium text-gray-700">Cancel</button>
              <button onClick={addBeneficiary} disabled={isSubmitting} className="flex-1 py-3 bg-blue-700 text-white rounded-xl text-sm font-semibold hover:bg-blue-800 disabled:opacity-60">
                {isSubmitting ? "Adding..." : "Add Beneficiary"}
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog open={confirmOpen} title="Remove Beneficiary" description={`Remove this beneficiary?`} confirmLabel="Remove" onConfirm={doDeleteBeneficiary} onCancel={() => setConfirmOpen(false)} />
    </div>
  );
}
