"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Filter,
  Search,
  Eye,
  FileText,
  User,
  Calendar,
} from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/utils";

interface KycRecord {
  id: string;
  userId: string;
  documentType: string;
  documentNumber: string;
  status: string;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    createdAt: string;
  };
}

interface RejectModalProps {
  kyc: KycRecord;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

function RejectModal({ kyc, onClose, onConfirm }: RejectModalProps) {
  const [reason, setReason] = useState("");
  const presets = [
    "Document image is blurry or unreadable",
    "Document appears to be expired",
    "Name on document does not match account name",
    "Document type not accepted",
    "Incomplete document submission",
  ];

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="p-6 border-b border-gray-100">
          <h3 className="text-lg font-bold text-gray-900">Reject KYC Submission</h3>
          <p className="text-sm text-gray-600 mt-1">
            Provide a reason for rejecting{" "}
            <span className="font-medium">{kyc.user.name}&apos;s</span> verification.
          </p>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Common Reasons
            </label>
            <div className="space-y-2">
              {presets.map((p) => (
                <button
                  key={p}
                  onClick={() => setReason(p)}
                  className={`w-full text-left text-sm px-3 py-2 rounded-lg border transition ${
                    reason === p
                      ? "border-red-500 bg-red-50 text-red-700"
                      : "border-gray-200 hover:border-gray-300 text-gray-700"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              Custom Reason
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter rejection reason..."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-400 resize-none"
            />
          </div>
        </div>
        <div className="p-6 border-t border-gray-100 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 border border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(reason)}
            disabled={!reason.trim()}
            className="flex-1 py-2.5 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 disabled:opacity-50 transition"
          >
            Reject KYC
          </button>
        </div>
      </div>
    </div>
  );
}

interface DetailModalProps {
  kyc: KycRecord;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
}

function DetailModal({ kyc, onClose, onApprove, onReject }: DetailModalProps) {
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
        <div className="p-6 border-b border-gray-100 flex items-start justify-between">
          <div>
            <h3 className="text-lg font-bold text-gray-900">KYC Submission Detail</h3>
            <p className="text-sm text-gray-600 mt-0.5">Review identity verification</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl font-bold">
            ×
          </button>
        </div>
        <div className="p-6 space-y-4">
          {/* User info */}
          <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-lg">
              {kyc.user.name?.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-semibold text-gray-900">{kyc.user.name}</p>
              <p className="text-sm text-gray-600">{kyc.user.email}</p>
              <p className="text-xs text-gray-500">
                Member since {formatDate(kyc.user.createdAt)}
              </p>
            </div>
          </div>

          {/* Document details */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 border border-gray-200 rounded-xl">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Document Type</p>
              <p className="font-semibold text-gray-900 capitalize">
                {kyc.documentType.replace(/_/g, " ").toLowerCase()}
              </p>
            </div>
            <div className="p-3 border border-gray-200 rounded-xl">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Document Number</p>
              <p className="font-semibold text-gray-900">{kyc.documentNumber}</p>
            </div>
            <div className="p-3 border border-gray-200 rounded-xl">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Submitted</p>
              <p className="font-semibold text-gray-900">{formatDate(kyc.submittedAt)}</p>
            </div>
            <div className="p-3 border border-gray-200 rounded-xl">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Status</p>
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full ${
                  kyc.status === "APPROVED"
                    ? "bg-green-100 text-green-700"
                    : kyc.status === "REJECTED"
                    ? "bg-red-100 text-red-700"
                    : "bg-yellow-100 text-yellow-700"
                }`}
              >
                {kyc.status}
              </span>
            </div>
          </div>

          {kyc.rejectionReason && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
              <p className="text-xs font-semibold text-red-700 uppercase tracking-wider mb-1">
                Rejection Reason
              </p>
              <p className="text-sm text-red-700">{kyc.rejectionReason}</p>
            </div>
          )}

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
            <p className="text-xs text-amber-700 flex items-center gap-1">
              <FileText className="h-3.5 w-3.5" />
              Document files would be displayed here in production (requires secure file storage
              like AWS S3 or similar).
            </p>
          </div>
        </div>

        {kyc.status === "PENDING" && (
          <div className="p-6 border-t border-gray-100 flex gap-3">
            <button
              onClick={onReject}
              className="flex-1 py-2.5 border border-red-300 text-red-600 font-semibold rounded-xl hover:bg-red-50 transition"
            >
              Reject
            </button>
            <button
              onClick={onApprove}
              className="flex-1 py-2.5 bg-green-600 text-white font-semibold rounded-xl hover:bg-green-700 transition"
            >
              Approve
            </button>
          </div>
        )}
        {kyc.status !== "PENDING" && (
          <div className="p-6 border-t border-gray-100">
            <button
              onClick={onClose}
              className="w-full py-2.5 border border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const STATUS_OPTIONS = [
  { value: "PENDING", label: "Pending", icon: Clock, color: "yellow" },
  { value: "APPROVED", label: "Approved", icon: CheckCircle2, color: "green" },
  { value: "REJECTED", label: "Rejected", icon: XCircle, color: "red" },
  { value: "ALL", label: "All", icon: Filter, color: "gray" },
];

export default function AdminKYCPage() {
  const [kycs, setKycs] = useState<KycRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [total, setTotal] = useState(0);
  const [selectedKyc, setSelectedKyc] = useState<KycRecord | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchKycs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/kyc?status=${statusFilter}`);
      const data = await res.json();
      setKycs(data.kycs ?? []);
      setTotal(data.total ?? 0);
    } catch {
      toast.error("Failed to load KYC submissions");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchKycs();
  }, [fetchKycs]);

  const handleAction = async (action: "approve" | "reject", reason?: string) => {
    if (!selectedKyc) return;
    setActionLoading(true);
    try {
      const res = await fetch("/api/admin/kyc", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kycId: selectedKyc.id, action, rejectionReason: reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Action failed");
        return;
      }
      toast.success(`KYC ${action === "approve" ? "approved" : "rejected"} successfully`);
      setSelectedKyc(null);
      setShowRejectModal(false);
      fetchKycs();
    } catch {
      toast.error("Something went wrong");
    } finally {
      setActionLoading(false);
    }
  };

  const filtered = kycs.filter(
    (k) =>
      k.user.name?.toLowerCase().includes(search.toLowerCase()) ||
      k.user.email?.toLowerCase().includes(search.toLowerCase()) ||
      k.documentNumber?.toLowerCase().includes(search.toLowerCase())
  );

  const statusCounts = {
    PENDING: kycs.filter((k) => k.status === "PENDING").length,
    APPROVED: kycs.filter((k) => k.status === "APPROVED").length,
    REJECTED: kycs.filter((k) => k.status === "REJECTED").length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">KYC Verification</h1>
        <p className="text-gray-600 mt-1">Review and verify customer identity documents</p>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-yellow-100 rounded-xl flex items-center justify-center">
            <Clock className="h-6 w-6 text-yellow-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{statusCounts.PENDING}</p>
            <p className="text-sm text-gray-600">Pending Review</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
            <CheckCircle2 className="h-6 w-6 text-green-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{statusCounts.APPROVED}</p>
            <p className="text-sm text-gray-600">Approved</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-5 flex items-center gap-4">
          <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
            <XCircle className="h-6 w-6 text-red-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{statusCounts.REJECTED}</p>
            <p className="text-sm text-gray-600">Rejected</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Status tabs */}
          <div className="flex gap-2 flex-wrap">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setStatusFilter(opt.value)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
                  statusFilter === opt.value
                    ? "bg-blue-700 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                <opt.icon className="h-4 w-4" />
                {opt.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative flex-1 ml-auto max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customers..."
              className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <p className="text-sm text-gray-600">
            Showing <span className="font-semibold">{filtered.length}</span> of{" "}
            <span className="font-semibold">{total}</span> submissions
          </p>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <div className="w-8 h-8 border-4 border-blue-700 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-gray-500 mt-3">Loading submissions...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <ShieldCheck className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 font-medium">No KYC submissions found</p>
            <p className="text-sm text-gray-400 mt-1">
              {statusFilter === "PENDING"
                ? "No pending verifications — all caught up!"
                : "No records match the selected filter."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Document
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Submitted
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((kyc) => (
                  <tr key={kyc.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-sm flex-shrink-0">
                          {kyc.user.name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900 text-sm">{kyc.user.name}</p>
                          <p className="text-xs text-gray-500">{kyc.user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-gray-400" />
                        <div>
                          <p className="text-sm font-medium text-gray-900 capitalize">
                            {kyc.documentType.replace(/_/g, " ").toLowerCase()}
                          </p>
                          <p className="text-xs text-gray-500 font-mono">{kyc.documentNumber}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-sm text-gray-600">
                        <Calendar className="h-3.5 w-3.5 text-gray-400" />
                        {formatDate(kyc.submittedAt)}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${
                          kyc.status === "APPROVED"
                            ? "bg-green-100 text-green-700"
                            : kyc.status === "REJECTED"
                            ? "bg-red-100 text-red-700"
                            : "bg-yellow-100 text-yellow-700"
                        }`}
                      >
                        {kyc.status === "APPROVED" && <CheckCircle2 className="h-3 w-3" />}
                        {kyc.status === "REJECTED" && <XCircle className="h-3 w-3" />}
                        {kyc.status === "PENDING" && <Clock className="h-3 w-3" />}
                        {kyc.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelectedKyc(kyc)}
                          className="flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 px-2.5 py-1.5 rounded-lg hover:bg-blue-50 transition"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Review
                        </button>
                        {kyc.status === "PENDING" && (
                          <>
                            <button
                              onClick={() => {
                                setSelectedKyc(kyc);
                                handleAction("approve");
                              }}
                              disabled={actionLoading}
                              className="text-xs font-semibold text-green-700 hover:text-green-800 px-2.5 py-1.5 rounded-lg hover:bg-green-50 transition disabled:opacity-50"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => {
                                setSelectedKyc(kyc);
                                setShowRejectModal(true);
                              }}
                              disabled={actionLoading}
                              className="text-xs font-semibold text-red-600 hover:text-red-700 px-2.5 py-1.5 rounded-lg hover:bg-red-50 transition disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedKyc && !showRejectModal && (
        <DetailModal
          kyc={selectedKyc}
          onClose={() => setSelectedKyc(null)}
          onApprove={() => handleAction("approve")}
          onReject={() => setShowRejectModal(true)}
        />
      )}

      {/* Reject Modal */}
      {selectedKyc && showRejectModal && (
        <RejectModal
          kyc={selectedKyc}
          onClose={() => {
            setShowRejectModal(false);
            setSelectedKyc(null);
          }}
          onConfirm={(reason) => handleAction("reject", reason)}
        />
      )}
    </div>
  );
}
