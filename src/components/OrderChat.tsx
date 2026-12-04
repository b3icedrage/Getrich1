import React, { useEffect, useState } from 'react';
import { addDoc, collection, db, onSnapshot, orderBy, query, serverTimestamp } from '../firebase';

interface OrderMessage {
  id: string;
  sender_id: string;
  body: string;
  created_at?: { toDate?: () => Date };
}

export function OrderChat({ orderId, currentUserId }: { orderId: string; currentUserId: string }) {
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const messagesQuery = query(
      collection(db, 'orders', orderId, 'messages'),
      orderBy('created_at', 'asc')
    );
    return onSnapshot(messagesQuery, (snapshot) => {
      setMessages(snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as Omit<OrderMessage, 'id'>) })));
    }, () => setError('Private order chat is unavailable. Check that the latest Firestore rules are deployed.'));
  }, [orderId]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    try {
      await addDoc(collection(db, 'orders', orderId, 'messages'), {
        sender_id: currentUserId,
        body,
        created_at: serverTimestamp(),
      });
      setDraft('');
    } catch {
      setError('Message could not be sent. Confirm payment is verified and your email is verified.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="mt-5 rounded-2xl border border-slate-700 bg-slate-900/40 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">Private order chat</h3>
        <span className="text-[10px] font-semibold text-emerald-300">Buyer + provider only</span>
      </div>
      <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl bg-slate-950/50 p-3">
        {messages.length === 0 && <p className="py-5 text-center text-xs text-slate-500">No messages yet. Use this chat to coordinate the service.</p>}
        {messages.map((message) => {
          const mine = message.sender_id === currentUserId;
          return (
            <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${mine ? 'bg-emerald-400/15 text-emerald-50' : 'bg-slate-800 text-slate-200'}`}>
                <p className="whitespace-pre-wrap break-words text-xs leading-5">{message.body}</p>
                <p className="mt-1 text-right text-[9px] text-slate-500">{message.created_at?.toDate?.().toLocaleString?.() ?? 'Sending…'}</p>
              </div>
            </div>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-[11px] text-rose-300">{error}</p>}
      <form onSubmit={send} className="mt-3 flex gap-2">
        <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={4000} placeholder="Write a message…" className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-white placeholder:text-slate-600 focus:border-emerald-400 focus:outline-none" />
        <button type="submit" disabled={!draft.trim() || sending} className="rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50">{sending ? 'Sending…' : 'Send'}</button>
      </form>
    </section>
  );
}
