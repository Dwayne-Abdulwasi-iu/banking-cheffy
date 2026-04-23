"use client";

import React, { useState } from "react";

export default function SetupControls() {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function check() {
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch('/api/admin/setup', { method: 'GET' });
      const j = await res.json();
      setStatus(JSON.stringify(j, null, 2));
    } catch (e) {
      setStatus(String(e));
    } finally { setLoading(false); }
  }

  async function run() {
    if (!confirm('This will create initial admin and sample data (if missing). Continue?')) return;
    setLoading(true); setStatus(null);
    try {
      const res = await fetch('/api/admin/setup', { method: 'POST' });
      const j = await res.json();
      setStatus(JSON.stringify(j, null, 2));
    } catch (e) { setStatus(String(e)); } finally { setLoading(false); }
  }

  return (
    <div className="bg-white border border-gray-100 rounded-xl p-4 space-y-3">
      <div className="flex gap-2">
        <button onClick={check} disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded">Check DB</button>
        <button onClick={run} disabled={loading} className="px-4 py-2 bg-green-600 text-white rounded">Initialize DB</button>
      </div>
      <div>
        <pre className="bg-gray-50 p-3 rounded text-xs whitespace-pre-wrap">{status ?? 'No status yet'}</pre>
      </div>
    </div>
  );
}
