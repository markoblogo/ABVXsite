'use client';
import {useEffect, useRef, useState} from 'react';
export default function PageLikes({page}: {page: string}) {
  const [count, setCount] = useState<number | null>(null);
  const [liked, setLiked] = useState(() => { try { return typeof window !== 'undefined' && localStorage.getItem('abvx-liked:' + page) === '1'; } catch { return false; } });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const key = 'abvx-liked:' + page;
  useEffect(() => {
    let alive = true;
    fetch('/api/likes', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'count', page})})
      .then(async r => { if (!r.ok) throw Error(); return r.json(); })
      .then(d => { if (alive) setCount(d.count); }).catch(() => {});
    return () => { alive = false; };
  }, [page, key]);
  async function like() {
    if (liked || pending.current) return;
    pending.current = true; setBusy(true); setMessage('');
    try {
      const r = await fetch('/api/likes', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'like', page})});
      if (!r.ok) throw Error();
      setCount((await r.json()).count); setLiked(true);
      try { localStorage.setItem(key, '1'); } catch { /* The count is already saved. */ }
    } catch { setMessage('Could not save your like. Please try again.'); }
    finally { pending.current = false; setBusy(false); }
  }
  return <div className="page-likes"><button type="button" aria-pressed={liked} disabled={liked || busy || count === null} onClick={like}>
    <span aria-hidden="true">{liked ? '♥' : '♡'}</span> {liked ? 'Liked' : 'Like'}{count !== null && <> · {count}</>}
  </button><span role="status">{message}</span></div>;
}
