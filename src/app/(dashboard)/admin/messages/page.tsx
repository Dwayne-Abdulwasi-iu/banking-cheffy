'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AlertCircle, Check, Send, MessageSquare } from 'lucide-react';

interface ContactMessage {
  id: string;
  userName: string;
  userEmail: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
  userId: string;
  replies: ContactReply[];
}

interface ContactReply {
  id: string;
  reply: string;
  senderName: string;
  isAdmin: boolean;
  createdAt: string;
}

export default function AdminMessagesPage() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<ContactMessage | null>(null);
  const [replyText, setReplyText] = useState('');
  const [filter, setFilter] = useState<'UNREAD' | 'READ' | 'REPLIED' | 'ALL'>('ALL');

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 2000); // Refresh every 2 seconds for live updates
    return () => clearInterval(interval);
  }, []);

  const fetchMessages = async () => {
    try {
      const res = await fetch('/api/admin/messages');
      if (res.ok) {
        const data = await res.json();
        setMessages(data);
      }
    } catch (error) {
      console.error('Failed to fetch messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMessage || !replyText.trim()) return;

    const messageToSend = replyText;
    setSubmitting(true);

    try {
      const res = await fetch(`/api/contact/messages/${selectedMessage.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply: messageToSend }),
      });

      if (res.ok) {
        const newReply: ContactReply = {
          id: Date.now().toString(),
          reply: messageToSend,
          senderName: 'Admin',
          isAdmin: true,
          createdAt: new Date().toISOString(),
        };

        // Immediately update the UI with the new reply
        const updatedMessage = {
          ...selectedMessage,
          replies: [...selectedMessage.replies, newReply],
          status: 'REPLIED',
        };
        setSelectedMessage(updatedMessage);
        setReplyText('');

        // Fetch messages in background to sync with server
        setTimeout(() => {
          fetchMessages();
        }, 500);
      }
    } catch (error) {
      console.error('Error sending reply:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (status: string) => {
    if (status === 'REPLIED') return 'text-green-600 bg-green-50 border-green-200';
    if (status === 'READ') return 'text-blue-600 bg-blue-50 border-blue-200';
    return 'text-yellow-600 bg-yellow-50 border-yellow-200';
  };

  const getStatusBadgeColor = (status: string) => {
    if (status === 'REPLIED') return 'bg-green-100 text-black';
    if (status === 'READ') return 'bg-blue-100 text-black';
    return 'bg-yellow-100 text-black';
  };

  const filteredMessages = filter === 'ALL' ? messages : messages.filter(m => m.status === filter);

  const unreadCount = messages.filter(m => m.status === 'UNREAD').length;

  return (
    <div className="container mx-auto p-4">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <MessageSquare className="w-8 h-8" />
          <h1 className="text-3xl font-bold text-black">Customer Messages</h1>
        </div>
        {unreadCount > 0 && (
          <div className="bg-red-100 text-red-800 px-4 py-2 rounded-full font-semibold">
            {unreadCount} Unread
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Message List */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="text-black">Messages</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 mb-4">
                {['ALL', 'UNREAD', 'READ', 'REPLIED'].map((status) => (
                  <Button
                    key={status}
                    variant={filter === status ? 'default' : 'outline'}
                    className="w-full justify-start"
                    onClick={() => setFilter(status as any)}
                  >
                    {status}
                    <span className="ml-auto text-xs bg-gray-200 text-black px-2 py-1 rounded">
                      {status === 'ALL' ? messages.length : messages.filter(m => m.status === status).length}
                    </span>
                  </Button>
                ))}
              </div>

              {loading ? (
                <p className="text-black">Loading messages...</p>
              ) : filteredMessages.length === 0 ? (
                <p className="text-black">No messages</p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {filteredMessages.map((msg) => (
                    <div
                      key={msg.id}
                      onClick={() => setSelectedMessage(msg)}
                      className={`p-3 rounded cursor-pointer border transition ${
                        selectedMessage?.id === msg.id
                          ? 'bg-blue-50 border-blue-300'
                          : 'hover:bg-gray-50 border-gray-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                            <h4 className="font-semibold text-sm truncate text-black">{msg.userName}</h4>
                          <p className="text-xs text-black truncate">{msg.subject}</p>
                        </div>
                        <span className={`text-xs font-semibold px-2 py-1 rounded whitespace-nowrap ${getStatusBadgeColor(msg.status)}`}>
                          {msg.status === 'UNREAD' ? '●' : msg.status === 'REPLIED' ? '✓' : '○'}
                        </span>
                      </div>
                      <p className="text-xs text-black mt-1">{new Date(msg.createdAt).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Message Detail */}
        <div className="lg:col-span-2">
          {!selectedMessage ? (
            <Card>
              <CardContent className="pt-6">
                <div className="text-center py-8">
                  <MessageSquare className="w-12 h-12 text-gray-500 mx-auto mb-3" />
                  <p className="text-black">Select a message to view details</p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {/* Message Header */}
              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-black">{selectedMessage.subject}</CardTitle>
                      <div className="mt-3 space-y-1">
                        <p className="text-sm text-black">
                          <span className="font-semibold text-black">From:</span> {selectedMessage.userName} ({selectedMessage.userEmail})
                        </p>
                        <p className="text-sm text-black">
                          {new Date(selectedMessage.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <span className={`text-xs font-semibold px-3 py-2 rounded ${getStatusBadgeColor(selectedMessage.status)}`}>
                      {selectedMessage.status}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="bg-gray-50 p-4 rounded border border-gray-200">
                    <p className="whitespace-pre-wrap text-sm text-black">{selectedMessage.message}</p>
                  </div>
                </CardContent>
              </Card>

              {/* Conversation Thread */}
              {selectedMessage.replies.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg text-black">Conversation ({selectedMessage.replies.length})</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {selectedMessage.replies.map((reply) => (
                      <div
                        key={reply.id}
                        className={`p-4 rounded border-l-4 ${
                          reply.isAdmin
                            ? 'bg-blue-50 border-blue-300'
                            : 'bg-gray-50 border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <p className="font-semibold text-sm text-black">
                            {reply.senderName}
                            {reply.isAdmin && (
                              <span className="ml-2 text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                                Admin
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-black">
                            {new Date(reply.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <p className="text-sm whitespace-pre-wrap text-black">{reply.reply}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Reply Form */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg text-black">Send Reply</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSendReply} className="space-y-4">
                    <Textarea
                      placeholder="Type your reply to the customer..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="min-h-32 placeholder-black"
                    />
                    <Button
                      type="submit"
                      disabled={submitting || !replyText.trim()}
                      className="w-full"
                    >
                      <Send className="w-4 h-4 mr-2" />
                      {submitting ? 'Sending...' : 'Send Reply'}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
