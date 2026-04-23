"use client";

import { useEffect, useState, Suspense } from "react";
import { CheckCircle, Zap, Wifi, Phone, Droplets, Flame, Monitor, Plus } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { Account } from '@prisma/client';

type PaymentItem = { id: string; billerCategory: string; billerName: string; billerAccount?: string; amount: number; status?: string; createdAt?: string };
type BillerType = { name: string; icon: any; bg: string; color: string };
import { toast } from "sonner";

const BILLERS = [
  { name: "Electricity", icon: Zap, bg: "bg-yellow-100", color: "text-yellow-600" },
  { name: "Internet", icon: Wifi, bg: "bg-blue-100", color: "text-blue-600" },
  { name: "Phone", icon: Phone, bg: "bg-green-100", color: "text-green-600" },
  { name: "Water", icon: Droplets, bg: "bg-cyan-100", color: "text-cyan-600" },
  { name: "Gas", icon: Flame, bg: "bg-orange-100", color: "text-orange-600" },
  { name: "Cable/TV", icon: Monitor, bg: "bg-purple-100", color: "text-purple-600" },
];

function PaymentsContent() {
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

    const [form, setForm] = useState(() => {
      if (typeof window === "undefined") return { accountId: "", billerName: "", billerCategory: "", billerAccount: "", amount: "", description: "" };
      try {
        const sp = new URLSearchParams(window.location.search);
        return { accountId: sp.get("from") || "", billerName: "", billerCategory: "", billerAccount: "", amount: "", description: "" };
      } catch {
        return { accountId: "", billerName: "", billerCategory: "", billerAccount: "", amount: "", description: "" };
      }
    });

  useEffect(() => {
    Promise.all([
      fetch("/api/payments").then(r => r.json()),
      fetch("/api/accounts").then(r => r.json()),
    ]).then(([pymnts, accs]) => {
      setPayments(Array.isArray(pymnts) ? pymnts : pymnts.payments || []);
      setAccounts(Array.isArray(accs) ? accs : []);
      setIsLoading(false);
    });
  }, []);

  // `form.accountId` initialized from URL in state initializer above

  const submit = async () => {
    if (!form.accountId || !form.billerName || !form.billerAccount || !form.amount) {
      toast.error("Please fill in all required fields");
      return;
    }
    setIsSubmitting(true);
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, amount: parseFloat(form.amount) }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error || "Payment failed"); }
    else {
      toast.success("Payment successful!");
      setSuccess(true);
      setShowForm(false);
      setForm({ accountId: "", billerName: "", billerCategory: "", billerAccount: "", amount: "", description: "" });
      fetch("/api/payments").then(r => r.json()).then(d => setPayments(Array.isArray(d) ? d : d.payments || []));
    }
    setIsSubmitting(false);
  };

  const ICON_MAP: Record<string, BillerType> = Object.fromEntries(BILLERS.map(b => [b.name, b])) as Record<string, BillerType>;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Bill Payments</h1>
          <p className="text-gray-500 text-sm mt-1">Pay your bills securely and on time</p>
        </div>
        <button onClick={() => setShowForm(true)} className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-blue-800">
          <Plus className="h-4 w-4" /> Pay a Bill
        </button>
      </div>

      {/* Quick Billers */}
      <div className="bg-white border border-gray-100 rounded-2xl p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Quick Pay</h2>
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
          {BILLERS.map((b) => (
            <button key={b.name} onClick={() => { setForm(f => ({ ...f, billerCategory: b.name, billerName: b.name })); setShowForm(true); }}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border border-gray-100 hover:border-blue-200 hover:shadow-md transition-all">
              <div className={cn("w-12 h-12 rounded-full flex items-center justify-center", b.bg)}>
                <b.icon className={cn("h-6 w-6", b.color)} />
              </div>
              <span className="text-xs font-medium text-gray-700">{b.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Payment History */}
      <div className="bg-white border border-gray-100 rounded-2xl p-6">
        <h2 className="font-semibold text-gray-900 mb-4">Payment History</h2>
        {isLoading ? (
          <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}</div>
        ) : payments.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <Zap className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p>No bill payments yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {payments.map((p: PaymentItem) => {
              const biller = ICON_MAP[p.billerCategory] || BILLERS[0] as BillerType;
              return (
                <div key={p.id} className="flex items-center gap-4 p-4 rounded-xl bg-gray-50">
                  <div className={cn("w-10 h-10 rounded-full flex items-center justify-center", biller.bg)}>
                    <biller.icon className={cn("h-5 w-5", biller.color)} />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900 text-sm">{p.billerName}</p>
                    <p className="text-gray-500 text-xs">{p.billerAccount} · {formatDate(p.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">{formatCurrency(p.amount)}</p>
                    <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium",
                      p.status === "COMPLETED" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700")}>
                      {p.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Payment Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-bold text-gray-900 mb-5">Pay a Bill</h2>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Pay from</label>
                <select value={form.accountId} onChange={e => setForm(f => ({ ...f, accountId: e.target.value }))}
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                  <option value="">Select account</option>
                  {accounts.map((a: Account) => <option key={a.id} value={a.id}>{a.accountName} — {formatCurrency(a.availableBalance)}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Category</label>
                <div className="grid grid-cols-3 gap-2">
                  {BILLERS.map(b => (
                    <button key={b.name} type="button" onClick={() => setForm(f => ({ ...f, billerCategory: b.name, billerName: b.name }))}
                      className={cn("p-2 rounded-lg border text-xs font-medium flex items-center gap-1.5",
                        form.billerCategory === b.name ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600")}>
                      <b.icon className="h-3.5 w-3.5" />{b.name}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Biller Name</label>
                <input type="text" value={form.billerName} onChange={e => setForm(f => ({ ...f, billerName: e.target.value }))}
                  placeholder="E.g. City Electric Company"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Account / Reference Number</label>
                <input type="text" value={form.billerAccount} onChange={e => setForm(f => ({ ...f, billerAccount: e.target.value }))}
                  placeholder="Your biller account number"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Amount ($)</label>
                <input type="number" step="0.01" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                  placeholder="0.00"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowForm(false)} className="flex-1 py-3 border border-gray-300 rounded-xl text-sm font-medium text-gray-700">Cancel</button>
              <button onClick={submit} disabled={isSubmitting} className="flex-1 py-3 bg-blue-700 text-white rounded-xl text-sm font-semibold hover:bg-blue-800 disabled:opacity-60">
                {isSubmitting ? "Processing..." : "Pay Now"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PaymentsPage() {
  return <Suspense><PaymentsContent /></Suspense>;
}
