"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { User, Lock, Shield, FileText, Camera, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "password", label: "Password", icon: Lock },
  { id: "pin", label: "PIN Management", icon: Shield },
  { id: "security", label: "Security & 2FA", icon: Shield },
  { id: "kyc", label: "Verification (KYC)", icon: FileText },
];

export default function SettingsPage() {
  const { data: session, update } = useSession();
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === "undefined") return "profile";
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get("tab") || "profile";
    } catch {
      return "profile";
    }
  });
  const [profile, setProfile] = useState({ firstName: "", lastName: "", phone: "", address: "", city: "", state: "", country: "US", postalCode: "" });
  const [password, setPassword] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [pin, setPin] = useState({ currentPin: "", newPin: "", confirmPin: "" });
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [showNewPin, setShowNewPin] = useState(false);
  const [showConfirmPin, setShowConfirmPin] = useState(false);
  const [kyc, setKyc] = useState({ documentType: "PASSPORT", documentNumber: "", dateOfBirth: "", address: "" });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [kycStatus, setKycStatus] = useState<string | null>(null);
  const [twoFAStatus, setTwoFAStatus] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [twoFACode, setTwoFACode] = useState("");
  const [showQR, setShowQR] = useState(false);

  useEffect(() => {
    fetch("/api/user").then(r => r.json()).then(data => {
      if (data.user) {
        const u = data.user;
        setProfile({ firstName: u.firstName || "", lastName: u.lastName || "", phone: u.phone || "", address: u.address || "", city: u.city || "", state: u.state || "", country: u.country || "US", postalCode: u.postalCode || "" });
        setTwoFAStatus(u.twoFactorEnabled || false);
        if (u.kyc) { setKycStatus(u.kyc.status); }
      }
      setIsLoading(false);
    });
  }, []);

  // initial tab computed in useState to avoid setState inside an effect

  const saveProfile = async () => {
    setIsSaving(true);
    const res = await fetch("/api/user", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update-profile", ...profile }),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error || "Failed to update profile");
    else { toast.success("Profile updated!"); update(); }
    setIsSaving(false);
  };

  const changePassword = async () => {
    if (password.newPassword !== password.confirmPassword) { toast.error("Passwords do not match"); return; }
    if (password.newPassword.length < 8) { toast.error("Password must be at least 8 characters"); return; }
    setIsSaving(true);
    const res = await fetch("/api/user", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "change-password", ...password }),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error || "Failed to change password");
    else { toast.success("Password changed successfully!"); setPassword({ currentPassword: "", newPassword: "", confirmPassword: "" }); }
    setIsSaving(false);
  };

  const changePin = async () => {
    if (!pin.currentPin || !pin.newPin || !pin.confirmPin) {
      toast.error("All fields are required");
      return;
    }
    if (pin.newPin !== pin.confirmPin) {
      toast.error("New PINs do not match");
      return;
    }
    if (pin.currentPin === pin.newPin) {
      toast.error("New PIN must be different from current PIN");
      return;
    }

    setIsSaving(true);
    const res = await fetch("/api/auth/pin/change", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPin: pin.currentPin, newPin: pin.newPin, confirmPin: pin.confirmPin }),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error || "Failed to change PIN");
    else {
      toast.success("PIN changed successfully!");
      setPin({ currentPin: "", newPin: "", confirmPin: "" });
    }
    setIsSaving(false);
  };

  const requestPinRecovery = async () => {
    const email = session?.user?.email;
    if (!email) return;

    setIsSaving(true);
    const res = await fetch("/api/auth/pin/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (res.ok) {
      toast.success("Recovery link sent to your email!");
    } else {
      toast.error("Failed to send recovery link");
    }
    setIsSaving(false);
  };

  const enable2FA = async () => {
    const res = await fetch("/api/auth/2fa/setup", { method: "POST" });
    const data = await res.json();
    if (data.qrCode) { setQrCode(data.qrCode); setShowQR(true); }
    else toast.error("Failed to set up 2FA");
  };

  const verify2FA = async () => {
    const res = await fetch("/api/auth/2fa/verify", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: twoFACode }),
    });
    if (res.ok) { toast.success("2FA enabled!"); setTwoFAStatus(true); setShowQR(false); }
    else toast.error("Invalid code — please try again");
  };

  const disable2FA = async () => {
    const res = await fetch("/api/auth/2fa/disable", { method: "POST" });
    if (res.ok) { toast.success("2FA disabled"); setTwoFAStatus(false); }
    else toast.error("Failed to disable 2FA");
  };

  const submitKYC = async () => {
    setIsSaving(true);
    const res = await fetch("/api/user/kyc", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(kyc),
    });
    const data = await res.json();
    if (!res.ok) toast.error(data.error || "KYC submission failed");
    else { toast.success("KYC documents submitted for review!"); setKycStatus("PENDING"); }
    setIsSaving(false);
  };

  if (isLoading) return <div className="animate-pulse space-y-4 max-w-3xl mx-auto"><div className="h-8 bg-gray-200 rounded w-1/4" /><div className="h-64 bg-gray-200 rounded-2xl" /></div>;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 text-sm mt-1">Manage your account settings and preferences</p>
      </div>

      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 overflow-x-auto">
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all",
              activeTab === tab.id ? "bg-white shadow text-blue-700" : "text-gray-600 hover:text-gray-900")}>
            <tab.icon className="h-4 w-4" /> {tab.label}
          </button>
        ))}
      </div>

      {/* Profile Tab */}
      {activeTab === "profile" && (
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-2xl font-bold">
              {profile.firstName?.[0]}{profile.lastName?.[0]}
            </div>
            <div>
              <p className="font-semibold text-gray-900">{profile.firstName} {profile.lastName}</p>
              <p className="text-gray-500 text-sm">{session?.user?.email}</p>
              <button className="text-sm text-blue-700 font-medium mt-1 flex items-center gap-1 hover:underline">
                <Camera className="h-3 w-3" /> Change photo
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              { label: "First Name", key: "firstName" },
              { label: "Last Name", key: "lastName" },
              { label: "Phone Number", key: "phone" },
              { label: "Postal Code", key: "postalCode" },
            ].map(({ label, key }) => (
              <div key={key}>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">{label}</label>
                <input type="text" value={profile[key as keyof typeof profile] as string} onChange={e => setProfile(p => ({ ...p, [key]: e.target.value }))}
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            ))}
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Address</label>
            <input type="text" value={profile.address} onChange={e => setProfile(p => ({ ...p, address: e.target.value }))}
              placeholder="Street address"
              className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>

          <div className="grid grid-cols-3 gap-4">
            {[{ label: "City", key: "city" }, { label: "State", key: "state" }, { label: "Country", key: "country" }].map(({ label, key }) => (
              <div key={key}>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">{label}</label>
                <input type="text" value={profile[key as keyof typeof profile] as string} onChange={e => setProfile(p => ({ ...p, [key]: e.target.value }))}
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            ))}
          </div>

          <button onClick={saveProfile} disabled={isSaving} className="w-full py-3 bg-blue-700 text-white rounded-xl font-semibold hover:bg-blue-800 disabled:opacity-60">
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      )}

      {/* Password Tab */}
      {activeTab === "password" && (
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-5">
          <h2 className="font-semibold text-gray-900">Change Password</h2>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Current Password</label>
            <input type="password" value={password.currentPassword} onChange={e => setPassword(p => ({ ...p, currentPassword: e.target.value }))}
              className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">New Password</label>
            <input type="password" value={password.newPassword} onChange={e => setPassword(p => ({ ...p, newPassword: e.target.value }))}
              className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1.5">Confirm New Password</label>
            <input type="password" value={password.confirmPassword} onChange={e => setPassword(p => ({ ...p, confirmPassword: e.target.value }))}
              className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <button onClick={changePassword} disabled={isSaving} className="w-full py-3 bg-blue-700 text-white rounded-xl font-semibold hover:bg-blue-800 disabled:opacity-60">
            {isSaving ? "Updating..." : "Update Password"}
          </button>
        </div>
      )}

      {/* PIN Management Tab */}
      {activeTab === "pin" && (
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-6">
          <div>
            <h2 className="font-semibold text-gray-900">PIN Management</h2>
            <p className="text-sm text-gray-500 mt-1">Your 4-digit PIN is required for transfers and sensitive operations</p>
          </div>

          {/* Change PIN Section */}
          <div className="border-t border-gray-100 pt-6">
            <h3 className="font-semibold text-gray-900 mb-4">Change Your PIN</h3>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Current PIN</label>
                <div className="relative">
                  <input
                    type={showCurrentPin ? "text" : "password"}
                    value={pin.currentPin}
                    onChange={e => setPin(p => ({ ...p, currentPin: e.target.value.slice(0, 4) }))}
                    placeholder="0000"
                    maxLength={4}
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPin(!showCurrentPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showCurrentPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">New PIN</label>
                <div className="relative">
                  <input
                    type={showNewPin ? "text" : "password"}
                    value={pin.newPin}
                    onChange={e => setPin(p => ({ ...p, newPin: e.target.value.slice(0, 4) }))}
                    placeholder="0000"
                    maxLength={4}
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPin(!showNewPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showNewPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Confirm New PIN</label>
                <div className="relative">
                  <input
                    type={showConfirmPin ? "text" : "password"}
                    value={pin.confirmPin}
                    onChange={e => setPin(p => ({ ...p, confirmPin: e.target.value.slice(0, 4) }))}
                    placeholder="0000"
                    maxLength={4}
                    className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPin(!showConfirmPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showConfirmPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                onClick={changePin}
                disabled={isSaving}
                className="w-full py-3 bg-blue-700 text-white rounded-xl font-semibold hover:bg-blue-800 disabled:opacity-60"
              >
                {isSaving ? "Updating..." : "Update PIN"}
              </button>
            </div>
          </div>

          {/* PIN Recovery Section */}
          <div className="border-t border-gray-100 pt-6">
            <h3 className="font-semibold text-gray-900 mb-2">Forgot Your PIN?</h3>
            <p className="text-sm text-gray-500 mb-4">
              Request a recovery link to be sent to your email. You&apos;ll be able to set a new PIN.
            </p>
            <button
              onClick={requestPinRecovery}
              disabled={isSaving}
              className="w-full py-3 border border-orange-300 text-orange-700 rounded-xl font-semibold hover:bg-orange-50 disabled:opacity-60"
            >
              {isSaving ? "Sending..." : "Send Recovery Link"}
            </button>
          </div>

          {/* PIN Policy Information */}
          <div className="border-t border-gray-100 pt-6">
            <h3 className="font-semibold text-gray-900 mb-3">PIN Policy</h3>
            <ul className="space-y-2 text-sm text-gray-600">
              <li className="flex gap-2">
                <span className="text-blue-700 font-bold">•</span>
                <span>Your PIN must be exactly 4 digits</span>
              </li>
              <li className="flex gap-2">
                <span className="text-blue-700 font-bold">•</span>
                <span>PIN is required for all transfers and sensitive operations</span>
              </li>
              <li className="flex gap-2">
                <span className="text-blue-700 font-bold">•</span>
                <span>After 5 failed PIN attempts, your PIN will be locked for 30 minutes</span>
              </li>
              <li className="flex gap-2">
                <span className="text-blue-700 font-bold">•</span>
                <span>Never share your PIN with anyone, including bank staff</span>
              </li>
              <li className="flex gap-2">
                <span className="text-blue-700 font-bold">•</span>
                <span>PIN expires after 1 year and must be updated</span>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Security / 2FA Tab */}
      {activeTab === "security" && (
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">Two-Factor Authentication</h2>
              <p className="text-sm text-gray-500 mt-1">Add an extra layer of security by requiring a code from your authenticator app</p>
            </div>
            <div className={cn("px-3 py-1 rounded-full text-xs font-semibold", twoFAStatus ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600")}>
              {twoFAStatus ? "Enabled" : "Disabled"}
            </div>
          </div>

          {showQR && qrCode ? (
            <div className="space-y-4">
              <p className="text-sm text-gray-600">Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.)</p>
              <div className="flex justify-center">
                <img src={qrCode} alt="2FA QR Code" className="w-48 h-48 border border-gray-200 rounded-xl" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Enter the 6-digit code from your app</label>
                <input type="text" value={twoFACode} onChange={e => setTwoFACode(e.target.value)}
                  placeholder="000000" maxLength={6}
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm text-center text-2xl font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="flex gap-3">
                <button onClick={() => setShowQR(false)} className="flex-1 py-2.5 border border-gray-300 rounded-xl text-sm font-medium">Cancel</button>
                <button onClick={verify2FA} className="flex-1 py-2.5 bg-blue-700 text-white rounded-xl text-sm font-semibold">Verify & Enable</button>
              </div>
            </div>
          ) : (
            <button onClick={twoFAStatus ? disable2FA : enable2FA}
              className={cn("w-full py-3 rounded-xl font-semibold text-sm", twoFAStatus ? "bg-red-100 text-red-700 hover:bg-red-200" : "bg-blue-700 text-white hover:bg-blue-800")}>
              {twoFAStatus ? "Disable 2FA" : "Enable 2FA"}
            </button>
          )}

          <div className="border-t border-gray-100 pt-6">
            <h3 className="font-semibold text-gray-900 mb-3">Login Sessions</h3>
            <p className="text-sm text-gray-500">Signing out will end your current session on all devices.</p>
            <button className="mt-3 py-2.5 px-4 border border-red-200 text-red-700 rounded-xl text-sm font-medium hover:bg-red-50">
              Sign Out All Devices
            </button>
          </div>
        </div>
      )}

      {/* KYC Tab */}
      {activeTab === "kyc" && (
        <div className="bg-white border border-gray-100 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Identity Verification (KYC)</h2>
            {kycStatus && (
              <span className={cn("text-xs px-3 py-1 rounded-full font-semibold",
                kycStatus === "APPROVED" ? "bg-green-100 text-green-700" :
                kycStatus === "PENDING" ? "bg-yellow-100 text-yellow-700" :
                kycStatus === "REJECTED" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600")}>
                {kycStatus}
              </span>
            )}
          </div>

          {kycStatus === "APPROVED" ? (
            <div className="flex items-center gap-3 p-4 bg-green-50 rounded-xl text-green-700">
              <Shield className="h-8 w-8 text-green-500 flex-shrink-0" />
              <div>
                <p className="font-semibold">Identity Verified</p>
                <p className="text-sm mt-0.5">Your account has full access to all features</p>
              </div>
            </div>
          ) : kycStatus === "PENDING" ? (
            <div className="flex items-center gap-3 p-4 bg-yellow-50 rounded-xl text-yellow-700">
              <FileText className="h-8 w-8 text-yellow-500 flex-shrink-0" />
              <div>
                <p className="font-semibold">Verification Pending</p>
                <p className="text-sm mt-0.5">We&apos;re reviewing your documents — usually takes 24-48 hours</p>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm text-gray-500">Verify your identity to unlock higher transfer limits and additional features</p>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Document Type</label>
                <select value={kyc.documentType} onChange={e => setKyc(k => ({ ...k, documentType: e.target.value }))}
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {["PASSPORT", "NATIONAL_ID", "DRIVERS_LICENSE"].map(t => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Document Number</label>
                <input type="text" value={kyc.documentNumber} onChange={e => setKyc(k => ({ ...k, documentNumber: e.target.value }))}
                  placeholder="Enter your document number"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Date of Birth</label>
                <input type="date" value={kyc.dateOfBirth} onChange={e => setKyc(k => ({ ...k, dateOfBirth: e.target.value }))}
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1.5">Full Home Address</label>
                <textarea value={kyc.address} onChange={e => setKyc(k => ({ ...k, address: e.target.value }))}
                  rows={2} placeholder="Enter your full address"
                  className="w-full px-3 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
              </div>
              <button onClick={submitKYC} disabled={isSaving} className="w-full py-3 bg-blue-700 text-white rounded-xl font-semibold hover:bg-blue-800 disabled:opacity-60">
                {isSaving ? "Submitting..." : "Submit for Verification"}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
