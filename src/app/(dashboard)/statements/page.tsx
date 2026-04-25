"use client";

import { useEffect, useState, useCallback } from "react";
import { Download, FileText } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Account, Transaction as PrismaTransaction } from '@prisma/client';
import { toast } from "sonner";

export default function StatementsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccount, setSelectedAccount] = useState("");
  const [period, setPeriod] = useState("30");
  const [transactions, setTransactions] = useState<PrismaTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadTx = useCallback(async () => {
    setIsLoading(true);
    const from = new Date(); 
    from.setDate(from.getDate() - parseInt(period));
    const params = new URLSearchParams({ accountId: selectedAccount, from: from.toISOString(), limit: "100" });
    const res = await fetch(`/api/transactions?${params}`);
    const data = await res.json();
    setTransactions(data.transactions || []);
    setIsLoading(false);
  }, [selectedAccount, period]);

  useEffect(() => { 
    fetch("/api/accounts")
      .then(r => r.json())
      .then(d => { 
        const accs = Array.isArray(d) ? d : []; 
        setAccounts(accs); 
        if (accs.length > 0) setSelectedAccount(accs[0].id); 
      }); 
  }, []);

  useEffect(() => { 
    if (selectedAccount) loadTx(); 
  }, [selectedAccount, period, loadTx]);

  const downloadPDF = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    const account = accounts.find((a: Account) => a.id === selectedAccount);

    doc.setFontSize(20); 
    doc.text("CHAFFEY BANK", 20, 20);
    doc.setFontSize(12); 
    doc.text("Account Statement", 20, 30);
    doc.text(`Account: ${account?.accountName} (${account?.accountNumber})`, 20, 40);
    doc.text(`Period: Last ${period} days`, 20, 50);
    doc.text(`Generated: ${formatDate(new Date().toISOString())}`, 20, 60);

    doc.setFontSize(10);
    let y = 75;
    doc.text("Date", 20, y); 
    doc.text("Description", 50, y); 
    doc.text("Type", 120, y); 
    doc.text("Amount", 175, y);
    y += 5; 
    doc.line(20, y, 190, y); 
    y += 5;

    const totalIn = transactions
      .filter((t: PrismaTransaction) => ["DEPOSIT","INTEREST","REFUND","CREDIT"].includes(t.type))
      .reduce((s: number, t: PrismaTransaction) => s + Number(t.amount || 0), 0);
    const totalOut = transactions
      .filter((t: PrismaTransaction) => !["DEPOSIT","INTEREST","REFUND","CREDIT"].includes(t.type))
      .reduce((s: number, t: PrismaTransaction) => s + Number(t.amount || 0), 0);

    transactions.forEach((tx: PrismaTransaction) => {
      if (y > 270) { doc.addPage(); y = 20; }
      const isCredit = ["DEPOSIT","INTEREST","REFUND","CREDIT"].includes(tx.type);
      doc.text(formatDate(tx.createdAt), 20, y);
      doc.text((tx.description || '').slice(0, 35), 50, y);
      doc.text(tx.type.replace(/_/g, " "), 120, y);
      doc.setTextColor(isCredit ? 0 : 200, isCredit ? 150 : 0, 0);
      doc.text(`${isCredit ? "+" : "-"}$${Number(tx.amount || 0).toFixed(2)}`, 175, y);
      doc.setTextColor(0, 0, 0);
      y += 7;
    });

    y += 5; 
    doc.line(20, y, 190, y); 
    y += 7;
    doc.text(`Total Credits: +$${totalIn.toFixed(2)}`, 20, y); 
    y += 6;
    doc.text(`Total Debits: -$${totalOut.toFixed(2)}`, 20, y); 
    y += 6;
    doc.setFontSize(12); 
    doc.text(`Net: $${(totalIn - totalOut).toFixed(2)}`, 20, y);

    doc.save(`statement-${account?.accountName}-${period}days.pdf`);
    toast.success("Statement downloaded!");
  };

  const account = accounts.find((a: Account) => a.id === selectedAccount);
  const totalIn = transactions
    .filter((t: PrismaTransaction) => ["DEPOSIT","INTEREST","REFUND","CREDIT"].includes(t.type))
    .reduce((s: number, t: PrismaTransaction) => s + Number(t.amount || 0), 0);
  const totalOut = transactions
    .filter((t: PrismaTransaction) => !["DEPOSIT","INTEREST","REFUND","CREDIT"].includes(t.type))
    .reduce((s: number, t: PrismaTransaction) => s + Number(t.amount || 0), 0);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Account Statements</h1>
          <p className="text-gray-500 text-sm mt-1">View and download your transaction history</p>
        </div>
        <button onClick={downloadPDF} disabled={transactions.length === 0}
          className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-blue-800 disabled:opacity-50">
          <Download className="h-4 w-4" /> Download PDF
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <select value={selectedAccount} onChange={e => setSelectedAccount(e.target.value)}
          className="flex-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="Select account">
          {accounts.map((a: Account) => <option key={a.id} value={a.id}>{a.accountName}</option>)}
        </select>
        <select value={period} onChange={e => setPeriod(e.target.value)}
          className="px-3 py-2.5 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="Select time period">
          <option value="30">Last 30 days</option>
          <option value="60">Last 60 days</option>
          <option value="90">Last 90 days</option>
          <option value="365">Last 12 months</option>
        </select>
      </div>

      {/* Summary */}
      {account && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Opening Balance", value: formatCurrency(account.balance), color: "text-gray-900" },
            { label: "Total Credits", value: `+${formatCurrency(totalIn)}`, color: "text-green-600" },
            { label: "Total Debits", value: `-${formatCurrency(totalOut)}`, color: "text-red-600" },
          ].map(s => (
            <div key={s.label} className="bg-white border border-gray-100 rounded-2xl p-5">
              <p className="text-gray-400 text-xs">{s.label}</p>
              <p className={`text-xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Transactions */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">{transactions.length} transactions in period</h2>
        </div>
        {isLoading ? (
          <div className="p-6 space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="h-14 bg-gray-100 rounded-xl animate-pulse" />)}</div>
        ) : transactions.length === 0 ? (
          <div className="py-16 text-center text-gray-400"><FileText className="h-12 w-12 mx-auto mb-3 opacity-20" /><p>No transactions in this period</p></div>
        ) : (
          <div className="divide-y divide-gray-50">
            {transactions.map((tx: PrismaTransaction) => {
              const isCredit = ["DEPOSIT", "INTEREST", "REFUND", "CREDIT"].includes(tx.type);
              return (
                <div key={tx.id} className="flex items-center px-6 py-3 hover:bg-gray-50">
                  <div className="w-28 text-xs text-gray-500">{formatDate(tx.createdAt)}</div>
                  <div className="flex-1"><p className="text-sm text-gray-900">{tx.description}</p><p className="text-xs text-gray-400">{tx.type.replace(/_/g, " ")}</p></div>
                  <div className={`text-sm font-semibold ${isCredit ? "text-green-600" : "text-red-600"}`}>
                    {isCredit ? "+" : "-"}{formatCurrency(tx.amount)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
