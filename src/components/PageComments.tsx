'use client';
import {useEffect, useRef, useState} from 'react';

type Comment = {id: string; name: string; body: string; status: 'approved' | 'pending'; createdAt: string};
let memorySession: string | null = null;
function sessionId() {
  try { const saved = sessionStorage.getItem('abvx-comment-session'); if (saved) return saved; } catch { /* Private browsing may disable storage. */ }
  if (!memorySession) memorySession = [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');
  try { sessionStorage.setItem('abvx-comment-session', memorySession); } catch { /* Keep this tab usable. */ }
  return memorySession;
}
export default function PageComments({page}: {page: string}) {
  const [items, setItems] = useState<Comment[]>([]), [name, setName] = useState(''), [body, setBody] = useState('');
  const [state, setState] = useState(''), [available, setAvailable] = useState(false), [busy, setBusy] = useState(false);
  const sending = useRef(false);
  async function request(data: Record<string, string>) {
    const res = await fetch('/api/comments', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({...data, page, session: sessionId()})});
    if (!res.ok) throw Error('Comments are temporarily unavailable.');
    return res.json();
  }
  useEffect(() => {
    let alive = true;
    fetch('/api/comments', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'list', page, session: sessionId()})})
      .then(async r => { if (!r.ok) throw Error(); return r.json(); })
      .then(d => { if (alive) { setItems(d.comments); setAvailable(true); } })
      .catch(() => { if (alive) setState('Comments are temporarily unavailable.'); });
    return () => { alive = false; };
  }, [page]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (sending.current) return;
    sending.current = true; setBusy(true); setState('Sending…');
    try {
      const {comment} = await request({action: 'submit', name, body});
      setItems(previous => [...previous, comment]); setBody('');
      setState('Your comment is awaiting moderation and is visible only in this session.');
    } catch { setState('Could not send your comment. Please try again.'); }
    finally { sending.current = false; setBusy(false); }
  }
  return <section className="page-comments" aria-label="Comments"><h2>Comments</h2><p>Comments are reviewed before they appear publicly.</p>
    {items.map(item => <article key={item.id}><strong>{item.name}</strong>{item.status === 'pending' && <span> · Awaiting moderation</span>}<p>{item.body}</p></article>)}
    <form onSubmit={submit}><label>Name<input required maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Comment<textarea required maxLength={3000} value={body} onChange={e => setBody(e.target.value)} /></label>
      <button type="submit" disabled={!available || busy}>{busy ? 'Sending…' : 'Send for review'}</button></form><p role="status">{state}</p></section>;
}
