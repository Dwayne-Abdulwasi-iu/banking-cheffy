"use client";

import { useEffect, useState } from "react";
import { DollarSign, Plus, TrendingDown, CheckCircle, Clock, AlertCircle } from "lucide-react";
import { formatCurrency, formatDate, getLoanTypeLabel, getStatusBadgeColor } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const LOAN_TYPES = [
  { value: "PERSONAL", label: "Personal Loan", rate: "10.5%", max: "$50,000", desc: "For any personal need" },
  { value: "AUTO", label: "Auto Loan", rate: "6.9%", max: "$100,000", desc: "Buy your dream car" },
  { value: "HOME", label: "Home Loan", rate: "4.5%", max: "$1,000,000", desc: "Purchase or refinance" },
  { value: "BUSINESS", label: "Business Loan", rate: "8.5%", max: "$500,000", desc: "Grow your business" },
  { value: "STUDENT", label: "Student Loan", rate: "3.5%", max: "$150,000", desc: "Finance your education" },
  { value: "EMERGENCY", label: "Emergency Loan", rate: "15.0%", max: "$10,000", desc: "Quick emergency funds" },
];

export default function LoansPage() {
  const [loans, setLoans] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showApply, setShowApply] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState({
    loanType: "",
    amount: "",
    termMonths: "12",
    purpose: "",
    disbursementAccountId: "",
    monthlyIncome: "",
    employmentStatus: "EMPLOYED",
  });

  const load = async () => {
    const [lr, ar] = await Promise.all([fetch("/api/loans"), fetch("/api/accounts")]);
    const ld = await lr.json(); const ad = await ar.json();
    setLoans(Array.isArray(ld) ? ld : []);
    setAccounts(Array.isArray(ad) ? ad : []);
    setIsLoading(false);
  };

  useEffect(() => { const t = setTimeout(() => load(), 0); return () => clearTimeout(t); }, []);

  const applyLoan = async () => {
    if (!form.loanType || !form.amount || !form.purpose || !form.disbursementAccountId) {
      toast.error("Please fill all required fields"); return;
    }
    setIsSubmitting(true);
    const res = await fetch("/api/loans", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, amount: parseFloat(form.amount), termMonths: parseInt(form.termMonths), monthlyIncome: parseFloat(form.monthlyIncome || "0") }),
    });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error || "Application failed"); }
    else { toast.success("Loan application submitted!"); setShowApply(false); load(); }
    setIsSubmitting(false);
  };

  const selectedType = LOAN_TYPES.find(t => t.value === form.loanType);
  const monthlyPayment = form.amount && form.loanType
    ? (() => {
      const rateMap: Record<string, number> = { PERSONAL: 0.105, AUTO: 0.069, HOME: 0.045, BUSINESS: 0.085, STUDENT: 0.035, EMERGENCY: 0.15 };
      const r = (rateMap[form.loanType] || 0.1) / 12;
      const n = parseInt(form.termMonths);
      const P = parseFloat(form.amount);
      return (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    })()
    : null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Loans</h1>
          <p className="text-gray-500 text-sm mt-1">Apply for a loan or manage existing ones</p>
        </div>
        <button onClick={() => setShowApply(true)} className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-blue-800">
          <Plus className="h-4 w-4" /> Apply for Loan
        </button>
      </div>

      {/* Loan Type Cards (overview) */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {LOAN_TYPES.map(t => (
          <button key={t.value} onClick={() => { setForm(f => ({ ...f, loanType: t.value })); setShowApply(true); }}
            className="bg-white border border-gray-100 rounded-2xl p-5 text-left hover:border-blue-200 hover:shadow-md transition-all group">
            <p className="font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">{t.label}</p>
            <p className="text-xs text-gray-500 mt-1">{t.desc}</p>
            <div className="flex items-center justify-between mt-4">
              <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded font-medium">From {t.rate}</span>
              <span className="text-xs text-gray-400">Up to {t.max}</span>
            </div>
          </button>
        ))}
      </div>

      {/* Existing Loans */}
      {isLoading ? (
        <div className="space-y-3">{[...Array(2)].map((_, i) => <div key={i} className="h-32 bg-gray-100 rounded-2xl animate-pulse" />)}</div>
      ) : loans.length > 0 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-6">
          <h2 className="font-semibold text-gray-900 mb-4">My Loans</h2>
          <div className="space-y-4">
            {loans.map((loan: any) => {
              const progress = loan.amount > 0 ? Math.min(100, ((loan.amount - (loan.remainingBalance || loan.amount)) / loan.amount) * 100) : 0;
              const statusIcon = loan.status === "ACTIVE" ? CheckCircle : loan.status === "PENDING" ? Clock : AlertCircle;

              return (
                <div key={loan.id} className="border border-gray-100 rounded-xl p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <p className="font-semibold text-gray-900">{getLoanTypeLabel ? getLoanTypeLabel(loan.loanType) : loan.loanType} Loan</p>
                      <p className="text-gray-500 text-xs mt-0.5">{loan.purpose}</p>
                    </div>
                    <span className={cn("text-xs px-2.5 py-1 rounded-full font-medium", getStatusBadgeColor(loan.status))}>
                      {loan.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div>
                      <p className="text-gray-400 text-xs">Loan Amount</p>
                      <p className="font-bold text-gray-900">{formatCurrency(loan.amount)}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">Monthly Payment</p>
                      <p className="font-semibold text-gray-900">{formatCurrency(loan.monthlyPayment)}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">Remaining</p>
                      <p className="font-semibold text-orange-600">{formatCurrency(loan.remainingBalance || loan.amount)}</p>
                    </div>
                  </div>

                  {loan.status === "ACTIVE" && (
                    <>
                      <div className="flex items-center justify-between text-xs text-gray-500 mb-1.5">
                        <span>Repayment Progress</span>
                        <span>{progress.toFixed(0)}%</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-blue-500 to-green-500 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
                      </div>
                      <div className="flex justify-between text-xs text-gray-400 mt-1.5">
                        <span>Started {formatDate(loan.startDate)}</span>
                        <span>Ends {formatDate(loan.endDate)}</span>
                      </div>
                    </>
                  )}

                  {loan.status === "PENDING" && (
                    <div className="flex items-center gap-2 p-3 bg-yellow-50 rounded-lg text-yellow-700 text-sm">
                      <Clock className="h-4 w-4" />
                      <span>Application under review — we&apos;ll notify you within 24 hours</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Apply Modal */}
      {showApply && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl my-4">
            <h2 className="text-xl font-bold text-gray-900 mb-5">Loan Application</h2>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Loan Type</label>
                <div className="grid grid-cols-2 gap-2">
                  {LOAN_TYPES.map(t => (
                    <button key={t.value} type="button" onClick={() => setForm(f => ({ ...f, loanType: t.value }))}
                      className={cn("p-3 rounded-xl border text-sm font-medium text-left",
                        form.loanType === t.value ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600")}>
                      {t.label} <span className="text-xs font-normal block text-gray-400">{t.rate} APR</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1.5">Loan Amount ($)</label>
                  <input type="number" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                    placeholder="e.g. 10000"
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1.5">Term (Months)</label>
                  <select value={form.termMonths} onChange={e => setForm(f => ({ ...f, termMonths: e.target.value }))}
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {[6, 12, 24, 36, 48, 60, 84, 120, 180, 240, 360].map(m => <option key={m} value={m}>{m} months</option>)}
                  </select>
                </div>
              </div>

              {monthlyPayment && (
                <div className="bg-blue-50 rounded-xl p-4 text-center">
                  <p className="text-blue-600 text-xs mb-1">Estimated Monthly Payment</p>
                  <p className="text-3xl font-bold text-blue-700">{formatCurrency(monthlyPayment)}</p>
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Purpose</label>
                <textarea value={form.purpose} onChange={e => setForm(f => ({ ...f, purpose: e.target.value }))}
                  placeholder="Describe the purpose of this loan..."
                  rows={2}
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Disbursement Account</label>
                <select value={form.disbursementAccountId} onChange={e => setForm(f => ({ ...f, disbursementAccountId: e.target.value }))}
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">Select account</option>
                  {accounts.map((a: any) => <option key={a.id} value={a.id}>{a.accountName}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1.5">Monthly Income ($)</label>
                  <input type="number" value={form.monthlyIncome} onChange={e => setForm(f => ({ ...f, monthlyIncome: e.target.value }))}
                    placeholder="0.00"
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1.5">Employment Status</label>
                  <select value={form.employmentStatus} onChange={e => setForm(f => ({ ...f, employmentStatus: e.target.value }))}
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {["EMPLOYED", "SELF_EMPLOYED", "UNEMPLOYED", "RETIRED", "STUDENT"].map(s => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowApply(false)} className="flex-1 py-3 border border-gray-300 rounded-xl text-sm font-medium text-gray-700">Cancel</button>
              <button onClick={applyLoan} disabled={isSubmitting} className="flex-1 py-3 bg-blue-700 text-white rounded-xl text-sm font-semibold hover:bg-blue-800 disabled:opacity-60">
                {isSubmitting ? "Submitting..." : "Submit Application"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
