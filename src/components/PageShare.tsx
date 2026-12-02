'use client';

import {usePathname} from 'next/navigation';
import {useState, useSyncExternalStore} from 'react';
import PageComments from './PageComments';
import PageLikes from './PageLikes';

const subscribe = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

function supportsPage(path: string) {
  const value = path.replace(/^\/(?:en|fr|uk)(?=\/)/, '');
  return /^\/writing\/(?!archive\/?$|kitchen-notes\/?$|working-stories\/?$)[^/]+(?:\/[^/]+)?\/?$/.test(value)
    || /^\/books\/[^/]+\/?$/.test(value)
    || /^\/work\/[^/]+\/?$/.test(value)
    || /^\/ecosystems\/[^/]+\/?$/.test(value)
    || value === '/good-dogs-of-the-apocalypse'
    || ['/focus', '/systems', '/books', '/writing', '/writing/archive', '/writing/kitchen-notes', '/writing/working-stories'].includes(value);
}

export default function PageShare() {
  const path = usePathname();
  const [message, setMessage] = useState('');
  const ready = useSyncExternalStore(subscribe, clientReady, serverReady);
  if (!ready || !path || !supportsPage(path)) return null;

  function shareUrl() {
    const candidate = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
    try {
      const parsed = new URL(candidate || location.href);
      return parsed.hostname === location.hostname ? parsed.href : location.origin + location.pathname;
    } catch {
      return location.origin + location.pathname;
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl());
      setMessage('Link copied.');
    } catch {
      setMessage('Could not copy automatically. Copy the address from your browser.');
    }
  }

  async function nativeShare() {
    try {
      await navigator.share({title: document.title, url: shareUrl()});
    } catch {
      // Dismissing the device share sheet is not an error.
    }
  }

  function external(base: string) {
    const url = encodeURIComponent(shareUrl());
    const title = encodeURIComponent(document.title);
    return base.replace('{url}', url).replace('{title}', title);
  }

  return (
    <>
    <section className="page-share" aria-label="Share this page">
      <h2>Share this page</h2>
      <div className="page-share__actions">
        <PageLikes key={path} page={new URL(shareUrl()).pathname} />
        <button type="button" onClick={copyLink}>Copy link</button>
        {typeof navigator !== 'undefined' && typeof navigator.share === 'function'
          ? <button type="button" onClick={nativeShare}>Share</button> : null}
        <a href={external('https://www.linkedin.com/sharing/share-offsite/?url={url}')} target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <a href={external('https://www.facebook.com/sharer/sharer.php?u={url}')} target="_blank" rel="noopener noreferrer">Facebook</a>
        <a href={external('https://twitter.com/intent/tweet?url={url}&text={title}')} target="_blank" rel="noopener noreferrer">X</a>
        <a href={external('https://t.me/share/url?url={url}&text={title}')} target="_blank" rel="noopener noreferrer">Telegram</a>
      </div>
      <p role="status" aria-live="polite">{message}</p>
    </section>
    <PageComments key={path} page={new URL(shareUrl()).pathname} />
    </>
  );
}
