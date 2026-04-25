import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { getDb } from "@/lib/mongo";

interface MongoAccount {
  _id?: unknown;
  id?: string;
  userId?: string;
  accountNumber?: string;
  accountType?: string;
  accountName?: string;
  balance?: number;
  availableBalance?: number;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}
import { generateAccountNumber } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      
      // Get accounts
      const accounts = await db.collection("accounts")
        .find({ userId: session.user.id })
        .sort({ isPrimary: -1, createdAt: 1 })
        .toArray();
      
      // For each account, calculate balance from transactions
      const mapped = [];
      for (const acc of accounts) {
        const accountId = String(acc._id);
        
        // Get all transactions for this account
        const transactions = await db.collection("transactions")
          .find({
            $or: [
              { fromAccountId: accountId },
              { toAccountId: accountId }
            ],
            status: "COMPLETED"
          })
          .toArray();
        
        // Calculate balance
        let balance = 0;
        for (const tx of transactions) {
          if (tx.fromAccountId === accountId) {
            balance -= (tx.amount || 0);
            balance -= (tx.fee || 0);
          } else if (tx.toAccountId === accountId) {
            balance += (tx.amount || 0);
          }
        }
        
        mapped.push({
          ...acc,
          id: accountId,
          availableBalance: balance,
          balance: balance,
        });
      }
      
      return NextResponse.json(mapped);
    }

    const accounts = await prisma.account.findMany({
      where: { userId: session.user.id },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    });

    return NextResponse.json(accounts);
  } catch (err) {
    console.error('Accounts GET error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { accountType, accountName } = body;

  if (!accountType || !accountName) {
    return NextResponse.json({ error: "Account type and name are required" }, { status: 400 });
  }

  const validTypes = ["CHECKING", "SAVINGS", "CREDIT", "INVESTMENT"];
  if (!validTypes.includes(accountType)) {
    return NextResponse.json({ error: "Invalid account type" }, { status: 400 });
  }

  const accountNumber = generateAccountNumber();
  try {
    // Limit accounts per type (handle both Mongo and Prisma)
    if ((process.env.DATABASE_URL || "").startsWith("mongodb")) {
      const db = await getDb();
      const existingCount = await db.collection("accounts").countDocuments({ userId: session.user.id, accountType });
      if (existingCount >= 3) {
        return NextResponse.json({ error: `You can have a maximum of 3 ${accountType.toLowerCase()} accounts` }, { status: 400 });
      }

      const accountData: Omit<Partial<MongoAccount>, '_id'> & { creditLimit?: number | null; interestRate?: number } = {
        userId: session.user.id,
        accountNumber,
        accountType,
        accountName,
        balance: 0,
        availableBalance: 0,
        creditLimit: accountType === "CREDIT" ? 5000 : null,
        interestRate: accountType === "SAVINGS" ? 0.045 : accountType === "CREDIT" ? 0.1999 : 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const res = await db.collection("accounts").insertOne(accountData);
      const created = { ...accountData, _id: res.insertedId, id: String(res.insertedId) };
      await db.collection("notifications").insertOne({
        userId: session.user.id,
        type: "ACCOUNT",
        title: "New Account Created",
        message: `Your ${accountType.toLowerCase()} account "${accountName}" has been created successfully.`,
        link: `/accounts/${created._id}`,
        createdAt: new Date(),
        isRead: false,
      });
      return NextResponse.json(created, { status: 201 });
    }

    // Prisma branch
    const existingCount = await prisma.account.count({ where: { userId: session.user.id, accountType } });
    if (existingCount >= 3) {
      return NextResponse.json({ error: `You can have a maximum of 3 ${accountType.toLowerCase()} accounts` }, { status: 400 });
    }

    const account = await prisma.account.create({
      data: {
        userId: session.user.id,
        accountNumber,
        accountType,
        accountName,
        balance: 0,
        availableBalance: 0,
        creditLimit: accountType === "CREDIT" ? 5000 : null,
        interestRate: accountType === "SAVINGS" ? 0.045 : accountType === "CREDIT" ? 0.1999 : 0,
      },
    });

    await prisma.notification.create({
      data: {
        userId: session.user.id,
        type: "ACCOUNT",
        title: "New Account Created",
        message: `Your ${accountType.toLowerCase()} account "${accountName}" has been created successfully.`,
        link: `/accounts/${account.id}`,
      },
    });

    return NextResponse.json(account, { status: 201 });
  } catch (err) {
    console.error('Accounts POST error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
