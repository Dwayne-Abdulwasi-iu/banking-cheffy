"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle, XCircle, Loader2, TrendingUp, Clock } from "lucide-react";
import { formatCurrency, formatDateTime, getStatusBadgeColor } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Transfer {
  id: string;
  reference: string;
  amount: number;
  fee: number;
  status: string;
  description: string;
  createdAt: string;
  fromAccountId?: string;
  toAccountId?: string;
}

export default function TransferRequestsPage() {
  const router = useRouter();
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    checkAuthAndLoad();
  }, []);

  async function checkAuthAndLoad() {
    try {
      // Try to load transfers - if unauthorized, it will return 401
      const res = await fetch("/api/admin/transfers/enriched");
      
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      
      if (res.ok) {
        setIsAuthorized(true);
        const data = await res.json();
        setTransfers(Array.isArray(data) ? data : []);
      } else {
        const error = await res.json();
        console.error("Failed to load transfers:", error);
        toast.error(error.error || "Failed to load transfer requests");
      }
      setIsLoading(false);
    } catch (error) {
      console.error("Error loading transfers:", error);
      toast.error("Failed to load transfer requests");
      setIsLoading(false);
    }
  }

  async function handleApprove(id: string) {
    console.log("handleApprove called with id:", id);
    setActioningId(id);
    try {
      console.log("Sending PATCH request to /api/admin/transfers/" + id);
      const res = await fetch(`/api/admin/transfers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      });

      console.log("Response received:", { status: res.status, ok: res.ok });

      if (res.ok) {
        console.log("Approval successful");
        toast.success("Transfer approved successfully");
        setTransfers(transfers.filter((t) => t.id !== id));
      } else {
        const error = await res.json();
        console.error("Approval failed:", error);
        toast.error(error.error || "Failed to approve transfer");
      }
    } catch (error) {
      console.error("Error approving transfer:", error);
      toast.error("Failed to approve transfer");
    } finally {
      setActioningId(null);
    }
  }

  async function handleDecline(id: string) {
    console.log("handleDecline called with id:", id);
    setActioningId(id);
    try {
      console.log("Sending PATCH request to /api/admin/transfers/" + id);
      const res = await fetch(`/api/admin/transfers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "decline" }),
      });

      console.log("Response received:", { status: res.status, ok: res.ok });

      if (res.ok) {
        console.log("Decline successful");
        toast.success("Transfer declined successfully");
        setTransfers(transfers.filter((t) => t.id !== id));
      } else {
        const error = await res.json();
        console.error("Decline failed:", error);
        toast.error(error.error || "Failed to decline transfer");
      }
    } catch (error) {
      console.error("Error declining transfer:", error);
      toast.error("Failed to decline transfer");
    } finally {
      setActioningId(null);
    }
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header Section */}
        <div className="mb-8">
          <Link href="/admin" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-4 font-medium transition-colors">
            <ArrowLeft className="h-4 w-4" />
            Back to Admin
          </Link>
          
          <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">Transfer Requests</h1>
              <p className="text-gray-600">Review and manage pending transfer requests</p>
            </div>
            <div className="mt-4 md:mt-0">
              <div className="bg-white px-6 py-3 rounded-xl border border-gray-200 shadow-sm">
                <p className="text-sm text-gray-600 mb-1">Pending Requests</p>
                <p className="text-3xl font-bold text-blue-600">{transfers.length}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        {!isLoading && transfers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Total Amount</p>
                  <p className="text-2xl font-bold text-gray-900 mt-2">
                    {formatCurrency(transfers.reduce((sum, t) => sum + t.amount, 0))}
                  </p>
                </div>
                <TrendingUp className="h-10 w-10 text-blue-100 rounded-lg p-2 bg-blue-50" />
              </div>
            </div>
            
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Total Fees</p>
                  <p className="text-2xl font-bold text-gray-900 mt-2">
                    {formatCurrency(transfers.reduce((sum, t) => sum + t.fee, 0))}
                  </p>
                </div>
                <Clock className="h-10 w-10 text-orange-100 rounded-lg p-2 bg-orange-50" />
              </div>
            </div>
            
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Requests</p>
                  <p className="text-2xl font-bold text-gray-900 mt-2">{transfers.length}</p>
                </div>
                <CheckCircle className="h-10 w-10 text-green-100 rounded-lg p-2 bg-green-50" />
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        {isLoading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center shadow-sm">
            <div className="flex justify-center mb-4">
              <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
            </div>
            <p className="text-gray-600">Loading transfer requests...</p>
          </div>
        ) : transfers.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-16 text-center shadow-sm">
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="h-10 w-10 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">No Pending Transfers</h2>
            <p className="text-gray-600 mb-6 text-lg">All transfer requests have been processed.</p>
            <p className="text-sm text-gray-500">Check back later for new transfer requests to review.</p>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            {/* Table Header */}
            <div className="hidden md:grid grid-cols-12 gap-4 px-6 py-4 bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200">
              <div className="col-span-1">
                <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">Reference</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">From</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">To</p>
              </div>
              <div className="col-span-1">
                <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">Date</p>
              </div>
              <div className="col-span-2 text-right">
                <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">Amount</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">Description</p>
              </div>
              <div className="col-span-2 text-right">
                <p className="text-xs font-semibold text-gray-700 uppercase tracking-wider">Actions</p>
              </div>
            </div>

            {/* Table Body */}
            {transfers.map((transfer, idx) => (
              <div
                key={transfer.id}
                className={cn(
                  "hidden md:grid grid-cols-12 gap-4 px-6 py-5 items-center transition-all hover:bg-blue-50",
                  idx !== transfers.length - 1 && "border-b border-gray-100"
                )}
              >
                {/* Reference */}
                <div className="col-span-1">
                  <p className="font-mono text-sm font-semibold text-blue-600">
                    {transfer.reference}
                  </p>
                </div>

                {/* From Account */}
                <div className="col-span-2">
                  <p className="font-medium text-gray-900 text-sm">From Account</p>
                  <p className="text-gray-500 text-xs mt-0.5">
                    {transfer.fromAccountId?.slice(0, 12)}...
                  </p>
                </div>

                {/* To Account */}
                <div className="col-span-2">
                  <p className="font-medium text-gray-900 text-sm">To Account</p>
                  <p className="text-gray-500 text-xs mt-0.5">
                    {transfer.toAccountId ? `${transfer.toAccountId.slice(0, 12)}...` : "External"}
                  </p>
                </div>

                {/* Date */}
                <div className="col-span-1">
                  <p className="text-sm text-gray-700">
                    {formatDateTime(transfer.createdAt).split(" ")[0]}
                  </p>
                </div>

                {/* Amount */}
                <div className="col-span-2 text-right">
                  <p className="font-bold text-gray-900 text-sm">
                    {formatCurrency(transfer.amount)}
                  </p>
                  {transfer.fee > 0 && (
                    <p className="text-xs text-gray-500 mt-0.5">
                      Fee: {formatCurrency(transfer.fee)}
                    </p>
                  )}
                </div>

                {/* Description */}
                <div className="col-span-2">
                  <p className="text-sm text-gray-600 truncate">
                    {transfer.description || "—"}
                  </p>
                </div>

                {/* Actions */}
                <div className="col-span-2 flex justify-end gap-2">
                  <button
                    onClick={() => handleApprove(transfer.id)}
                    disabled={actioningId === transfer.id}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white text-sm font-semibold rounded-lg transition-all shadow-sm hover:shadow-md active:scale-95"
                  >
                    {actioningId === transfer.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle className="h-4 w-4" />
                    )}
                    Approve
                  </button>
                  <button
                    onClick={() => handleDecline(transfer.id)}
                    disabled={actioningId === transfer.id}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white text-sm font-semibold rounded-lg transition-all shadow-sm hover:shadow-md active:scale-95"
                  >
                    {actioningId === transfer.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    Decline
                  </button>
                </div>
              </div>
            ))}

            {/* Mobile View */}
            <div className="md:hidden space-y-3 p-4">
              {transfers.map((transfer) => (
                <div
                  key={transfer.id}
                  className="bg-gray-50 border border-gray-200 rounded-lg p-4"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <p className="font-semibold text-gray-900">{transfer.reference}</p>
                      <p className="text-sm text-gray-600 mt-1">{formatCurrency(transfer.amount)}</p>
                    </div>
                    <span className="text-xs bg-blue-100 text-blue-700 px-3 py-1 rounded-full font-medium">
                      {transfer.status}
                    </span>
                  </div>
                  
                  <p className="text-xs text-gray-500 mb-3">
                    {formatDateTime(transfer.createdAt)}
                  </p>
                  
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleApprove(transfer.id)}
                      disabled={actioningId === transfer.id}
                      className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white text-xs font-semibold rounded-lg transition-all"
                    >
                      {actioningId === transfer.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <CheckCircle className="h-3 w-3" />
                      )}
                      Approve
                    </button>
                    <button
                      onClick={() => handleDecline(transfer.id)}
                      disabled={actioningId === transfer.id}
                      className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white text-xs font-semibold rounded-lg transition-all"
                    >
                      {actioningId === transfer.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <XCircle className="h-3 w-3" />
                      )}
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
