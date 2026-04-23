import React from "react";
import SetupControls from "@/components/PlatformSetupControls";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function SetupPage() {
  const session = await getServerSession(authOptions);
  if (!session) return redirect('/login');
  if ((session.user as any)?.role !== 'ADMIN') return redirect('/');

  return (
    <div className="max-w-3xl mx-auto py-12">
      <h1 className="text-2xl font-bold">Platform Setup</h1>
      <p className="text-gray-500 mt-2">Run database initialization and create a default admin user and sample data.</p>
      <div className="mt-6">
        <SetupControls />
      </div>
    </div>
  );
}
