import { useState } from "react";
import jsPDF from "jspdf";
import { Pie } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import type { Result } from "../types";

// Register Chart.js components
ChartJS.register(ArcElement, Tooltip, Legend);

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

  const downloadPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const lineHeight = 7;
    let y = margin;

    // Helper to add new page if needed
    const checkPageBreak = (neededSpace: number) => {
      if (y + neededSpace > pageHeight - margin) {
        doc.addPage();
        y = margin;
        return true;
      }
      return false;
    };

    // Title
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("Test Result Summary", margin, y);
    y += 10;

    // Test name
    doc.setFontSize(14);
    doc.setFont("helvetica", "normal");
    doc.text(r.paperTitle, margin, y);
    y += 10;

    // Score section
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text(`Score: ${+r.score.toFixed(2)} / ${r.maxScore} (${pct}%)`, margin, y);
    y += 8;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Time: ${mmss(r.durationUsedSecs)} of ${p.durationMins} min`, margin, y);
    y += 10;

    // Stats
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Statistics:", margin, y);
    y += lineHeight;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(`Correct: ${r.correct} (+${+(r.correct * p.marksCorrect).toFixed(2)} marks)`, margin + 5, y);
    y += lineHeight;
    doc.text(`Wrong: ${r.wrong} (-${+(r.wrong * p.marksWrong).toFixed(2)} marks)`, margin + 5, y);
    y += lineHeight;
    doc.text(`Skipped: ${r.skipped}`, margin + 5, y);
    y += lineHeight;
    doc.text(`Accuracy: ${accuracy}% (${attempted}/${total} attempted)`, margin + 5, y);
    y += 12;

    // Questions review
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Question-wise Analysis:", margin, y);
    y += 10;

    p.questions.forEach((q, i) => {
      const a = r.answers[i];
      const kind = a === null ? "SKIPPED" : a === q.answer ? "CORRECT" : "WRONG";

      checkPageBreak(40);

      // Question header
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      const status = kind === "CORRECT" ? "✓" : kind === "WRONG" ? "✗" : "○";
      doc.text(`${status} Q${i + 1} [${kind}] - ${mmss(r.timeSpent[i] ?? 0)}`, margin, y);
      y += lineHeight;

      // Question text
      doc.setFont("helvetica", "normal");
      const lines = doc.splitTextToSize(q.text, pageWidth - 2 * margin);
      lines.forEach((line: string) => {
        checkPageBreak(lineHeight);
        doc.text(line, margin, y);
        y += lineHeight;
      });
      y += 2;

      // Options
      q.options.forEach((o, oi) => {
        checkPageBreak(lineHeight);
        const letter = String.fromCharCode(65 + oi);
        let prefix = `${letter}. `;
        if (oi === q.answer) prefix += "[CORRECT] ";
        if (oi === a && oi !== q.answer) prefix += "[YOUR ANSWER] ";

        const optLines = doc.splitTextToSize(`${prefix}${o}`, pageWidth - 2 * margin - 5);
        optLines.forEach((line: string) => {
          checkPageBreak(lineHeight);
          doc.text(line, margin + 5, y);
          y += lineHeight;
        });
      });

      // Explanation if available
      if (q.explanation) {
        y += 2;
        checkPageBreak(lineHeight * 2);
        doc.setFont("helvetica", "italic");
        doc.text("Solution:", margin + 5, y);
        y += lineHeight;
        doc.setFont("helvetica", "normal");
        const explLines = doc.splitTextToSize(q.explanation, pageWidth - 2 * margin - 5);
        explLines.forEach((line: string) => {
          checkPageBreak(lineHeight);
          doc.text(line, margin + 5, y);
          y += lineHeight;
        });
      }

      y += 8;
    });

    // Save the PDF
    const fileName = `${r.paperTitle.replace(/[^a-z0-9]/gi, '_')}_Result.pdf`;
    doc.save(fileName);
  };

  const rows = p.questions
    .map((q, i) => {
      const a = r.answers[i];
      const kind: Filter = a === null ? "skipped" : a === q.answer ? "correct" : "wrong";
      return { q, i, a, kind };
    })
    .filter((x) => filter === "all" || x.kind === filter);

  // Chart data
  const chartData = {
    labels: ['Correct', 'Wrong', 'Skipped'],
    datasets: [
      {
        data: [r.correct, r.wrong, r.skipped],
        backgroundColor: [
          'rgba(34, 197, 94, 0.8)',  // Green for correct
          'rgba(239, 68, 68, 0.8)',   // Red for wrong
          'rgba(156, 163, 175, 0.8)', // Gray for skipped
        ],
        borderColor: [
          'rgba(34, 197, 94, 1)',
          'rgba(239, 68, 68, 1)',
          'rgba(156, 163, 175, 1)',
        ],
        borderWidth: 2,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          padding: 15,
          font: {
            size: 13,
            family: "'Inter', system-ui, sans-serif",
          },
          color: '#1f2937',
          usePointStyle: true,
          pointStyle: 'circle',
        },
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        padding: 12,
        titleFont: {
          size: 14,
          family: "'Inter', system-ui, sans-serif",
        },
        bodyFont: {
          size: 13,
          family: "'Inter', system-ui, sans-serif",
        },
        callbacks: {
          label: function(context: any) {
            const label = context.label || '';
            const value = context.parsed || 0;
            const percentage = ((value / total) * 100).toFixed(1);
            return `${label}: ${value} (${percentage}%)`;
          }
        }
      },
    },
  };

  return (
    <div className="page">
      <header className="top">
        <div className="brand"><span className="mark">✓</span> Mock<span className="dim">Test</span></div>
        <div className="row">
          <button className="btn" onClick={downloadPDF}>📥 Download PDF</button>
          <button className="btn" onClick={onRetake}>Retake</button>
          <button className="btn primary" onClick={onHome}>Home</button>
        </div>
      </header>

      <main className="doc wide">
        <p className="eyebrow">Result</p>
        <h1>{r.paperTitle}</h1>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '1.5rem', alignItems: 'start' }} className="result-layout">
          <div>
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
          </div>

          <div style={{ padding: '1.5rem', background: 'white', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', position: 'sticky', top: '1rem' }}>
            <h3 style={{ textAlign: 'center', marginBottom: '1rem', fontSize: '0.95rem', color: '#1f2937', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Performance</h3>
            <div style={{ maxWidth: '280px', margin: '0 auto' }}>
              <Pie data={chartData} options={chartOptions} />
            </div>
          </div>
        </div>

        <style>{`
          @media (max-width: 1024px) {
            .result-layout {
              grid-template-columns: 1fr !important;
            }
          }
        `}</style>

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
