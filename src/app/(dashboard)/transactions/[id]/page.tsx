"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ArrowDownLeft, Copy, CheckCircle } from "lucide-react";
import { formatCurrency, formatDateTime, getStatusBadgeColor } from "@/lib/utils";
import type { Transaction as PrismaTransaction, Account as PrismaAccount } from '@prisma/client';
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function TransactionDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [tx, setTx] = useState<any>(null);
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`/api/transactions?id=${id}`)
      .then(r => r.json())
      .then(data => {
        const found = data.transactions?.[0];
        if (!found) { router.push("/transactions"); return; }
        setTx(found);
        setAccountIds(data.accountIds || []);
        setIsLoading(false);
      });
  }, [id]);

  const copyRef = () => {
    navigator.clipboard.writeText(tx.reference);
    setCopied(true);
    toast.success("Reference copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) return (
    <div className="max-w-xl mx-auto animate-pulse space-y-4">
      <div className="h-8 bg-gray-200 rounded w-1/3" />
      <div className="h-64 bg-gray-200 rounded-2xl" />
    </div>
  );

  if (!tx) return <div className="max-w-xl mx-auto py-12 text-center text-gray-500">Transaction not found</div>;

  // For TRANSFER transactions: if toAccountId is in user's accounts, it's a credit (money in), otherwise debit (money out)
  // For other types: DEPOSIT, INTEREST, REFUND, CREDIT are credits; WITHDRAWAL, BILL_PAYMENT, LOAN_PAYMENT, FEE are debits
  const isCredit = tx.type === "TRANSFER" 
    ? accountIds.includes(tx.toAccountId) 
    : ["DEPOSIT", "INTEREST", "REFUND", "CREDIT"].includes(tx.type);

  const displayCounterpartyName = () => {
    if (tx.counterpartyName) return tx.counterpartyName;
    if (isCredit) return tx.fromAccount?.accountName || tx.fromName || tx.fromAccount?.accountNumber || 'External';
    return tx.toAccount?.accountName || tx.toName || tx.toAccount?.accountNumber || 'External';
  };

  const fields = [
    { label: "Transaction ID", value: tx.id },
    { label: "Reference", value: tx.reference, copy: true },
    { label: "Type", value: tx.type.replace(/_/g, " ") },
    { label: "Status", value: tx.status, badge: true },
    { label: "Date & Time", value: formatDateTime(tx.createdAt) },
    { label: "Description", value: (typeof tx.description === 'string' && tx.description.startsWith('Admin adjustment')) ? (tx.counterpartyName || (isCredit ? tx.fromAccount?.accountName : tx.toAccount?.accountName) || tx.counterpartyAccountNumber || tx.description) : tx.description },
    tx.fromAccount && { label: "From Account", value: tx.fromAccount.accountName + " · " + tx.fromAccount.accountNumber },
    tx.toAccount && { label: "To Account", value: tx.toAccount.accountName + " · " + tx.toAccount.accountNumber },
    Number(tx.fee || 0) > 0 && { label: "Transaction Fee", value: formatCurrency(tx.fee) },
    tx.balanceAfter !== undefined && { label: "Balance After", value: formatCurrency(tx.balanceAfter) },
    tx.notes && { label: "Notes", value: tx.notes },
  ];

  type Field = { label: string; value: any; badge?: boolean; copy?: boolean };
  const fieldList = fields.filter(Boolean) as Field[];

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <Link href="/transactions" className="inline-flex items-center gap-2 text-gray-500 hover:text-gray-800 text-sm font-medium">
        <ArrowLeft className="h-4 w-4" /> Back to Transactions
      </Link>

      {/* Amount Card */}
      <div className={cn("rounded-2xl p-8 text-center text-white", isCredit ? "bg-gradient-to-br from-green-500 to-green-700" : "bg-gradient-to-br from-red-500 to-red-700")}>
        <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-4">
          {isCredit ? <ArrowDownLeft className="h-8 w-8" /> : <ArrowUpRight className="h-8 w-8" />}
        </div>
        <p className="text-white/80 text-sm mb-2">{isCredit ? "Money Received" : "Money Sent"}</p>
        <p className="text-5xl font-bold">{formatCurrency(tx.amount)}</p>
        <p className="text-white/70 mt-3 text-sm">{displayCounterpartyName()}</p>
      </div>

      {/* Details */}
      <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-4">
        <h2 className="font-semibold text-gray-900 border-b border-gray-100 pb-3">Transaction Details</h2>
        {fieldList.map((f) => (
          <div key={f.label} className="flex items-start justify-between gap-4">
            <p className="text-gray-500 text-sm flex-shrink-0 w-36">{f.label}</p>
            <div className="flex items-center gap-2">
              {f.badge ? (
                <span className={cn("text-xs px-2.5 py-1 rounded-full font-semibold", getStatusBadgeColor(f.value))}>{f.value}</span>
              ) : (
                <p className="text-sm font-medium text-gray-900 text-right break-all">{f.value}</p>
              )}
              {f.copy && (
                <button onClick={copyRef} className="text-gray-400 hover:text-blue-600">
                  {copied ? <CheckCircle className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Link href="/transfers" className="flex-1 text-center py-3 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50">
          Make Transfer
        </Link>
        <Link href={`/accounts/${tx.fromAccountId || tx.toAccountId}`} className="flex-1 text-center py-3 bg-blue-700 text-white rounded-xl text-sm font-semibold hover:bg-blue-800">
          View Account
        </Link>
      </div>
    </div>
  );
}
