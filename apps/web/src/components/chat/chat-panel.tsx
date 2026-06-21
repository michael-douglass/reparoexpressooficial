import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import type { ChatMessage } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { useAuth } from '@/features/auth/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface ChatPanelProps {
  requestId: string;
}

export function ChatPanel({ requestId }: ChatPanelProps) {
  const { user, profile } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    const { data } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('request_id', requestId)
      .order('created_at', { ascending: true });
    setMessages((data ?? []) as ChatMessage[]);
  };

  useEffect(() => {
    load();
    const channel = supabase
      .channel(`chat-${requestId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `request_id=eq.${requestId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [requestId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !user || !profile) return;
    await supabase.from('chat_messages').insert({
      request_id: requestId,
      sender_id: user.id,
      sender_role: profile.role,
      sender_name: profile.full_name,
      text: text.trim(),
    });
    setText('');
  };

  return (
    <Card className="card-glass">
      <CardHeader><CardTitle className="text-sm">Chat do pedido</CardTitle></CardHeader>
      <CardContent>
        <div className="mb-4 max-h-64 space-y-2 overflow-y-auto rounded-lg bg-muted/30 p-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                'max-w-[85%] rounded-lg px-3 py-2 text-sm',
                m.sender_id === user?.id ? 'ml-auto bg-primary/20 text-foreground' : 'bg-secondary text-secondary-foreground',
              )}
            >
              <p className="text-[10px] font-bold uppercase text-muted-foreground">{m.sender_name}</p>
              <p>{m.text}</p>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
        <form onSubmit={send} className="flex gap-2">
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Digite uma mensagem..." />
          <Button type="submit" size="icon"><Send className="h-4 w-4" strokeWidth={2.25} /></Button>
        </form>
      </CardContent>
    </Card>
  );
}
