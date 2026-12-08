import { useCallback, useEffect, useRef, useState } from "react";
import type { Attempt, Paper } from "../types";

interface Props {
  paper: Paper;
  attempt: Attempt;
  onAttempt: (a: Attempt) => void;
  onSubmit: (a: Attempt) => void;
}

const pad = (n: number) => String(n).padStart(2, "0");
const fmt = (s: number) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;

export default function Test({ paper, attempt, onAttempt, onSubmit }: Props) {
  const total = paper.questions.length;
  const [a, setA] = useState<Attempt>(() => {
    const v = [...attempt.visited];
    v[attempt.current] = true;
    return { ...attempt, visited: v };
  });
  // unsaved selection for the current question
  const [draft, setDraft] = useState<number | null>(a.answers[a.current]);
  const [left, setLeft] = useState(() => Math.max(0, Math.round((attempt.endsAt - Date.now()) / 1000)));
  const [confirming, setConfirming] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [showWarning, setShowWarning] = useState(false);
  const [warningCount, setWarningCount] = useState(0);
  const submitted = useRef(false);
  const aRef = useRef(a);
  aRef.current = a;

  const commit = useCallback((next: Attempt) => { setA(next); onAttempt(next); }, [onAttempt]);

  const submit = useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    // Exit fullscreen when submitting
    if (document.fullscreenElement) {
      document.exitFullscreen().catch((err) => console.warn("Could not exit fullscreen:", err));
    }
    onSubmit(aRef.current);
  }, [onSubmit]);

  // timer + per-question time tracking
  useEffect(() => {
    const id = setInterval(() => {
      const remaining = Math.max(0, Math.round((aRef.current.endsAt - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining <= 0) { submit(); return; }
      const t = [...aRef.current.timeSpent];
      t[aRef.current.current] += 1;
      aRef.current = { ...aRef.current, timeSpent: t };
      setA(aRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [submit]);

  // persist periodically (cheap) so refresh keeps state
  useEffect(() => {
    const id = setInterval(() => onAttempt(aRef.current), 5000);
    return () => clearInterval(id);
  }, [onAttempt]);

  const goTo = useCallback((i: number, base?: Attempt) => {
    const cur = base ?? aRef.current;
    const idx = Math.min(total - 1, Math.max(0, i));
    const v = [...cur.visited];
    v[idx] = true;
    const next = { ...cur, current: idx, visited: v };
    commit(next);
    setDraft(next.answers[idx]);
    setShowPalette(false);
  }, [commit, total]);

  const saveAndNext = useCallback((mark: boolean) => {
    const cur = aRef.current;
    const answers = [...cur.answers];
    answers[cur.current] = draft;
    const marked = [...cur.marked];
    marked[cur.current] = mark;
    const base = { ...cur, answers, marked };
    if (cur.current < total - 1) goTo(cur.current + 1, base);
    else commit(base);
  }, [draft, goTo, commit, total]);

  const clear = () => {
    setDraft(null);
    const cur = aRef.current;
    const answers = [...cur.answers];
    answers[cur.current] = null;
    commit({ ...cur, answers });
  };

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;

      // Prevent ESC from exiting fullscreen during test
      if (e.key === "Escape" && document.fullscreenElement) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      if (confirming) return;
      const q = paper.questions[aRef.current.current];
      const k = e.key.toLowerCase();
      const idx = "1234567890".includes(k) ? parseInt(k, 10) - 1 : "abcdef".indexOf(k);
      if (idx >= 0 && idx < q.options.length && !e.metaKey && !e.ctrlKey) { setDraft((d) => (d === idx ? null : idx)); }
      else if (e.key === "Enter") saveAndNext(false);
      else if (k === "m") saveAndNext(true);
      else if (e.key === "ArrowRight") goTo(aRef.current.current + 1);
      else if (e.key === "ArrowLeft") goTo(aRef.current.current - 1);
    };
    window.addEventListener("keydown", onKey, true); // Use capture phase to intercept ESC early
    return () => window.removeEventListener("keydown", onKey, true);
  }, [paper, saveAndNext, goTo, confirming]);

  // Detect tab switching, minimizing, or fullscreen exit
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !submitted.current) {
        setWarningCount((c) => c + 1);
        setShowWarning(true);
      }
    };

    const handleFullscreenChange = () => {
      // If fullscreen was exited (not by us during submit)
      if (!document.fullscreenElement && !submitted.current) {
        setWarningCount((c) => c + 1);
        setShowWarning(true);
        // Try to re-enter fullscreen
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch((err) => {
            console.warn("Could not re-enter fullscreen:", err);
          });
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const q = paper.questions[a.current];
  const answered = a.answers.filter((x) => x !== null).length;
  const markedCount = a.marked.filter(Boolean).length;
  const notAnswered = a.visited.filter((v, i) => v && a.answers[i] === null).length;
  const notVisited = total - a.visited.filter(Boolean).length;

  const status = (i: number) => {
    const ans = a.answers[i] !== null;
    if (a.marked[i]) return ans ? "marked-ans" : "marked";
    if (ans) return "answered";
    if (a.visited[i]) return "unanswered";
    return "fresh";
  };

  const palette = (
    <>
      <div className="legend">
        <span><i className="sq answered" />Answered <b>{answered}</b></span>
        <span><i className="sq unanswered" />Not answered <b>{notAnswered}</b></span>
        <span><i className="sq fresh" />Not visited <b>{notVisited}</b></span>
        <span><i className="sq marked" />Review <b>{markedCount}</b></span>
      </div>
      <div className="grid">
        {paper.questions.map((_, i) => (
          <button key={i} className={`qn ${status(i)} ${i === a.current ? "cur" : ""}`} onClick={() => goTo(i)}>
            {i + 1}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <div className="exam">
      <header className="exam-top">
        <div className="exam-title">
          <b>{paper.title}</b>
          <span>{total} questions · +{paper.marksCorrect} / −{paper.marksWrong}</span>
        </div>
        <div className="exam-tools">
          <button className="btn sm" onClick={() => setZoom((z) => Math.max(0.85, +(z - 0.1).toFixed(2)))}>A−</button>
          <button className="btn sm" onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}>A+</button>
          <button className="btn sm palette-toggle" onClick={() => setShowPalette((s) => !s)}>Palette</button>
          <div className={`timer ${left <= 60 ? "low" : ""}`}><span>Time left</span>{fmt(left)}</div>
          <button className="btn dark" onClick={() => setConfirming(true)}>Submit</button>
        </div>
      </header>

      <div className="exam-body">
        <section className="qpane" style={{ fontSize: `${zoom}rem` }}>
          <div className="q-meta">
            <span>{q.section ? `${q.section} · ` : ""}Question {a.current + 1} of {total}</span>
            <span className="muted">{fmt(a.timeSpent[a.current])} on this</span>
          </div>
          <div className="q-text">{q.text}</div>
          <div className="opts">
            {q.options.map((o, i) => (
              <label key={i} className={`opt ${draft === i ? "sel" : ""}`}>
                <input
                  type="radio"
                  name="opt"
                  checked={draft === i}
                  onChange={() => setDraft(i)}
                  onClick={() => { if (draft === i) setDraft(null); }}
                />
                <span className="letter">{String.fromCharCode(65 + i)}</span>
                <span>{o}</span>
              </label>
            ))}
          </div>
        </section>

        <aside className={`side ${showPalette ? "open" : ""}`}>{palette}</aside>
      </div>

      <footer className="exam-foot">
        <div className="row">
          <button className="btn" onClick={() => saveAndNext(true)}>Mark for Review &amp; Next</button>
          <button className="btn" onClick={clear}>Clear Response</button>
        </div>
        <div className="row">
          <button className="btn" disabled={a.current === 0} onClick={() => goTo(a.current - 1)}>← Previous</button>
          <button className="btn primary" onClick={() => saveAndNext(false)}>
            {a.current === total - 1 ? "Save" : "Save & Next"}
          </button>
        </div>
      </footer>

      {confirming && (
        <div className="modal-bg" onClick={() => setConfirming(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Submit test?</h2>
            <table>
              <tbody>
                <tr><td>Answered</td><td>{answered}</td></tr>
                <tr><td>Not answered</td><td>{total - answered}</td></tr>
                <tr><td>Marked for review</td><td>{markedCount}</td></tr>
                <tr><td>Time left</td><td>{fmt(left)}</td></tr>
              </tbody>
            </table>
            {draft !== a.answers[a.current] && (
              <p className="msg warn">The current selection isn't saved yet. Press Cancel, then Save &amp; Next.</p>
            )}
            <div className="row end">
              <button className="btn" onClick={() => setConfirming(false)}>Cancel</button>
              <button className="btn dark" onClick={submit}>Submit now</button>
            </div>
          </div>
        </div>
      )}

      {showWarning && (
        <div className="modal-bg" onClick={() => setShowWarning(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>⚠️ Warning</h2>
            <p className="msg warn">
              You have switched tabs, minimized the browser, or exited fullscreen mode.
              This action has been recorded.
            </p>
            <p>
              <b>Warning count: {warningCount}</b>
            </p>
            <p style={{ fontSize: "0.9em", color: "#666" }}>
              Please stay in fullscreen mode and do not switch tabs during the exam.
              Multiple violations may result in test termination.
            </p>
            <div className="row end">
              <button className="btn primary" onClick={() => setShowWarning(false)}>I Understand</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
