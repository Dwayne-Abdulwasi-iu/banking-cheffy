import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';

// GET all messages for the current user
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const messages = await prisma.contactMessage.findMany({
      where: { userId: session.user.id },
      include: { replies: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(messages);
  } catch (error) {
    console.error('GET /api/contact/messages error:', error);
    return NextResponse.json({ error: 'Failed to fetch messages' }, { status: 500 });
  }
}

// POST create a new message
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const body = await req.json();
    const { subject, message } = body;

    if (!subject?.trim() || !message?.trim()) {
      return NextResponse.json({ error: 'Subject and message are required' }, { status: 400 });
    }

    // Use session user info instead of looking up from database
    const userName = `${session.user.firstName} ${session.user.lastName}`.trim() || 'User';
    const userEmail = session.user.email || '';

    const newMessage = await prisma.contactMessage.create({
      data: {
        userId: session.user.id,
        userName,
        userEmail,
        subject,
        message,
        status: 'UNREAD',
      },
      include: { replies: true },
    });

    // Create notification for admins
    try {
      const admins = await prisma.user.findMany({ where: { role: 'ADMIN' } });
      for (const admin of admins) {
        await prisma.notification.create({
          data: {
            userId: admin.id,
            type: 'SYSTEM',
            title: 'New Contact Message',
            message: `${userName} sent a message: "${subject}"`,
            link: `/admin/messages`,
            metadata: { messageId: newMessage.id, type: 'contact' } as any,
          },
        });
      }
    } catch (e) {
      console.error('Failed to create admin notification:', e);
    }

    return NextResponse.json(newMessage, { status: 201 });
  } catch (error) {
    console.error('POST /api/contact/messages error:', error);
    return NextResponse.json({ error: 'Failed to create message', details: (error as any)?.message }, { status: 500 });
  }
}
