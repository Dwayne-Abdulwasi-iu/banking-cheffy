"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, ShieldCheck, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

function ResetPinContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showNewPin, setShowNewPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      toast.error("Invalid recovery link");
    }
  }, [token]);

  const handleResetPin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token) {
      toast.error("Invalid recovery link");
      return;
    }

    if (!newPin || !confirmPin) {
      toast.error("All fields are required");
      return;
    }

    if (newPin.length !== 4 || confirmPin.length !== 4) {
      toast.error("PIN must be exactly 4 digits");
      return;
    }

    if (!/^\d+$/.test(newPin)) {
      toast.error("PIN must contain only numbers");
      return;
    }

    if (newPin !== confirmPin) {
      toast.error("PINs do not match");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/pin/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPin, confirmPin }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Failed to reset PIN");
        setIsLoading(false);
        return;
      }

      toast.success("PIN reset successfully!");
      setIsSuccess(true);
      setTimeout(() => {
        router.push("/login");
      }, 2000);
    } catch (error) {
      toast.error("An error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="w-full max-w-md mx-auto min-h-screen flex items-center">
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 text-center space-y-6">
          <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto">
            <CheckCircle className="h-10 w-10 text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">PIN Reset Successful!</h1>
          <p className="text-gray-500">Your new PIN has been set. Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto min-h-screen flex items-center">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 space-y-6 w-full">
        {/* Header */}
        <div className="text-center">
          <div className="w-14 h-14 bg-orange-700 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <ShieldCheck className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Reset Your PIN</h1>
          <p className="text-gray-500 mt-1">Create a new 4-digit PIN for your account</p>
        </div>

        {!token ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 text-sm">
            <p className="font-semibold">Invalid Recovery Link</p>
            <p className="mt-1">
              The recovery link is missing or invalid. Please request a new one from{" "}
              <Link href="/settings?tab=pin" className="font-semibold underline">
                PIN Settings
              </Link>
              .
            </p>
          </div>
        ) : (
          <form onSubmit={handleResetPin} className="space-y-5">
            {/* New PIN */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                New PIN (4 digits)
              </label>
              <div className="relative">
                <input
                  type={showNewPin ? "text" : "password"}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.slice(0, 4))}
                  placeholder="0000"
                  maxLength={4}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-black text-sm tracking-widest"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPin(!showNewPin)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showNewPin ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Confirm PIN */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Confirm PIN
              </label>
              <div className="relative">
                <input
                  type={showConfirmPin ? "text" : "password"}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.slice(0, 4))}
                  placeholder="0000"
                  maxLength={4}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-black text-sm tracking-widest"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPin(!showConfirmPin)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showConfirmPin ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Info Box */}
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 text-sm text-orange-800">
              <p className="font-semibold mb-2">PIN Requirements:</p>
              <ul className="space-y-1 text-xs">
                <li>• Must be exactly 4 digits (0-9)</li>
                <li>• Cannot be all the same number (e.g., 1111)</li>
                <li>• Choose something you can remember</li>
              </ul>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-orange-700 text-white py-3 rounded-xl font-semibold hover:bg-orange-800 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isLoading ? "Resetting PIN..." : "Reset PIN"}
            </button>

            {/* Back to Login */}
            <p className="text-center text-sm text-gray-500">
              Remember your PIN?{" "}
              <Link href="/login" className="text-orange-700 font-semibold hover:underline">
                Back to Login
              </Link>
            </p>
          </form>
        )}

        {/* Footer */}
        <div className="flex items-center justify-center gap-2 text-gray-400 text-xs border-t border-gray-100 pt-6 mt-6">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>256-bit SSL encryption · FDIC Insured</span>
        </div>
      </div>
    </div>
  );
}

function ResetPinFallback() {
  return (
    <div className="w-full max-w-md mx-auto min-h-screen flex items-center">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-8 text-center space-y-6">
        <div className="h-14 w-14 bg-gray-200 rounded-2xl mx-auto animate-pulse" />
        <div className="h-6 bg-gray-200 rounded w-3/4 mx-auto animate-pulse" />
        <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto animate-pulse" />
      </div>
    </div>
  );
}

export default function ResetPinPage() {
  return (
    <Suspense fallback={<ResetPinFallback />}>
      <ResetPinContent />
    </Suspense>
  );
}
