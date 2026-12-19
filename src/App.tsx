import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, ClipboardList, FileUp, Trash2 } from 'lucide-react';
import { parseClaim } from './parser';
import { sampleReceipt } from './sampleData';
import { loadClaims, saveClaims } from './storage';
import { Claim, ChecklistItem } from './types';

function formatMoney(value?: number) {
  return typeof value === 'number' ? value.toLocaleString(undefined, { style: 'currency', currency: 'USD' }) : 'Not found';
}

function recomputeStatus(items: ChecklistItem[]): Claim['status'] {
  const done = items.filter((i) => i.status === 'done').length;
  if (done === 0) return 'in-progress';
  if (done === items.length) return 'complete';
  const submitDone = items.some((i) => i.category === 'submit' && i.status === 'done');
  return submitDone ? 'submitted' : 'ready-to-submit';
}

export function App() {
  const [sourceText, setSourceText] = useState(sampleReceipt);
  const [claims, setClaims] = useState<Claim[]>(() => loadClaims());
  const [activeId, setActiveId] = useState<string | null>(() => loadClaims()[0]?.id ?? null);

  useEffect(() => saveClaims(claims), [claims]);

  const activeClaim = useMemo(() => claims.find((c) => c.id === activeId) ?? claims[0], [claims, activeId]);

  function generateClaim() {
    if (!sourceText.trim()) return;
    const claim = parseClaim(sourceText);
    setClaims((current) => [claim, ...current]);
    setActiveId(claim.id);
  }

  async function handleUpload(file?: File) {
    if (!file) return;
    const text = await file.text();
    setSourceText(text);
  }

  function toggleItem(claimId: string, itemId: string) {
    setClaims((current) => current.map((claim) => {
      if (claim.id !== claimId) return claim;
      const items = claim.checklistItems.map((item) => item.id === itemId ? { ...item, status: item.status === 'done' ? 'pending' as const : 'done' as const } : item);
      return { ...claim, checklistItems: items, status: recomputeStatus(items) };
    }));
  }

  function deleteClaim(claimId: string) {
    setClaims((current) => current.filter((c) => c.id !== claimId));
    if (activeId === claimId) setActiveId(null);
  }

  const completeCount = activeClaim?.checklistItems.filter((i) => i.status === 'done').length ?? 0;
  const totalCount = activeClaim?.checklistItems.length ?? 0;

  return <div className="app-shell">
    <header className="hero">
      <div>
        <p className="eyebrow">Finance-lite paperwork helper</p>
        <h1>Calm Claim</h1>
        <p className="subtitle">Paste or upload a receipt / claim letter. Get one clear checklist with deadlines and one-click status tracking.</p>
      </div>
      <div className="hero-card">
        <ClipboardList size={28} />
        <strong>{claims.length}</strong>
        <span>saved claim{claims.length === 1 ? '' : 's'} on this browser</span>
      </div>
    </header>

    <main className="grid">
      <section className="panel input-panel">
        <div className="panel-title">
          <h2>1. Add receipt or letter</h2>
          <label className="upload-button"><FileUp size={18} /> Upload<input type="file" accept=".txt,.md,.csv,text/*" onChange={(e) => handleUpload(e.target.files?.[0])} /></label>
        </div>
        <textarea value={sourceText} onChange={(e) => setSourceText(e.target.value)} placeholder="Paste insurance receipt, bill, or claim letter text here..." />
        <div className="actions">
          <button className="primary" onClick={generateClaim}>Generate claim checklist</button>
          <button className="ghost" onClick={() => setSourceText(sampleReceipt)}>Load sample</button>
          <button className="ghost" onClick={() => setSourceText('')}>Clear</button>
        </div>
      </section>

      <aside className="panel history-panel">
        <h2>Saved claims</h2>
        {claims.length === 0 && <p className="muted">Generated claims will appear here.</p>}
        <div className="claim-list">
          {claims.map((claim) => <button key={claim.id} className={`claim-tab ${activeClaim?.id === claim.id ? 'active' : ''}`} onClick={() => setActiveId(claim.id)}>
            <span>{claim.vendor}</span>
            <small>{claim.dueDate ? `Due ${claim.dueDate}` : 'No deadline found'} · {claim.status}</small>
          </button>)}
        </div>
      </aside>
    </main>

    {activeClaim && <section className="panel result-panel">
      <div className="result-header">
        <div>
          <p className="eyebrow">2. Action plan</p>
          <h2>{activeClaim.vendor}</h2>
          <p className="muted">Created {new Date(activeClaim.createdAt).toLocaleString()}</p>
        </div>
        <button className="danger" onClick={() => deleteClaim(activeClaim.id)}><Trash2 size={16} /> Delete</button>
      </div>

      <div className="summary-cards">
        <div><span>Amount</span><strong>{formatMoney(activeClaim.amount)}</strong></div>
        <div><span>Service / statement date</span><strong>{activeClaim.date ?? 'Not found'}</strong></div>
        <div><span>Deadline</span><strong>{activeClaim.dueDate ?? 'Not found'}</strong></div>
        <div><span>Status</span><strong>{activeClaim.status}</strong></div>
      </div>

      <div className="two-col">
        <div>
          <h3>Checklist ({completeCount}/{totalCount} done)</h3>
          <div className="checklist">
            {activeClaim.checklistItems.map((item) => <div key={item.id} className={`check-item ${item.status}`}>
              <button onClick={() => toggleItem(activeClaim.id, item.id)} aria-label={`Mark ${item.title} ${item.status === 'done' ? 'pending' : 'done'}`}>
                <CheckCircle2 size={22} />
              </button>
              <div>
                <strong>{item.title}</strong>
                <p>{item.detail}</p>
                {item.dueDate && <small><CalendarClock size={14} /> Due {item.dueDate}</small>}
              </div>
            </div>)}
          </div>
        </div>
        <div>
          <h3>Extracted fields</h3>
          <div className="fields">
            {activeClaim.extractedFields.map((field, index) => <div key={`${field.label}-${index}`} className="field-row">
              <span>{field.label}</span>
              <strong>{field.value}</strong>
              <em>{field.confidence}</em>
            </div>)}
          </div>
        </div>
      </div>
    </section>}
  </div>;
}
