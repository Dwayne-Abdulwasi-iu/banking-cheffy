'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AlertCircle, Check, Send } from 'lucide-react';

interface ContactMessage {
  id: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
  replies: ContactReply[];
}

interface ContactReply {
  id: string;
  reply: string;
  senderName: string;
  isAdmin: boolean;
  createdAt: string;
}

export default function ContactUsPage() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<ContactMessage | null>(null);
  const [replyText, setReplyText] = useState('');

  const [formData, setFormData] = useState({
    subject: '',
    message: '',
  });

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 2000); // Refresh every 2 seconds for live updates
    return () => clearInterval(interval);
  }, []);

  const fetchMessages = async () => {
    try {
      const res = await fetch('/api/contact/messages');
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

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.subject.trim() || !formData.message.trim()) {
      alert('Please fill in all fields');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/contact/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        setFormData({ subject: '', message: '' });
        await fetchMessages();
        alert('Message sent successfully!');
      } else {
        alert('Failed to send message');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Error sending message');
    } finally {
      setSubmitting(false);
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
          senderName: 'Me',
          isAdmin: false,
          createdAt: new Date().toISOString(),
        };

        // Immediately update the UI with the new reply
        const updatedMessage = {
          ...selectedMessage,
          replies: [...selectedMessage.replies, newReply],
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
    if (status === 'REPLIED') return 'text-black bg-green-50';
    if (status === 'READ') return 'text-black bg-blue-50';
    return 'text-black bg-yellow-50';
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-8 text-black">Contact Us</h1>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Send Message Form */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="text-black">Send a Message</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSendMessage} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1 text-black">Subject</label>
                  <Input
                    placeholder="Message subject"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    className="placeholder-black"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1 text-black">Message</label>
                  <Textarea
                    placeholder="Type your message here..."
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    className="min-h-32 placeholder-black"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full"
                >
                  <Send className="w-4 h-4 mr-2" />
                  {submitting ? 'Sending...' : 'Send Message'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Messages List and Details */}
        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <Card>
              <CardContent className="pt-6">
                <p>Loading messages...</p>
              </CardContent>
            </Card>
          ) : messages.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <p className="text-gray-500">No messages yet. Send one to get started!</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Messages List */}
              {!selectedMessage && (
                <div className="space-y-2">
                  {messages.map((msg) => (
                    <Card
                      key={msg.id}
                      className="cursor-pointer hover:bg-gray-50 transition"
                      onClick={() => setSelectedMessage(msg)}
                    >
                      <CardContent className="pt-6">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h3 className="font-semibold text-black">{msg.subject}</h3>
                            <p className="text-sm text-black mt-1">{msg.message.substring(0, 100)}...</p>
                            <p className="text-xs text-black mt-2">{new Date(msg.createdAt).toLocaleString()}</p>
                          </div>
                          <span className={`text-xs font-semibold px-2 py-1 rounded ${getStatusColor(msg.status)}`}>
                            {msg.status}
                          </span>
                        </div>
                        {msg.replies.length > 0 && (
                          <div className="mt-3 flex items-center text-sm text-blue-600">
                            <Check className="w-4 h-4 mr-1" />
                            {msg.replies.length} reply/replies
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Message Detail */}
              {selectedMessage && (
                <div className="space-y-4">
                  <Button
                    variant="outline"
                    onClick={() => setSelectedMessage(null)}
                    className="mb-4"
                  >
                    ← Back to Messages
                  </Button>

                  <Card>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-black">{selectedMessage.subject}</CardTitle>
                          <p className="text-sm text-black mt-2">
                            {new Date(selectedMessage.createdAt).toLocaleString()}
                          </p>
                        </div>
                        <span className={`text-xs font-semibold px-3 py-1 rounded ${getStatusColor(selectedMessage.status)}`}>
                          {selectedMessage.status}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-gray-50 p-4 rounded">
                        <p className="whitespace-pre-wrap text-black">{selectedMessage.message}</p>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Conversation Thread */}
                  {selectedMessage.replies.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg text-black">Conversation</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {selectedMessage.replies.map((reply) => (
                          <div key={reply.id} className={`p-4 rounded border-l-4 ${
                            reply.isAdmin
                              ? 'bg-blue-50 border-blue-300'
                              : 'bg-gray-50 border-gray-300'
                          }`}>
                            <div className="flex items-center justify-between mb-2">
                              <p className="font-semibold text-sm text-black">
                                {reply.senderName}
                                {reply.isAdmin && <span className="ml-2 text-xs bg-blue-100 text-black px-2 py-1 rounded">Admin</span>}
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
                      <CardTitle className="text-lg text-black">Send a Reply</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <form onSubmit={handleSendReply} className="space-y-4">
                        <Textarea
                          placeholder="Type your reply..."
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          className="min-h-24 placeholder-black"
                        />
                        <Button
                          type="submit"
                          disabled={submitting || !replyText.trim()}
                        >
                          <Send className="w-4 h-4 mr-2" />
                          {submitting ? 'Sending...' : 'Send Reply'}
                        </Button>
                      </form>
                    </CardContent>
                  </Card>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
