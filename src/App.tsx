import { useState } from "react";
import type { Attempt, Paper, Result } from "./types";
import { loadAttempt, loadPapers, loadResults, saveAttempt, savePapers, saveResults } from "./storage";
import { scoreAttempt } from "./parse";
import Import from "./screens/Import";
import Instructions from "./screens/Instructions";
import Test from "./screens/Test";
import ResultScreen from "./screens/ResultScreen";

type View =
  | { name: "import" }
  | { name: "instructions"; paper: Paper }
  | { name: "test"; paper: Paper }
  | { name: "result"; result: Result };

export default function App() {
  const [papers, setPapers] = useState<Paper[]>(loadPapers);
  const [results, setResults] = useState<Result[]>(loadResults);
  const [attempt, setAttempt] = useState<Attempt | null>(loadAttempt);
  const [view, setView] = useState<View>(() => {
    const a = loadAttempt();
    const p = a && loadPapers().find((x) => x.id === a.paperId);
    return a && p ? { name: "test", paper: p } : { name: "import" };
  });

  const updatePapers = (p: Paper[]) => { setPapers(p); savePapers(p); };

  const startAttempt = (paper: Paper) => {
    const now = Date.now();
    const n = paper.questions.length;
    const a: Attempt = {
      paperId: paper.id,
      answers: Array(n).fill(null),
      visited: Array(n).fill(false),
      marked: Array(n).fill(false),
      timeSpent: Array(n).fill(0),
      current: 0,
      startedAt: now,
      endsAt: now + paper.durationMins * 60_000,
    };
    setAttempt(a);
    saveAttempt(a);
    setView({ name: "test", paper });
  };

  const finish = (paper: Paper, a: Attempt) => {
    const s = scoreAttempt(paper, a.answers);
    const r: Result = {
      id: Date.now().toString(36),
      paperId: paper.id,
      paperTitle: paper.title,
      finishedAt: Date.now(),
      answers: a.answers,
      timeSpent: a.timeSpent,
      durationUsedSecs: Math.min(
        Math.round((Date.now() - a.startedAt) / 1000),
        paper.durationMins * 60
      ),
      snapshot: paper,
      ...s,
    };
    const next = [r, ...results].slice(0, 100);
    setResults(next);
    saveResults(next);
    setAttempt(null);
    saveAttempt(null);
    setView({ name: "result", result: r });
  };

  if (view.name === "import")
    return (
      <Import
        papers={papers}
        results={results}
        onPapers={updatePapers}
        onOpen={(paper) => setView({ name: "instructions", paper })}
        onViewResult={(result) => setView({ name: "result", result })}
        onDeleteResult={(id) => {
          const next = results.filter((r) => r.id !== id);
          setResults(next);
          saveResults(next);
        }}
        onClearAllResults={() => {
          setResults([]);
          saveResults([]);
        }}
      />
    );

  if (view.name === "instructions")
    return (
      <Instructions
        paper={view.paper}
        onBack={() => setView({ name: "import" })}
        onChange={(paper) => {
          updatePapers(papers.map((p) => (p.id === paper.id ? paper : p)));
          setView({ name: "instructions", paper });
        }}
        onStart={startAttempt}
      />
    );

  if (view.name === "test" && attempt)
    return (
      <Test
        paper={view.paper}
        attempt={attempt}
        onAttempt={(a) => { setAttempt(a); saveAttempt(a); }}
        onSubmit={(a) => finish(view.paper, a)}
      />
    );

  if (view.name === "result")
    return (
      <ResultScreen
        result={view.result}
        onHome={() => setView({ name: "import" })}
        onRetake={() => {
          const p = papers.find((x) => x.id === view.result.paperId) ?? view.result.snapshot;
          setView({ name: "instructions", paper: p });
        }}
      />
    );

  return null;
}
