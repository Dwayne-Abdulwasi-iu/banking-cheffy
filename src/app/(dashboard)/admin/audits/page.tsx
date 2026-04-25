"use client";

import { useEffect, useState, useCallback } from "react";
import { format } from "date-fns";
import { Search } from "lucide-react";

export default function AdminAuditsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), q, limit: "20" });
    const res = await fetch(`/api/admin/audits?${params.toString()}`);
    if (!res.ok) { setLoading(false); return; }
    const data = await res.json();
    setItems(data.items || []);
    setTotal(data.total || 0);
    setLoading(false);
  }, [page, q]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Audit Logs</h1>
        <p className="text-sm text-gray-500">{total} records</p>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input value={q} onChange={e => { setQ(e.target.value); setPage(1); }} placeholder="Search action, entity, error..." className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm" />
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
        <div className="px-6 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider bg-gray-50">Logs</div>
        {loading ? (
          <div className="p-6 space-y-3">{[...Array(6)].map((_, i) => <div key={i} className="h-12 bg-gray-100 rounded-xl animate-pulse" />)}</div>
        ) : (
          <div className="divide-y">
            {items.map(it => (
              <div key={it.id} className="px-6 py-4">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <div className="font-medium text-sm">{it.action} — {it.entity || ""} {it.entityId ? `(${it.entityId})` : ""}</div>
                    <div className="text-xs text-gray-500">User: {it.userId || "system"} • {it.ipAddress || "-"} • {it.userAgent ? it.userAgent.slice(0, 80) : "-"}</div>
                  </div>
                  <div className="text-right text-xs text-gray-400">{format(new Date(it.createdAt), 'yyyy-MM-dd HH:mm')}</div>
                </div>
                {it.errorMessage && <div className="mt-2 text-sm text-red-600">{it.errorMessage}</div>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-between items-center">
        <p className="text-sm text-gray-500">Showing {items.length} of {total}</p>
        <div className="flex gap-2">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 border rounded">Prev</button>
          <button onClick={() => setPage(p => p + 1)} disabled={items.length < 20} className="px-3 py-1.5 border rounded">Next</button>
        </div>
      </div>
    </div>
  );
}
