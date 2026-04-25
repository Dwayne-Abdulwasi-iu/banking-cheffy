import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';

// POST a reply to a contact message
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await params;
    const { reply } = await req.json();

    if (!reply?.trim()) {
      return NextResponse.json({ error: 'Reply text is required' }, { status: 400 });
    }

    // Verify the message exists and belongs to the user
    const message = await prisma.contactMessage.findUnique({
      where: { id },
    });

    if (!message) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    // Check permissions - allow author or admin
    const isAuthor = message.userId === session.user.id;
    const userRole = (session.user as any).role;
    const isAdmin = userRole === 'ADMIN';
    
    if (!isAuthor && !isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Use session info for sender details
    const senderName = `${session.user.firstName} ${session.user.lastName}`.trim() || 'User';
    const senderEmail = session.user.email || '';

    // Create reply
    const newReply = await prisma.contactReply.create({
      data: {
        messageId: id,
        senderId: session.user.id,
        senderName,
        senderEmail,
        isAdmin,
        reply,
      },
    });

    // Update message status
    let newStatus = message.status;
    if (isAdmin && message.status === 'UNREAD') {
      newStatus = 'READ';
    }
    if (isAdmin) {
      newStatus = 'REPLIED';
    }

    await prisma.contactMessage.update({
      where: { id },
      data: { status: newStatus },
    });

    // Notify the other party
    if (isAdmin) {
      // Notify user of admin reply
      try {
        await prisma.notification.create({
          data: {
            userId: message.userId,
            type: 'SYSTEM',
            title: 'Admin Reply to Your Message',
            message: `An admin has replied to your message: "${message.subject}"`,
            link: `/support/contact`,
            metadata: { messageId: id, replyId: newReply.id } as any,
          },
        });
      } catch (e) {
        console.error('Failed to create user notification:', e);
      }
    } else {
      // Notify admins of user reply
      try {
        const admins = await prisma.user.findMany({ where: { role: 'ADMIN' } });
        for (const admin of admins) {
          await prisma.notification.create({
            data: {
              userId: admin.id,
              type: 'SYSTEM',
              title: 'User Reply to Contact Message',
              message: `${senderName} replied to their message: "${message.subject}"`,
              link: `/admin/messages`,
              metadata: { messageId: id, replyId: newReply.id, type: 'contact' } as any,
            },
          });
        }
      } catch (e) {
        console.error('Failed to create admin notification:', e);
      }
    }

    return NextResponse.json(newReply, { status: 201 });
  } catch (error) {
    console.error('POST /api/contact/messages/[id]/reply error:', error);
    return NextResponse.json({ error: 'Failed to create reply' }, { status: 500 });
  }
}
