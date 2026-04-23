"use client";

import { useState } from "react";
import { MessageSquare, Phone, Mail, Clock, ChevronDown, ChevronUp, Send } from "lucide-react";
import { toast } from "sonner";

const FAQS = [
  { q: "How do I transfer money to another bank?", a: "Go to Transfers, select 'New Recipient', enter the recipient's account number and bank details, then enter the amount. External transfers have a $2.50 fee and a $10,000 daily limit." },
  { q: "How long do transfers take?", a: "Internal transfers (between your own CHAFFEY BANK accounts) are instant. External transfers typically take 1-3 business days depending on the receiving bank." },
  { q: "How do I freeze my card?", a: "Go to Cards, find your card, and click the 'Freeze' button. Your card will be temporarily disabled. You can unfreeze it at any time." },
  { q: "What is 2FA and how do I enable it?", a: "Two-Factor Authentication (2FA) adds an extra layer of security. Go to Settings > Security, click 'Enable 2FA', and scan the QR code with an authenticator app like Google Authenticator or Authy." },
  { q: "How do I apply for a loan?", a: "Go to Loans, click 'Apply for Loan', select the loan type, enter the amount and term, and fill in your application details. We review applications within 24 hours." },
  { q: "How do I verify my identity (KYC)?", a: "Go to Settings > Verification (KYC), select your document type, and fill in the required information. Verification typically takes 24-48 hours." },
];

const CATEGORIES = ["Account Issues", "Transfers & Payments", "Cards", "Loans", "Security", "Technical Issue", "Other"];

export default function SupportPage() {
  const [openFAQ, setOpenFAQ] = useState<number | null>(null);
  const [form, setForm] = useState({ subject: "", category: "", description: "", priority: "MEDIUM" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [ticketRef, setTicketRef] = useState<string | null>(null);

  const submit = async () => {
    if (!form.subject || !form.category || !form.description) { toast.error("Please fill all fields"); return; }
    setIsSubmitting(true);
    const res = await fetch("/api/support", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form),
    });
    if (res.ok) {
      // generate a stable reference once and show it
      const ref = Math.random().toString(36).slice(2, 10).toUpperCase();
      setTicketRef(ref);
      setSubmitted(true);
      toast.success("Ticket submitted! We'll respond within 24 hours.");
    } else toast.error("Failed to submit ticket. Please try again.");
    setIsSubmitting(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Help & Support</h1>
        <p className="text-gray-500 text-sm mt-1">We're here to help you 24/7</p>
      </div>

      {/* Contact Cards */}
      <div className="grid md:grid-cols-3 gap-4">
        {[
          { icon: Phone, label: "Call Us", value: "+1 (800) 555-0199", sub: "Mon-Fri 8am-8pm EST", color: "bg-blue-100 text-blue-700" },
          { icon: Mail, label: "Email", value: "support@chaffeybank.com", sub: "Response within 24h", color: "bg-green-100 text-green-700" },
          { icon: Clock, label: "Live Chat", value: "Available Now", sub: "Avg. wait: 2 minutes", color: "bg-purple-100 text-purple-700" },
        ].map(c => (
          <div key={c.label} className="bg-white border border-gray-100 rounded-2xl p-5 text-center">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3 ${c.color}`}>
              <c.icon className="h-6 w-6" />
            </div>
            <p className="font-semibold text-gray-900">{c.label}</p>
            <p className="text-blue-700 font-medium text-sm mt-1">{c.value}</p>
            <p className="text-gray-400 text-xs mt-0.5">{c.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        {/* FAQs */}
        <div className="bg-white border border-gray-100 rounded-2xl p-6">
          <h2 className="font-semibold text-gray-900 mb-4">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQS.map((faq, i) => (
              <div key={i} className="border border-gray-100 rounded-xl overflow-hidden">
                <button onClick={() => setOpenFAQ(openFAQ === i ? null : i)}
                  className="w-full flex items-start justify-between p-4 text-left hover:bg-gray-50 transition-colors">
                  <p className="font-medium text-gray-900 text-sm pr-4">{faq.q}</p>
                  {openFAQ === i ? <ChevronUp className="h-4 w-4 text-gray-400 flex-shrink-0" /> : <ChevronDown className="h-4 w-4 text-gray-400 flex-shrink-0" />}
                </button>
                {openFAQ === i && (
                  <div className="px-4 pb-4">
                    <p className="text-gray-600 text-sm">{faq.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Ticket Form */}
        <div className="bg-white border border-gray-100 rounded-2xl p-6">
          <h2 className="font-semibold text-gray-900 mb-4">Submit a Support Ticket</h2>
          {submitted ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <MessageSquare className="h-8 w-8 text-green-600" />
              </div>
              <p className="font-semibold text-gray-900">Ticket Submitted!</p>
              <p className="text-sm text-gray-500 mt-2">We'll get back to you within 24 hours via email. Reference: #{ticketRef}</p>
              <button onClick={() => { setSubmitted(false); setForm({ subject: "", category: "", description: "", priority: "MEDIUM" }); }}
                className="mt-4 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
                Submit Another
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Category</label>
                <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">Select category</option>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Subject</label>
                <input type="text" value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
                  placeholder="Brief description of your issue"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Priority</label>
                <div className="flex gap-2">
                  {["LOW", "MEDIUM", "HIGH"].map(p => (
                    <button key={p} type="button" onClick={() => setForm(f => ({ ...f, priority: p }))}
                      className={`flex-1 py-2 rounded-lg text-xs font-medium border transition-all ${form.priority === p
                        ? p === "HIGH" ? "border-red-500 bg-red-50 text-red-700" : p === "MEDIUM" ? "border-yellow-500 bg-yellow-50 text-yellow-700" : "border-gray-400 bg-gray-100 text-gray-700"
                        : "border-gray-200 text-gray-500"}`}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Description</label>
                <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  rows={4} placeholder="Describe your issue in detail..."
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              </div>
              <button onClick={submit} disabled={isSubmitting}
                className="w-full py-3 bg-blue-700 text-white rounded-xl font-semibold hover:bg-blue-800 disabled:opacity-60 flex items-center justify-center gap-2">
                <Send className="h-4 w-4" /> {isSubmitting ? "Submitting..." : "Submit Ticket"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
