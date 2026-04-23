import React from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function PlatformPage() {
  // Admin-only guard (server-side)
  const session = await getServerSession(authOptions);
  if (!session) return redirect('/login');
  if ((session.user as any)?.role !== 'ADMIN') return redirect('/');

  // Server component fetches pending transfers
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || ""}/api/admin/transfers`, { cache: "no-store" });
  const pending = await res.json();

  return (
    <div className="max-w-5xl mx-auto py-12">
      <h1 className="text-2xl font-bold">Platform — Transfer Requests</h1>
      <p className="text-gray-500 text-sm mb-6">Approve or decline pending internal transfers</p>
      <div className="space-y-4">
        {Array.isArray(pending) && pending.length > 0 ? pending.map((t: any) => (
          <div key={t.id} className="bg-white border border-gray-100 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-500">{new Date(t.createdAt).toLocaleString()}</div>
              <div className="font-semibold">{t.reference} — {t.type}</div>
              <div className="text-sm text-gray-700">
                From: {t.fromAccount?.accountName || t.fromAccountId} → To: {t.toAccount?.accountName || t.toAccountId}
                {(!t.toAccount && t.metadata && (t.metadata.externalAccountNumber || t.metadata.externalBankName)) && (
                  <div className="text-xs text-gray-500">External: {t.metadata.externalAccountNumber || ''} {t.metadata.externalBankName ? `(${t.metadata.externalBankName})` : ''}</div>
                )}
                {(t.beneficiaryId && !t.toAccount) && (
                  <div className="text-xs text-gray-500">Beneficiary ID: {t.beneficiaryId}</div>
                )}
              </div>
              <div className="text-sm text-gray-900">{t.description}</div>
            </div>
            <div className="flex gap-2">
              <button data-id={t.id} data-action="approve" className="py-2 px-3 bg-green-600 text-white rounded-lg approve-btn">Approve</button>
              <button data-id={t.id} data-action="decline" className="py-2 px-3 bg-red-600 text-white rounded-lg decline-btn">Decline</button>
            </div>
          </div>
        )) : (
          <div className="text-gray-500">No pending transfer requests</div>
        )}
      </div>

      <script dangerouslySetInnerHTML={{ __html: `
        document.addEventListener('click', async (e) => {
          var el = e.target;
          while (el && el.tagName !== 'BUTTON') el = el.parentElement;
          if (!el) return;
          var id = el.getAttribute('data-id'); var action = el.getAttribute('data-action');
          if (!id || !action) return;
          el.disabled = true;
          try {
            var res = await fetch('/api/admin/transfers/' + id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: action }) });
            var j = await res.json();
            if (!res.ok) alert(j.error || 'Action failed'); else location.reload();
          } catch (err) { alert('Request failed'); }
        });
      ` }} />
    </div>
  );
}
