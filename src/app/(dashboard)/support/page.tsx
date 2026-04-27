"use client";

import { useState } from "react";

export const dynamic = 'force-dynamic';

export default function SupportPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-2xl font-bold">Help & Support</h1>
      <p className="text-sm text-gray-500 mt-2">If you need help, open a ticket and our support team will respond.</p>

      <div className="mt-6">
        {submitted ? (
          <div className="p-4 bg-green-50 rounded">Ticket submitted. We will respond shortly.</div>
        ) : (
          <button onClick={() => setSubmitted(true)} className="px-4 py-2 bg-blue-600 text-white rounded">Submit Test Ticket</button>
        )}
      </div>
    </div>
  );
}
