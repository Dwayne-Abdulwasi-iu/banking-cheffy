"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCheck, Trash2, Info, AlertCircle, DollarSign, ShieldAlert, Star } from "lucide-react";
import { formatDateTime, getStatusBadgeColor } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { Notification } from '@prisma/client';
import type { ComponentType } from 'react';
import { toast } from "sonner";

const TYPE_ICONS: Record<string, ComponentType<any>> = {
  TRANSACTION: DollarSign,
  SECURITY: ShieldAlert,
  ACCOUNT: Info,
  LOAN: Star,
  GENERAL: Bell,
};

const TYPE_COLORS: Record<string, string> = {
  TRANSACTION: "bg-green-100 text-green-600",
  SECURITY: "bg-red-100 text-red-600",
  ACCOUNT: "bg-blue-100 text-blue-600",
  LOAN: "bg-purple-100 text-purple-600",
  GENERAL: "bg-gray-100 text-gray-600",
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [isLoading, setIsLoading] = useState(true);

  const load = async () => {
    const res = await fetch("/api/notifications?limit=50");
    const data = await res.json();
    setNotifications(data.notifications || []);
    setIsLoading(false);
  };

  useEffect(() => { const t = setTimeout(() => load(), 0); return () => clearTimeout(t); }, []);

  const markAllRead = async () => {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "mark-all-read" }) });
    setNotifications(n => n.map(item => ({ ...item, isRead: true })));
    toast.success("All notifications marked as read");
  };

  const markRead = async (id: string) => {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: "mark-read" }) });
    setNotifications(n => n.map(item => item.id === id ? { ...item, isRead: true } : item));
  };

  const deleteNotif = async (id: string) => {
    await fetch(`/api/notifications?id=${id}`, { method: "DELETE" });
    setNotifications(n => n.filter(item => item.id !== id));
    toast.success("Notification deleted");
  };

  const displayed = filter === "UNREAD" ? notifications.filter(n => !n.isRead) : notifications;
  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="text-gray-500 text-sm mt-1">
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}` : "All caught up!"}
          </p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="flex items-center gap-2 text-sm font-medium text-blue-700 hover:text-blue-800 border border-blue-200 px-3 py-2 rounded-lg hover:bg-blue-50">
            <CheckCheck className="h-4 w-4" /> Mark all read
          </button>
        )}
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {(["ALL", "UNREAD"] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all",
              filter === f ? "bg-blue-700 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50")}>
            {f} {f === "UNREAD" && unreadCount > 0 && `(${unreadCount})`}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[...Array(5)].map((_, i) => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}</div>
      ) : displayed.length === 0 ? (
        <div className="bg-white border border-gray-100 rounded-2xl p-16 text-center">
          <Bell className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <p className="font-medium text-gray-500">{filter === "UNREAD" ? "No unread notifications" : "No notifications yet"}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {displayed.map((notif) => {
            const Icon = TYPE_ICONS[notif.type] || Bell;
            const colorClass = TYPE_COLORS[notif.type] || TYPE_COLORS.GENERAL;
            return (
              <div key={notif.id}
                className={cn("flex items-start gap-4 p-4 rounded-xl border transition-all cursor-pointer group",
                  notif.isRead ? "bg-white border-gray-100" : "bg-blue-50/50 border-blue-100")}
                onClick={() => !notif.isRead && markRead(notif.id)}>
                <div className={cn("w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5", colorClass)}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={cn("text-sm font-semibold", notif.isRead ? "text-gray-700" : "text-gray-900")}>{notif.title}</p>
                    {!notif.isRead && <div className="w-2 h-2 bg-blue-600 rounded-full mt-1.5 flex-shrink-0" />}
                  </div>
                  <p className="text-gray-500 text-sm mt-0.5">{notif.message}</p>
                  <p className="text-gray-400 text-xs mt-1">{formatDateTime(notif.createdAt)}</p>
                </div>
                <button onClick={e => { e.stopPropagation(); deleteNotif(notif.id); }}
                  className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-all">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
