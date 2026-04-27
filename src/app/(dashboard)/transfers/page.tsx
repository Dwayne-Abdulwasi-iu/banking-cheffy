"use client";

import { useEffect, useState, Suspense } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { ArrowRightLeft, Info, CheckCircle, Users, Eye, EyeOff } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { Transaction as PrismaTransaction } from '@prisma/client';
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const schema = z.object({
  fromAccountId: z.string().min(1, "Select source account"),
  toAccountId: z.string().optional(),
  externalAccountNumber: z.string().optional(),
  externalBankName: z.string().optional(),
  beneficiaryId: z.string().optional(),
  amount: z.number().positive("Must be positive").max(10000, "Max $10,000 per transfer"),
  description: z.string().min(1, "Add a description"),
  pin: z.string().optional(),
});

type TransferInput = z.infer<typeof schema>;

function TransferContent() {
  const [accounts, setAccounts] = useState<Array<{ id: string; accountName: string; availableBalance: number }>>([]);
  const [beneficiaries, setBeneficiaries] = useState<Array<{ id: string; beneficiaryName: string; bankName?: string; accountNumber?: string }>>([]);
  const [transferType, setTransferType] = useState<"internal" | "external" | "beneficiary">("internal");
  const [step, setStep] = useState<"form" | "confirm" | "success">("form");
  const [successTx, setSuccessTx] = useState<PrismaTransaction | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPin, setShowPin] = useState(false);

  const defaultFrom = (typeof window !== "undefined") ? (new URLSearchParams(window.location.search).get("from") ?? "") : "";

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<TransferInput>({
    resolver: zodResolver(schema),
    defaultValues: { fromAccountId: defaultFrom, amount: undefined as number | undefined, description: "" },
  });

  const watched = watch();

  useEffect(() => {
    Promise.all([
      fetch("/api/accounts").then(r => r.json()),
      fetch("/api/beneficiaries").then(r => r.json()),
    ]).then(([accs, bens]) => {
      setAccounts(Array.isArray(accs) ? accs : []);
      setBeneficiaries(Array.isArray(bens) ? bens : []);
    });
  }, []);

  // defaultFrom is applied via defaultValues above; no setValue in effect required

  const fromAccount = accounts.find(a => a.id === watched.fromAccountId);
  const toAccount = accounts.find(a => a.id === watched.toAccountId);
  const fee = transferType === "external" ? 2.50 : 0;
  const totalNeeded = (watched.amount || 0) + fee;
  const insufficientBalance = fromAccount && totalNeeded > fromAccount.availableBalance;

  const onSubmit = async (data: TransferInput) => {
    if (step === "form") { 
      if (insufficientBalance) {
        toast.error(`Insufficient balance. Available: ${formatCurrency(fromAccount?.availableBalance || 0)}, Needed: ${formatCurrency(totalNeeded)}`);
        return;
      }
      setStep("confirm");
      return;
    }

    // Validate PIN in confirm step
    if (!data.pin || data.pin.length !== 4) {
      toast.error("Please enter your 4-digit PIN");
      return;
    }

    setIsSubmitting(true);
    const payload: Record<string, unknown> = { fromAccountId: data.fromAccountId, amount: data.amount, description: data.description, pin: data.pin };

    if (transferType === "internal") payload.toAccountId = data.toAccountId;
    else if (transferType === "beneficiary") payload.beneficiaryId = data.beneficiaryId;
    else { payload.externalAccountNumber = data.externalAccountNumber; payload.externalBankName = data.externalBankName; }

    const res = await fetch("/api/transfers", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    const result = await res.json();

    console.debug("/api/transfers response:", res.status, result);
    if (!res.ok) {
      const msg = result.error || "Transfer failed";
      const details = result.missing ? ` Missing: ${result.missing.join(', ')}` : '';
      toast.error(msg + details);
      setStep("form");
    }
    else { setSuccessTx(result.transaction); setStep("success"); toast.success("Transfer completed!"); }
    setIsSubmitting(false);
  };

  if (step === "success" && successTx) return (
    <div className="max-w-md mx-auto text-center space-y-6 py-12">
      <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto">
        <CheckCircle className="h-10 w-10 text-green-600" />
      </div>
      <h1 className="text-2xl font-bold text-black">Transfer Successful!</h1>
      <p className="text-black">Your transfer of <strong>{formatCurrency(watched.amount)}</strong> has been processed.</p>
      <div className="bg-gray-50 rounded-xl p-4 text-sm text-left space-y-2">
        <div className="flex justify-between"><span className="text-black">Reference</span><span className="font-mono font-medium text-black">{successTx.reference}</span></div>
        <div className="flex justify-between"><span className="text-black">Amount</span><span className="font-semibold text-black">{formatCurrency(successTx.amount)}</span></div>
        {fee > 0 && <div className="flex justify-between"><span className="text-black">Fee</span><span className="text-black">{formatCurrency(fee)}</span></div>}
      </div>
      <div className="flex gap-3">
        <button onClick={() => { setStep("form"); setSuccessTx(null); }} className="flex-1 py-3 border border-gray-300 rounded-xl text-sm font-medium">New Transfer</button>
        <Link href="/transactions" className="flex-1 py-3 bg-blue-700 text-white rounded-xl text-sm font-semibold text-center">View History</Link>
      </div>
    </div>
  );

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-black">Send Money</h1>
        <p className="text-black text-sm mt-1">Transfer funds instantly and securely</p>
      </div>

      {/* Transfer Type Tabs */}
      <div className="flex bg-gray-100 rounded-xl p-1">
        {([["internal", "Own Accounts"], ["beneficiary", "Beneficiary"], ["external", "New Recipient"]] as const).map(([val, label]) => (
          <button key={val} onClick={() => { setTransferType(val); setStep("form"); }}
            className={cn("flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all", transferType === val ? "bg-white shadow text-blue-700" : "text-black")}>
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* From Account */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
          <h3 className="font-semibold text-black text-sm">From</h3>
          <div>
            <label className="block text-xs text-black mb-1.5">Source Account</label>
            <select {...register("fromAccountId")} className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
              <option value="">Select account</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.accountName} — {formatCurrency(a.availableBalance)}</option>)}
            </select>
            {errors.fromAccountId && <p className="text-red-500 text-xs mt-1">{errors.fromAccountId.message}</p>}
          </div>
        </div>

        {/* To */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
          <h3 className="font-semibold text-black text-sm">To</h3>

          {transferType === "internal" && (
            <div>
              <label className="block text-xs text-black mb-1.5">Destination Account</label>
              <select {...register("toAccountId")} className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                <option value="">Select account</option>
                {accounts.filter(a => a.id !== watched.fromAccountId).map(a => (
                  <option key={a.id} value={a.id}>{a.accountName} — {formatCurrency(a.availableBalance)}</option>
                ))}
              </select>
            </div>
          )}

          {transferType === "beneficiary" && (
            <div>
              <label className="block text-xs text-black mb-1.5">Select Beneficiary</label>
              {beneficiaries.length === 0 ? (
                <div className="flex items-center gap-2 p-4 bg-yellow-50 rounded-xl text-yellow-700 text-sm">
                  <Info className="h-4 w-4" />
                  <span>No beneficiaries. <a href="/beneficiaries" className="font-semibold underline">Add one first.</a></span>
                </div>
              ) : (
                <select {...register("beneficiaryId")} className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white">
                  <option value="">Select beneficiary</option>
                  {beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.beneficiaryName} — {b.bankName}</option>)}
                </select>
              )}
            </div>
          )}

          {transferType === "external" && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-black mb-1.5">Account Number</label>
                <input type="text" {...register("externalAccountNumber")} placeholder="Enter account number"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-xs text-black mb-1.5">Bank Name</label>
                <input type="text" {...register("externalBankName")} placeholder="Enter bank name"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-xl text-blue-700 text-xs">
                <Info className="h-4 w-4 flex-shrink-0" />
                <span>A fee of <strong>$2.50</strong> applies to external transfers. Daily limit: $10,000.</span>
              </div>
            </div>
          )}
        </div>

        {/* Amount & Description */}
        <div className="bg-white border border-gray-100 rounded-2xl p-5 space-y-4">
          <h3 className="font-semibold text-black text-sm">Details</h3>
          <div>
            <label className="block text-xs text-black mb-1.5">Amount (USD)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-black font-semibold">$</span>
              <input type="number" step="0.01" min="0.01"
                {...register("amount", { valueAsNumber: true })}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-right text-2xl font-bold" />
            </div>
            {errors.amount && <p className="text-red-500 text-xs mt-1">{errors.amount.message}</p>}
          </div>
          <div>
            <label className="block text-xs text-black mb-1.5">Description</label>
            <input type="text" {...register("description")} placeholder="What's this for?"
              className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            {errors.description && <p className="text-red-500 text-xs mt-1">{errors.description.message}</p>}
          </div>
        </div>

        {/* Insufficient Balance Warning */}
        {insufficientBalance && (
          <div className="flex items-start gap-2 p-4 bg-red-50 rounded-xl text-red-700 text-sm border border-red-200">
            <Info className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <div>
              <strong>Insufficient Balance</strong>
              <p>You need {formatCurrency(totalNeeded)} but only have {formatCurrency(fromAccount?.availableBalance || 0)} available.</p>
            </div>
          </div>
        )}

        {/* Confirm Step */}
        {step === "confirm" && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5 space-y-4">
            <h3 className="font-semibold text-blue-900 mb-3">Confirm Transfer</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-black">From</span><span className="font-medium text-black">{fromAccount?.accountName}</span></div>
              {toAccount && <div className="flex justify-between"><span className="text-black">To</span><span className="font-medium text-black">{toAccount?.accountName}</span></div>}
              <div className="flex justify-between"><span className="text-black">Amount</span><span className="font-bold text-lg text-black">{formatCurrency(watched.amount || 0)}</span></div>
              {fee > 0 && <div className="flex justify-between"><span className="text-black">Fee</span><span className="text-black">{formatCurrency(fee)}</span></div>}
              {fee > 0 && <div className="flex justify-between border-t border-blue-200 pt-2"><span className="text-black font-semibold">Total</span><span className="font-bold text-black">{formatCurrency((watched.amount || 0) + fee)}</span></div>}
            </div>
            
            {/* PIN Confirmation */}
            <div className="border-t border-blue-200 pt-4 mt-4">
              <label className="block text-xs font-medium text-blue-900 mb-2">Enter PIN to confirm</label>
              <div className="relative">
                <input
                  {...register("pin")}
                  type={showPin ? "text" : "password"}
                  placeholder="0000"
                  maxLength={4}
                  className="w-full px-3 py-3 border border-gray-300 rounded-xl text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.pin && <p className="text-red-500 text-xs mt-1">{errors.pin.message}</p>}
            </div>
          </div>
        )}

        <div className="flex gap-3">
          {step === "confirm" && (
            <button type="button" onClick={() => setStep("form")} className="flex-1 py-3.5 border border-gray-300 rounded-xl font-medium text-black">Edit</button>
          )}
          <button type="submit" disabled={isSubmitting || (step === "form" && insufficientBalance)}
            className="flex-1 py-3.5 bg-blue-700 text-white rounded-xl font-semibold hover:bg-blue-800 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
            <ArrowRightLeft className="h-4 w-4" />
            {step === "form" ? "Continue" : isSubmitting ? "Processing..." : "Confirm Transfer"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function TransfersPage() {
  return <Suspense><TransferContent /></Suspense>;
}
