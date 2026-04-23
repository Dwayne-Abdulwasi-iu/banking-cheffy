import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const pending = await prisma.transaction.findMany({
      where: { type: "TRANSFER", status: "PENDING" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        reference: true,
        amount: true,
        fee: true,
        status: true,
        description: true,
        createdAt: true,
        fromAccountId: true,
        toAccountId: true,
      },
    });

    return NextResponse.json(pending);
  } catch (err: unknown) {
    const errorMsg = (err as Error)?.message || "Internal server error";
    console.error("GET /api/admin/transfers error:", errorMsg);
    return NextResponse.json(
      {
        error: errorMsg,
      },
      { status: 500 }
    );
  }
}
