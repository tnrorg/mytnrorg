'use client';
import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import DocPage, { P, C } from '@/components/site/DocPage';

/* President's Message — the same message the home page shows, written and
   published in Admin → Home Messages (leadership_messages, key 'president').
   Until it is published, the page says so rather than inventing words. */
export default function PresidentsMessagePage() {
  const [m, setM] = useState(undefined);   // undefined = loading, null = none
  useEffect(() => {
    fetch('/api/public/messages', { cache: 'no-store' }).then(r => r.json())
      .then(j => setM((j?.messages || []).find(x => x.key === 'president') || null))
      .catch(() => setM(null));
  }, []);

  return (
    <DocPage eyebrow="Leadership" title="President's Message"
      lead={m?.heading || 'A message from the Central President of TNR.'} source={false}>
      {m === undefined && <P>Loading…</P>}
      {m === null && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-6">
          <P>The President&apos;s message will be published here shortly.</P>
          <a href="/about/executive-committee" className="inline-flex items-center gap-1.5 text-[14px] font-bold" style={{ color: C.green }}>
            Meet the Central Executive Committee <ArrowRight size={14} aria-hidden="true" />
          </a>
        </div>
      )}
      {m && (
        <article>
          <div className="mb-8 flex items-center gap-4">
            {m.photo_url && <img src={m.photo_url} alt={m.name || ''} className="h-24 w-24 rounded-2xl object-cover" />}
            <div>
              {m.name && <div className="text-[20px] font-black" style={{ color: C.deep }}>{m.name}</div>}
              {m.designation && <div className="text-[14px] font-semibold text-gray-600">{m.designation}, Tehreek-e-Nojawanan Roundu</div>}
            </div>
          </div>
          {String(m.message).split(/\n{2,}/).map(t => t.trim()).filter(Boolean).map((t, i) => (
            <P key={i}>{t}</P>
          ))}
          {m.signature_url && <img src={m.signature_url} alt="" className="mt-6 h-16 w-auto opacity-90" />}
          {m.name && <div className="mt-2 font-black" style={{ color: C.deep }}>{m.name}</div>}
        </article>
      )}
    </DocPage>
  );
}
