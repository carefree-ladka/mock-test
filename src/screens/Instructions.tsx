import { useState } from "react";
import type { Paper } from "../types";

interface Props {
  paper: Paper;
  onBack: () => void;
  onChange: (p: Paper) => void;
  onStart: (p: Paper) => void;
}

const n = (v: string, d: number) => { const x = parseFloat(v); return Number.isFinite(x) && x >= 0 ? x : d; };

export default function Instructions({ paper, onBack, onChange, onStart }: Props) {
  const [step, setStep] = useState<0 | 1>(0);
  const [agree, setAgree] = useState(false);
  const total = paper.questions.length;
  const sections = Array.from(new Set(paper.questions.map((q) => q.section).filter(Boolean)));

  const handleStart = async () => {
    // Request fullscreen
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.warn("Could not enter fullscreen:", err);
    }
    // Start the test regardless of fullscreen success
    onStart(paper);
  };

  return (
    <div className="page narrow">
      <header className="top">
        <div className="brand"><span className="mark">✓</span> Mock<span className="dim">Test</span></div>
      </header>

      {step === 0 ? (
        <main className="doc">
          <h1>{paper.title}</h1>
          <div className="stats-row">
            <div><span>Questions</span><b>{total}</b></div>
            <div><span>Duration</span><b>{paper.durationMins} min</b></div>
            <div><span>Max marks</span><b>{+(total * paper.marksCorrect).toFixed(2)}</b></div>
          </div>

          <h3>Marking scheme</h3>
          <div className="edit-grid">
            <label>Duration (min)
              <input type="number" min={1} value={paper.durationMins}
                onChange={(e) => onChange({ ...paper, durationMins: Math.max(1, Math.round(n(e.target.value, 1))) })} />
            </label>
            <label>Marks per correct
              <input type="number" min={0} step={0.25} value={paper.marksCorrect}
                onChange={(e) => onChange({ ...paper, marksCorrect: n(e.target.value, 0) })} />
            </label>
            <label>Negative per wrong
              <input type="number" min={0} step={0.25} value={paper.marksWrong}
                onChange={(e) => onChange({ ...paper, marksWrong: n(e.target.value, 0) })} />
            </label>
          </div>

          <h3>Read carefully</h3>
          <ol className="rules">
            <li>The test has <b>{total}</b> questions{sections.length > 0 && <> across {sections.length} sections</>}. Each has options with exactly one correct answer.</li>
            <li>You have <b>{paper.durationMins} minutes</b>. The timer keeps running if you refresh the page; the test auto-submits at zero.</li>
            <li>Each correct answer gives <b>+{paper.marksCorrect}</b>. Each wrong answer deducts <b>{paper.marksWrong}</b>. Unattempted questions score nothing.</li>
            <li>Use <b>Save &amp; Next</b> to record an answer. Clicking a number in the palette does not save a selection you haven't saved.</li>
            <li><b>Mark for Review</b> flags a question to revisit. If answered, the answer still counts.</li>
            <li>Keyboard: <kbd>1</kbd>–<kbd>4</kbd> or <kbd>A</kbd>–<kbd>D</kbd> select, <kbd>Enter</kbd> save &amp; next, <kbd>M</kbd> mark &amp; next, <kbd>←</kbd> <kbd>→</kbd> move.</li>
          </ol>

          <div className="foot">
            <button className="btn" onClick={onBack}>← Back</button>
            <button className="btn primary" onClick={() => setStep(1)}>Next</button>
          </div>
        </main>
      ) : (
        <main className="doc">
          <h1>Ready?</h1>
          <p className="lead">{total} questions · {paper.durationMins} min · +{paper.marksCorrect} / −{paper.marksWrong}</p>

          <h3>Read the following instructions carefully:</h3>
          <ol className="rules">
            <li>The test contains <b>{total}</b> questions.</li>
            <li>Each question has 4 options out of which only one is correct.</li>
            <li>You have to finish the test in <b>{paper.durationMins} minutes</b>.</li>
            <li>You will be awarded <b>{paper.marksCorrect} marks</b> for each correct answer and <b>{paper.marksWrong}</b> will be deducted for each wrong answer.</li>
            <li>There is no negative marking for the questions that you have not attempted.</li>
          </ol>

          <label className="check">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            I have understood and agree to the above instructions.
          </label>
          <div className="foot">
            <button className="btn" onClick={() => setStep(0)}>Previous</button>
            <button className="btn primary" disabled={!agree} onClick={handleStart}>I am ready to begin</button>
          </div>
        </main>
      )}
    </div>
  );
}
