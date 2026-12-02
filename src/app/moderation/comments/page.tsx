'use client';
import {useState} from 'react';

type Comment={id:string;page:string;name:string;body:string;createdAt:string};
export default function ModerationPage(){
 const [token,setToken]=useState(''),[comments,setComments]=useState<Comment[]>([]),[message,setMessage]=useState('');
 async function request(data:Record<string,string>){
  const r=await fetch('/api/comments',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data)});
  if(!r.ok)throw new Error('Unable to access moderation. Check the moderator key.');
  return r.json();
 }
 async function load(){try{const result=await request({action:'pending'});setComments(result.comments);setMessage(result.comments.length?'':'No comments awaiting review.')}catch(e){setMessage((e as Error).message)}}
 async function decide(id:string,page:string,status:string){try{await request({action:'moderate',id,page,status});setComments(items=>items.filter(x=>x.id!==id));setMessage(status==='approved'?'Comment approved.':'Comment rejected.')}catch(e){setMessage((e as Error).message)}}
 return <div className="page-comments"><h1>Comment moderation</h1><p>Enter your moderator key to review comments. It is kept only in this tab while the page is open.</p><label>Moderator key<input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} /></label><button type="button" onClick={load}>Load pending comments</button><p role="status">{message}</p>{comments.map(c=><article key={c.id}><p><a href={c.page}>{c.page}</a> · {c.name}</p><p>{c.body}</p><button type="button" onClick={()=>decide(c.id,c.page,'approved')}>Approve</button>{' '}<button type="button" onClick={()=>decide(c.id,c.page,'rejected')}>Reject</button></article>)}</div>;
}
