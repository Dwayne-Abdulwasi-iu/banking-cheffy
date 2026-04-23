import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  
  console.log("GET /api/admin/transfers/enriched - Session:", session ? "exists" : "missing");
  
  if (!session) {
    console.log("No session found, returning 401");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    console.log("Fetching pending transfers...");
    const pending = await prisma.transaction.findMany({
      where: { type: "TRANSFER", status: "PENDING" },
      orderBy: { createdAt: "desc" },
    });
    
    console.log("Found transfers:", pending.length);
    return NextResponse.json(pending);
  } catch (err: unknown) {
    const errorMsg = (err as Error)?.message || "Internal server error";
    console.error("GET /api/admin/transfers/enriched error:", errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

