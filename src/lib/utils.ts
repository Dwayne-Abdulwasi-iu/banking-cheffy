import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: any, currency = "USD"): string {
  const n = amount === null || amount === undefined ? 0 : (typeof amount === "string" ? parseFloat(amount) : Number(amount));
  const num = Number.isNaN(n) ? 0 : n;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "N/A";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return "N/A";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function formatAccountNumber(accountNumber: string): string {
  // Display only last 4 digits: **** **** 1234
  const last4 = accountNumber.slice(-4);
  return `**** **** ${last4}`;
}

export function formatCardNumber(cardNumber: string): string {
  // Group in 4s: **** **** **** 1234
  const last4 = cardNumber.slice(-4);
  return `**** **** **** ${last4}`;
}

export function generateAccountNumber(): string {
  // Generate a 10-digit account number
  return Math.floor(1000000000 + Math.random() * 9000000000).toString();
}

export function generateCardNumber(): string {
  // Generate a 16-digit card number (starts with 4 for Visa)
  let num = "4";
  for (let i = 0; i < 15; i++) {
    num += Math.floor(Math.random() * 10).toString();
  }
  return num;
}

export function generateCVV(): string {
  return Math.floor(100 + Math.random() * 900).toString();
}

export function generateReference(): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `TXN-${timestamp}-${random}`;
}

export function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  const maskedLocal =
    local.charAt(0) + "*".repeat(local.length - 2) + local.charAt(local.length - 1);
  return `${maskedLocal}@${domain}`;
}

export function getTransactionSign(
  type: string,
  fromAccountId: string | null,
  userAccountIds: string[]
): "+" | "-" {
  if (type === "DEPOSIT" || type === "INTEREST" || type === "REFUND" || type === "CREDIT") return "+";
  if (type === "WITHDRAWAL" || type === "FEE" || type === "BILL_PAYMENT" || type === "LOAN_PAYMENT") return "-";
  if (type === "TRANSFER") {
    return fromAccountId && userAccountIds.includes(fromAccountId) ? "-" : "+";
  }
  return "-";
}

export function getTransactionColor(type: string, sign: "+" | "-"): string {
  if (sign === "+") return "text-green-600";
  return "text-red-600";
}

export function calculateMonthlyPayment(
  principal: number,
  annualRate: number,
  termMonths: number
): number {
  if (annualRate === 0) return principal / termMonths;
  const monthlyRate = annualRate / 12;
  return (
    (principal * monthlyRate * Math.pow(1 + monthlyRate, termMonths)) /
    (Math.pow(1 + monthlyRate, termMonths) - 1)
  );
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length) + "...";
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function parseAmount(value: string): number {
  return parseFloat(value.replace(/[^0-9.-]/g, "")) || 0;
}

export function getCardExpiryDate(month: number, year: number): string {
  return `${month.toString().padStart(2, "0")}/${year.toString().slice(-2)}`;
}

export function isCardExpired(month: number, year: number): boolean {
  const now = new Date();
  const expiry = new Date(year, month - 1);
  return expiry < now;
}

export function getAccountTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    CHECKING: "Checking Account",
    SAVINGS: "Savings Account",
    CREDIT: "Credit Card",
    INVESTMENT: "Investment Account",
  };
  return labels[type] || type;
}

export function getLoanTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    PERSONAL: "Personal Loan",
    MORTGAGE: "Mortgage",
    AUTO: "Auto Loan",
    STUDENT: "Student Loan",
    BUSINESS: "Business Loan",
  };
  return labels[type] || type;
}

export function getStatusBadgeColor(status: string): string {
  const colors: Record<string, string> = {
    ACTIVE: "bg-green-100 text-green-800",
    COMPLETED: "bg-green-100 text-green-800",
    APPROVED: "bg-green-100 text-green-800",
    PENDING: "bg-yellow-100 text-yellow-800",
    FROZEN: "bg-blue-100 text-blue-800",
    FAILED: "bg-red-100 text-red-800",
    REJECTED: "bg-red-100 text-red-800",
    DEFAULTED: "bg-red-100 text-red-800",
    BLOCKED: "bg-red-100 text-red-800",
    CLOSED: "bg-gray-100 text-gray-800",
    REVERSED: "bg-gray-100 text-gray-800",
    PAID_OFF: "bg-green-100 text-green-800",
    EXPIRED: "bg-gray-100 text-gray-800",
  };
  return colors[status] || "bg-gray-100 text-gray-800";
}
