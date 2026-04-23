"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Wallet,
  ArrowRightLeft,
  CreditCard,
  Receipt,
  PiggyBank,
  Users,
  Bell,
  Settings,
  LogOut,
  Building2,
  FileText,
  Calendar,
  HeadphonesIcon,
  ShieldCheck,
  X,
  Repeat2,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/accounts", icon: Wallet, label: "Accounts" },
  { href: "/transactions", icon: Receipt, label: "Transactions" },
  { href: "/transfers", icon: ArrowRightLeft, label: "Transfers" },
  // Bill Payments removed per request
  { href: "/cards", icon: CreditCard, label: "Cards" },
  { href: "/loans", icon: FileText, label: "Loans" },
  { href: "/beneficiaries", icon: Users, label: "Beneficiaries" },
  { href: "/statements", icon: FileText, label: "Statements" },
  { href: "/notifications", icon: Bell, label: "Notifications" },
];

const bottomItems = [
  { href: "/settings", icon: Settings, label: "Settings" },
  { href: "/support", icon: HeadphonesIcon, label: "Support" },
  { href: "/support/contact", icon: MessageSquare, label: "Contact Us" },
];

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  userRole?: string;
}

export default function Sidebar({ isOpen, onClose, userRole }: SidebarProps) {
  const pathname = usePathname();
  const [pendingTransferCount, setPendingTransferCount] = useState(0);

  useEffect(() => {
    if (userRole !== "ADMIN") return;

    const fetchPendingTransfers = async () => {
      try {
        const response = await fetch("/api/admin/transfers/count");
        if (response.ok) {
          const data = await response.json();
          setPendingTransferCount(data.count || 0);
        }
      } catch (error) {
        console.error("Failed to fetch pending transfers count:", error);
      }
    };

    fetchPendingTransfers();
    // Refresh every 30 seconds
    const interval = setInterval(fetchPendingTransfers, 30000);
    return () => clearInterval(interval);
  }, [userRole]);

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };

  return (
    <>
      {/* Overlay (mobile) */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 h-full w-64 bg-gray-900 text-white z-50 flex flex-col transition-transform duration-300",
          "lg:translate-x-0 lg:static lg:z-auto",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <span className="font-bold text-lg">CHAFFEY BANK</span>
          </Link>
          <button
            onClick={onClose}
            className="lg:hidden text-gray-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all",
                isActive(item.href)
                  ? "bg-blue-600 text-white"
                  : "text-gray-300 hover:bg-gray-800 hover:text-white"
              )}
            >
              <item.icon className="h-4 w-4 flex-shrink-0" />
              {item.label}
            </Link>
          ))}

          {/* Admin section */}
          {userRole === "ADMIN" && (
            <>
              <div className="pt-4 pb-2">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider px-3 flex items-center gap-2">
                  <ShieldCheck className="h-3 w-3" />
                  Admin
                </p>
              </div>
              {[
                { href: "/admin", icon: ShieldCheck, label: "Dashboard", exact: true },
                { href: "/admin/users", icon: Users, label: "Users", exact: false },
                { href: "/admin/loans", icon: FileText, label: "Loans", exact: false },
                { href: "/admin/transactions", icon: Receipt, label: "Transactions", exact: false },
                { href: "/admin/kyc", icon: ShieldCheck, label: "KYC Review", exact: false },
                { href: "/admin/messages", icon: MessageSquare, label: "Messages", exact: false },
                { href: "/platform/transfer-requests", icon: Repeat2, label: "Transfer Requests", exact: false },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all",
                    item.exact
                      ? pathname === item.href
                        ? "bg-purple-600 text-white"
                        : "text-gray-300 hover:bg-gray-800 hover:text-white"
                      : pathname === item.href
                      ? "bg-purple-600 text-white"
                      : "text-gray-300 hover:bg-gray-800 hover:text-white"
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                  {item.href === "/platform/transfer-requests" && pendingTransferCount > 0 && (
                    <span className="ml-auto bg-red-500 text-white text-xs font-semibold px-2 py-0.5 rounded-full">
                      {pendingTransferCount}
                    </span>
                  )}
                </Link>
              ))}
            </>
          )}
        </nav>

        {/* Bottom items */}
        <div className="border-t border-gray-700 p-3 space-y-1">
          {bottomItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all",
                isActive(item.href)
                  ? "bg-blue-600 text-white"
                  : "text-gray-300 hover:bg-gray-800 hover:text-white"
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:bg-red-900/30 hover:text-red-300 transition-all"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
