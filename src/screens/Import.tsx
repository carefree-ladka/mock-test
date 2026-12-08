import { useState } from "react";
import type { Paper, Result } from "../types";
import { parsePaper, SAMPLE_JSON, SAMPLE_PROMPT } from "../parse";

interface Props {
  papers: Paper[];
  results: Result[];
  onPapers: (p: Paper[]) => void;
  onOpen: (p: Paper) => void;
  onViewResult: (r: Result) => void;
  onDeleteResult: (id: string) => void;
  onClearAllResults: () => void;
}

const fmtDate = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export default function Import({ papers, results, onPapers, onOpen, onViewResult, onDeleteResult, onClearAllResults }: Props) {
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const submit = () => {
    const r = parsePaper(text);
    if (!r.ok) { setErrors(r.errors); setWarnings([]); return; }
    setErrors([]);
    setWarnings(r.warnings);
    onPapers([r.paper, ...papers]);
    setText("");
    onOpen(r.paper);
  };

  const copyPrompt = async () => {
    try { await navigator.clipboard.writeText(SAMPLE_PROMPT); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch { /* clipboard blocked */ }
  };

  return (
    <div className="page">
      <header className="top">
        <div className="brand"><span className="mark">✓</span> Mock<span className="dim">Test</span></div>
      </header>

      <main className="import" style={{ paddingBottom: '4rem' }}>
        <section className="col-main">
          <h1>Paste a paper</h1>
          <p className="lead">Generate questions in ChatGPT with the prompt on the right, paste the JSON here, and you're in an exam-style test.</p>

          <textarea
            className="paste"
            spellCheck={false}
            placeholder={SAMPLE_JSON}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />

          {errors.length > 0 && (
            <ul className="msg err">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
          )}
          {warnings.length > 0 && (
            <ul className="msg warn">{warnings.map((e, i) => <li key={i}>{e}</li>)}</ul>
          )}

          <div className="row">
            <button className="btn primary" onClick={submit} disabled={!text.trim()}>Load paper →</button>
            <button className="btn" onClick={() => setText(SAMPLE_JSON)}>Insert sample</button>
          </div>
        </section>

        <aside className="col-side">
          <div className="card">
            <div className="card-h">
              <h3>ChatGPT prompt</h3>
              <button className="btn sm" onClick={copyPrompt}>{copied ? "Copied" : "Copy"}</button>
            </div>
            <pre className="prompt">{SAMPLE_PROMPT}</pre>
            <p className="hint">Replace &lt;TOPIC&gt; and &lt;N&gt;. Answers can be letters (A–D); missing marks fall back to +2 / −0.5.</p>
          </div>
        </aside>
      </main>

      {papers.length > 0 && (
        <section className="list">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2>Saved papers</h2>
            <button
              className="btn sm"
              style={{ background: '#dc2626', color: 'white', borderColor: '#dc2626' }}
              onClick={() => {
                if (confirm(`Delete all ${papers.length} saved papers? This action cannot be undone.`)) {
                  onPapers([]);
                }
              }}
            >
              🗑️ Clear All
            </button>
          </div>
          {papers.map((p) => {
            const attempts = results.filter((r) => r.paperId === p.id).length;
            return (
              <div className="item" key={p.id}>
                <div className="item-main" onClick={() => onOpen(p)}>
                  <div className="item-title">{p.title}</div>
                  <div className="item-sub">
                    {p.questions.length} questions · {p.durationMins} min · +{p.marksCorrect} / −{p.marksWrong} · {fmtDate(p.createdAt)}
                    {attempts > 0 && ` · ${attempts} attempt${attempts > 1 ? "s" : ""}`}
                  </div>
                </div>
                <button className="btn sm" onClick={() => onOpen(p)}>Open</button>
                <button
                  className="btn sm ghost"
                  onClick={() => { if (confirm(`Delete "${p.title}"?`)) onPapers(papers.filter((x) => x.id !== p.id)); }}
                >Delete</button>
              </div>
            );
          })}
        </section>
      )}

      {results.length > 0 && (
        <section className="list">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2>Past attempts</h2>
            <button
              className="btn sm"
              style={{ background: '#dc2626', color: 'white', borderColor: '#dc2626' }}
              onClick={() => {
                if (confirm(`Delete all ${results.length} past attempts? This action cannot be undone.`)) {
                  onClearAllResults();
                }
              }}
            >
              🗑️ Clear All
            </button>
          </div>
          {results.map((r) => (
            <div className="item" key={r.id}>
              <div className="item-main" onClick={() => onViewResult(r)}>
                <div className="item-title">{r.paperTitle}</div>
                <div className="item-sub">{fmtDate(r.finishedAt)} · {r.correct} correct · {r.wrong} wrong · {r.skipped} skipped</div>
              </div>
              <div className="score-chip">{r.score} / {r.maxScore}</div>
              <button className="btn sm" onClick={() => onViewResult(r)}>Review</button>
              <button className="btn sm ghost" onClick={() => onDeleteResult(r.id)}>Remove</button>
            </div>
          ))}
        </section>
      )}

      <footer style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        textAlign: 'center',
        padding: '0.75rem 1rem',
        fontSize: '0.8rem',
        color: '#6b7280',
        background: 'rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(8px)',
        borderTop: '1px solid #e5e7eb',
        zIndex: 10
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span>💬</span>
          <span>Questions or feedback?</span>
          <a
            href="mailto:impawankum@gmail.com?subject=MockTest Feedback"
            style={{
              color: '#3b82f6',
              textDecoration: 'none',
              fontWeight: '500'
            }}
            onMouseOver={(e) => e.currentTarget.style.textDecoration = 'underline'}
            onMouseOut={(e) => e.currentTarget.style.textDecoration = 'none'}
          >
            impawankum@gmail.com
          </a>
        </div>
      </footer>
    </div>
  );
}
