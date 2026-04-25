"use client";

import { useEffect, useState } from "react";
import { CreditCard, Lock, Unlock, PlusCircle, ShieldAlert, Settings, Eye, EyeOff, Trash2 } from "lucide-react";
import { formatDate, getStatusBadgeColor } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Card as PrismaCard, Account as PrismaAccount } from '@prisma/client';
import ConfirmDialog from "@/components/ConfirmDialog";

export default function CardsPage() {
  type CardWithExtras = Partial<PrismaCard> & Record<string, any> & { dailyLimit?: number | any; isOnlineEnabled?: boolean; isInternational?: boolean; isContactless?: boolean };
  type AccountShort = Partial<PrismaAccount>;
  const [cards, setCards] = useState<CardWithExtras[]>([]);
  const [accounts, setAccounts] = useState<AccountShort[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedCard, setSelectedCard] = useState<any>(null);
  const [showCVV, setShowCVV] = useState<string | null>(null);
  const [newCard, setNewCard] = useState({ accountId: "", cardType: "DEBIT", cardName: "" });
  const [isCreating, setIsCreating] = useState(false);

  const load = async () => {
    const [cardsRes, accsRes] = await Promise.all([fetch("/api/cards"), fetch("/api/accounts")]);
    const cardsData = await cardsRes.json();
    const accsData = await accsRes.json();
    setCards(Array.isArray(cardsData) ? cardsData : []);
    setAccounts(Array.isArray(accsData) ? accsData : []);
    setIsLoading(false);
  };

  useEffect(() => { const t = setTimeout(() => load(), 0); return () => clearTimeout(t); }, []);

  const toggleFreeze = async (card: any) => {
    const action = card.status === "ACTIVE" ? "freeze" : card.status === "FROZEN" ? "unfreeze" : null;
    if (!action) return;
    const res = await fetch(`/api/cards/${card.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error || "Failed"); return; }
    toast.success(action === "freeze" ? "Card frozen" : "Card unfrozen");
    load();
  };

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<"block" | "delete">("block");

  const blockCard = async (cardId: string) => {
    setConfirmTarget(cardId);
    setConfirmAction("block");
    setConfirmOpen(true);
  };

  const deleteCard = async (cardId: string) => {
    setConfirmTarget(cardId);
    setConfirmAction("delete");
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    if (!confirmTarget) return;
    setConfirmOpen(false);
    
    if (confirmAction === "block") {
      const res = await fetch(`/api/cards/${confirmTarget}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "block" }) });
      if (res.ok) { toast.success("Card blocked"); load(); }
      else toast.error("Failed to block card");
    } else if (confirmAction === "delete") {
      const res = await fetch(`/api/cards/${confirmTarget}`, { method: "DELETE" });
      if (res.ok) { toast.success("Card deleted"); load(); }
      else toast.error("Failed to delete card");
    }
    setConfirmTarget(null);
  };

  const createCard = async () => {
    if (!newCard.accountId || !newCard.cardName) { toast.error("Fill all fields"); return; }
    setIsCreating(true);
    const res = await fetch("/api/cards", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newCard) });
    const data = await res.json();
    if (!res.ok) { toast.error(data.error || "Failed to create card"); }
    else { toast.success("Card created!"); setShowCreate(false); load(); }
    setIsCreating(false);
  };

  const CARD_COLORS = ["from-blue-600 to-indigo-700", "from-slate-700 to-slate-900", "from-violet-600 to-purple-700", "from-emerald-600 to-teal-700"];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Cards</h1>
          <p className="text-gray-500 text-sm mt-1">Manage your debit and virtual cards</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-blue-800">
          <PlusCircle className="h-4 w-4" /> New Card
        </button>
      </div>

      {isLoading ? (
        <div className="grid md:grid-cols-2 gap-6">{[...Array(2)].map((_, i) => <div key={i} className="h-52 bg-gray-200 rounded-2xl animate-pulse" />)}</div>
      ) : cards.length === 0 ? (
        <div className="bg-white border border-gray-100 rounded-2xl p-12 text-center">
          <CreditCard className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h3 className="font-semibold text-gray-700 mb-2">No cards yet</h3>
          <button onClick={() => setShowCreate(true)} className="bg-blue-700 text-white px-6 py-2.5 rounded-xl text-sm font-medium mt-2">Request Card</button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {cards.map((card, i) => (
            <div key={card.id} className={cn("relative rounded-2xl overflow-hidden text-white shadow-lg", card.status === "FROZEN" ? "opacity-75 grayscale" : "")}>
              <div className={cn("bg-gradient-to-br p-6", CARD_COLORS[i % CARD_COLORS.length])}>
                {/* Card Pattern */}
                <div className="absolute top-0 right-0 w-48 h-48 opacity-10 translate-x-1/3 -translate-y-1/3">
                  <div className="w-full h-full rounded-full border-8 border-white" />
                </div>

                <div className="flex items-start justify-between mb-10">
                  <div>
                    <p className="text-white/60 text-xs font-medium uppercase tracking-widest">CHAFFEY BANK</p>
                    <p className="font-bold mt-0.5">{card.cardType} Card</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {card.status === "FROZEN" && (
                      <span className="bg-blue-500/50 text-white text-xs px-2 py-0.5 rounded-full font-medium">FROZEN</span>
                    )}
                    {card.status === "BLOCKED" && (
                      <span className="bg-red-500/50 text-white text-xs px-2 py-0.5 rounded-full font-medium">BLOCKED</span>
                    )}
                    <CreditCard className="h-8 w-8 opacity-80" />
                  </div>
                </div>

                <div className="mb-4">
                  <p className="font-mono text-lg tracking-widest">
                    •••• •••• •••• {(card.cardNumber || '').slice(-4)}
                  </p>
                </div>

                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-white/60 text-xs mb-0.5">Card Holder</p>
                    <p className="font-semibold">{String(card.cardholderName || '')}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-white/60 text-xs mb-0.5">Expires</p>
                    <p className="font-medium">{card.expiryMonth?.toString().padStart(2, "0")}/{card.expiryYear?.toString().slice(-2)}</p>
                  </div>
                </div>
              </div>

              {/* Card Actions */}
              <div className="bg-white px-4 py-3 flex items-center justify-between gap-2">
                {card.status !== "BLOCKED" && (
                  <button onClick={() => toggleFreeze(card)}
                    className={cn("flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg",
                      card.status === "FROZEN" ? "bg-green-100 text-green-700 hover:bg-green-200" : "bg-blue-100 text-blue-700 hover:bg-blue-200")}>
                    {card.status === "FROZEN" ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    {card.status === "FROZEN" ? "Unfreeze" : "Freeze"}
                  </button>
                )}
                {card.status !== "BLOCKED" && (
                  <button onClick={() => blockCard(String(card.id))}
                    className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-red-100 text-red-700 hover:bg-red-200">
                    <ShieldAlert className="h-3.5 w-3.5" /> Block
                  </button>
                )}
                <button onClick={() => deleteCard(String(card.id))}
                  className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-orange-100 text-orange-700 hover:bg-orange-200">
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
                <button onClick={() => setSelectedCard(card)}
                  className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 ml-auto">
                  <Settings className="h-3.5 w-3.5" /> Limits
                </button>
              </div>

              {/* Card Details Row */}
              <div className="bg-gray-50 px-4 py-2 text-xs text-gray-500 flex justify-between">
                <span>Account: {card.account?.accountName}</span>
                <span>Issued: {formatDate(card.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Card Settings Modal */}
      {selectedCard && (
        <CardSettingsModal card={selectedCard} onClose={() => setSelectedCard(null)} onSave={() => { setSelectedCard(null); load(); toast.success("Limits updated"); }} />
      )}

      {/* Create Card Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-bold text-gray-900 mb-5">Request New Card</h2>
            <div className="space-y-4">
              <div>
                <label htmlFor="accountSelect" className="text-sm font-medium text-gray-700 block mb-1.5">Link to Account</label>
                  <select id="accountSelect" value={newCard.accountId} onChange={e => setNewCard(n => ({ ...n, accountId: e.target.value }))}
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="">Select account</option>
                  {accounts.map((a) => <option key={String(a.id)} value={String(a.id)}>{a.accountName}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Card Type</label>
                <div className="flex gap-3">
                  {["DEBIT", "VIRTUAL"].map(t => (
                    <button key={t} type="button" onClick={() => setNewCard(n => ({ ...n, cardType: t }))}
                      className={cn("flex-1 py-2.5 rounded-xl border text-sm font-medium",
                        newCard.cardType === t ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-200 text-gray-600")}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Cardholder Name</label>
                <input type="text" value={newCard.cardName} onChange={e => setNewCard(n => ({ ...n, cardName: e.target.value }))}
                  placeholder="As it should appear on the card"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowCreate(false)} className="flex-1 py-3 border border-gray-300 rounded-xl text-sm font-medium text-gray-700">Cancel</button>
              <button onClick={createCard} disabled={isCreating} className="flex-1 py-3 bg-blue-700 text-white rounded-xl text-sm font-semibold hover:bg-blue-800 disabled:opacity-60">
                {isCreating ? "Creating..." : "Request Card"}
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog 
        open={confirmOpen} 
        title={confirmAction === "delete" ? "Delete Card" : "Block Card"} 
        description={confirmAction === "delete" ? "Permanently delete this card? This cannot be undone." : "Permanently block this card? This cannot be undone."} 
        confirmLabel={confirmAction === "delete" ? "Delete" : "Block"} 
        onConfirm={handleConfirm} 
        onCancel={() => setConfirmOpen(false)} 
      />
    </div>
  );
}

function CardSettingsModal({ card, onClose, onSave }: { card: Partial<PrismaCard> & Record<string, any>; onClose: () => void; onSave: () => void }) {
  const [limits, setLimits] = useState<{ dailyLimit: number; isOnlineEnabled: boolean; isInternational: boolean; isContactless: boolean }>({
    dailyLimit: Number(card.dailyLimit) || 1000,
    isOnlineEnabled: card.isOnlineEnabled ?? true,
    isInternational: card.isInternational ?? false,
    isContactless: card.isContactless ?? true,
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const res = await fetch(`/api/cards/${card.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "update-settings", ...limits }),
    });
    setSaving(false);
    if (res.ok) onSave();
    else toast.error("Failed to update");
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h2 className="text-xl font-bold text-gray-900 mb-5">Card Settings</h2>
        <p className="text-sm text-gray-500 mb-5">•••• •••• •••• {(card.cardNumber || '').slice(-4)}</p>

        <div className="space-y-5">
          <div>
            <label htmlFor="dailyLimit" className="text-sm font-medium text-gray-700 block mb-2">Daily Spending Limit</label>
            <input id="dailyLimit" type="range" min="100" max="10000" step="100" value={limits.dailyLimit}
              onChange={e => setLimits(l => ({ ...l, dailyLimit: Number(e.target.value) }))}
              className="w-full accent-blue-600" />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>$100</span>
              <span className="font-semibold text-blue-700 text-sm">${limits.dailyLimit.toLocaleString()}</span>
              <span>$10,000</span>
            </div>
          </div>

          {([
            { key: 'isOnlineEnabled', label: 'Online Purchases' },
            { key: 'isInternational', label: 'International Transactions' },
            { key: 'isContactless', label: 'Contactless Payments' },
          ] as const).map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">{label}</span>
              <button onClick={() => setLimits(l => ({ ...l, [key]: !l[key as keyof typeof l] }))}
                className={cn("relative inline-flex h-6 w-11 items-center rounded-full transition-colors",
                  limits[key as keyof typeof limits] ? "bg-blue-600" : "bg-gray-200")}
                aria-label={`Toggle ${label}`}>
                <span className={cn("inline-block h-4 w-4 transform rounded-full bg-white transition-transform",
                  limits[key as keyof typeof limits] ? "translate-x-6" : "translate-x-1")} />
              </button>
            </div>
          ))}
        </div>

        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className="flex-1 py-3 border border-gray-300 rounded-xl text-sm font-medium text-gray-700">Cancel</button>
          <button onClick={save} disabled={saving} className="flex-1 py-3 bg-blue-700 text-white rounded-xl text-sm font-semibold hover:bg-blue-800 disabled:opacity-60">
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>
    </div>
  );
}
