import { useState } from "react";
import type { Result } from "../types";

interface Props { result: Result; onHome: () => void; onRetake: () => void; }

const mmss = (s: number) => `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
type Filter = "all" | "correct" | "wrong" | "skipped";

export default function ResultScreen({ result: r, onHome, onRetake }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const p = r.snapshot;
  const attempted = r.correct + r.wrong;
  const accuracy = attempted ? Math.round((r.correct / attempted) * 100) : 0;
  const pct = r.maxScore ? Math.max(0, Math.round((r.score / r.maxScore) * 100)) : 0;
  const total = p.questions.length;

  const rows = p.questions
    .map((q, i) => {
      const a = r.answers[i];
      const kind: Filter = a === null ? "skipped" : a === q.answer ? "correct" : "wrong";
      return { q, i, a, kind };
    })
    .filter((x) => filter === "all" || x.kind === filter);

  return (
    <div className="page">
      <header className="top">
        <div className="brand"><span className="mark">✓</span> Mock<span className="dim">Test</span></div>
        <div className="row">
          <button className="btn" onClick={onRetake}>Retake</button>
          <button className="btn primary" onClick={onHome}>Home</button>
        </div>
      </header>

      <main className="doc wide">
        <p className="eyebrow">Result</p>
        <h1>{r.paperTitle}</h1>

        <div className="hero">
          <div className="big">
            <span className="num">{+r.score.toFixed(2)}</span>
            <span className="of">/ {r.maxScore}</span>
          </div>
          <div className="bar"><i style={{ width: `${pct}%` }} /></div>
          <div className="hero-sub">{pct}% · {mmss(r.durationUsedSecs)} of {p.durationMins} min</div>
        </div>

        <div className="stat-grid">
          <div className="stat"><span>Correct</span><b>{r.correct}</b><em>+{+(r.correct * p.marksCorrect).toFixed(2)}</em></div>
          <div className="stat"><span>Wrong</span><b>{r.wrong}</b><em>−{+(r.wrong * p.marksWrong).toFixed(2)}</em></div>
          <div className="stat"><span>Skipped</span><b>{r.skipped}</b><em>0</em></div>
          <div className="stat"><span>Accuracy</span><b>{accuracy}%</b><em>{attempted}/{total} attempted</em></div>
        </div>

        <div className="filters">
          {(["all", "correct", "wrong", "skipped"] as Filter[]).map((f) => (
            <button key={f} className={`chip ${filter === f ? "on" : ""}`} onClick={() => setFilter(f)}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>

        <div className="review">
          {rows.length === 0 && <p className="muted">Nothing here.</p>}
          {rows.map(({ q, i, a, kind }) => (
            <article className="rq" key={i}>
              <div className="rq-h">
                <span className={`tag ${kind}`}>{kind}</span>
                <span className="muted">Q{i + 1} · {mmss(r.timeSpent[i] ?? 0)}</span>
              </div>
              <p className="rq-text">{q.text}</p>
              <ul>
                {q.options.map((o, oi) => {
                  const cls = oi === q.answer ? "right" : oi === a ? "bad" : "";
                  return (
                    <li key={oi} className={cls}>
                      <span className="letter">{String.fromCharCode(65 + oi)}</span>
                      <span>{o}</span>
                      {oi === q.answer && <em>Correct</em>}
                      {oi === a && oi !== q.answer && <em>Your answer</em>}
                    </li>
                  );
                })}
              </ul>
              {q.explanation && <p className="expl"><b>Solution.</b> {q.explanation}</p>}
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
