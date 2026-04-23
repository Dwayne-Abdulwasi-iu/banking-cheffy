"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SettingsKycRedirect() {
  const router = useRouter();
  useEffect(() => {
    // redirect to settings and open KYC tab
    router.replace("/settings?tab=kyc");
  }, [router]);
  return null;
}
