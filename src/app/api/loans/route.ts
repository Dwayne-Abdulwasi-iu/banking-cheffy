import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
// Use inline Prisma types to avoid namespace export differences
import { getDb } from "@/lib/mongo";
import { ObjectId } from "mongodb";

interface MongoLoan {
  _id?: unknown;
  id?: string;
  userId?: string;
  loanType?: string;
  status?: string;
  principalAmount?: number;
  createdAt?: Date;
  interestRate?: number;
  termMonths?: number;
  monthlyPayment?: number;
  totalAmount?: number;
  remainingBalance?: number;
  purpose?: string;
  updatedAt?: Date;
}
import { loanApplicationSchema } from "@/lib/validations";
import { calculateMonthlyPayment, formatCurrency } from "@/lib/utils";
import { sendLoanStatusEmail } from "@/lib/email";

// Interest rates by loan type
const LOAN_RATES: Record<string, number> = {
  PERSONAL: 0.1099,
  MORTGAGE: 0.0699,
  AUTO: 0.0799,
  STUDENT: 0.0549,
  BUSINESS: 0.0999,
};

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      const loans = await db
        .collection("loans")
        .find({ userId: session.user.id })
        .sort({ createdAt: -1 })
        .toArray();

      const mapped = loans.map((l: MongoLoan) => ({ ...l, id: String(l._id) }));
      return NextResponse.json(mapped);
    }

    const loans = await prisma.loan.findMany({
      where: { userId: session.user.id },
      include: { payments: { orderBy: { createdAt: "desc" }, take: 5 } },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(loans);
  } catch (err: unknown) {
    console.error("GET /api/loans error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  // Accept either `principalAmount` or `amount`, and allow numeric termMonths from client
  const payloadForValidation = {
    loanType: body.loanType,
    principalAmount: body.principalAmount ?? (body.amount !== undefined ? String(body.amount) : undefined),
    termMonths: body.termMonths !== undefined ? String(body.termMonths) : undefined,
    purpose: body.purpose,
  };

  const validated = loanApplicationSchema.safeParse(payloadForValidation);

  if (!validated.success) {
    return NextResponse.json({ error: "Validation failed", issues: validated.error.issues }, { status: 400 });
  }

  const { loanType, principalAmount, termMonths, purpose } = validated.data;
  const principal = parseFloat(principalAmount as string);
  const term = parseInt(termMonths as string);
  const interestRate = LOAN_RATES[loanType] || 0.1099;
  const monthlyPayment = calculateMonthlyPayment(principal, interestRate, term);
  const totalAmount = monthlyPayment * term;

  // Check for active loans limit (max 3)
  const activeLoans = await prisma.loan.count({
    where: { userId: session.user.id, status: { in: ["PENDING", "APPROVED", "ACTIVE"] } },
  });

  if (activeLoans >= 3) {
    return NextResponse.json({ error: "Maximum 3 active loans allowed" }, { status: 400 });
  }

  try {
    if (process.env.DATABASE_URL?.startsWith("mongodb")) {
      const db = await getDb();
      const now = new Date();
      const loanDoc: Omit<MongoLoan, '_id'> = {
        userId: session.user.id,
        loanType,
        status: "PENDING",
        principalAmount: principal,
        interestRate,
        termMonths: term,
        monthlyPayment,
        totalAmount,
        remainingBalance: totalAmount,
        purpose,
        createdAt: now,
        updatedAt: now,
      };

      const res = await db.collection("loans").insertOne(loanDoc);
      const createdLoan = { ...loanDoc, _id: res.insertedId, id: String(res.insertedId) };

      await db.collection("notifications").insertOne({
        userId: session.user.id,
        type: "LOAN",
        title: "Loan Application Submitted",
        message: `Your ${String(loanType).toLowerCase()} loan application for ${formatCurrency(principal)} has been submitted and is under review.`,
        link: `/loans/${createdLoan.id}`,
        createdAt: now,
        read: false,
      });

      try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}

      return NextResponse.json({ message: "Loan application submitted", loan: createdLoan }, { status: 201 });
    }

    const loan = await prisma.loan.create({
      data: {
        userId: session.user.id,
        loanType: loanType as unknown as import('@prisma/client').Prisma.LoanUncheckedCreateInput['loanType'],
        status: "PENDING",
        principalAmount: principal,
        interestRate,
        termMonths: term,
        monthlyPayment,
        totalAmount,
        remainingBalance: totalAmount,
        purpose,
      } as import('@prisma/client').Prisma.LoanUncheckedCreateInput,
    });

    await prisma.notification.create({
      data: {
        userId: session.user.id,
        type: "LOAN",
        title: "Loan Application Submitted",
        message: `Your ${loanType.toLowerCase()} loan application for ${formatCurrency(principal)} has been submitted and is under review.`,
        link: `/loans/${loan.id}`,
      },
    });

    try { ((globalThis as unknown) as { __adminStatsCache?: unknown }).__adminStatsCache = null; } catch (e) {}

    return NextResponse.json({ message: "Loan application submitted", loan }, { status: 201 });
  } catch (err: unknown) {
    console.error("POST /api/loans error:", err);
    return NextResponse.json({ error: (err as Error)?.message || "Internal Server Error" }, { status: 500 });
  }
}
