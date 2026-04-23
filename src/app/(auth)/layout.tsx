import { Building2 } from "lucide-react";
import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col">
      <div className="p-4">
        <Link href="/" className="inline-flex items-center gap-2 text-blue-700 font-bold text-xl">
          <Building2 className="h-7 w-7" />
          CHAFFEY BANK
        </Link>
      </div>
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        {children}
      </div>
      <div className="text-center p-4 text-sm text-gray-500">
        © {new Date().getFullYear()} CHAFFEY BANK. FDIC Insured. Member FDIC.
      </div>
    </div>
  );
}
