import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Flag, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { DOMAIN_WEIGHTS, EXAM_QUESTIONS, scoreExamAttempt } from '../data/examQuestions';
import type { DomainId, ExamAttemptRecord, ExamQuestion } from '../types';

interface ExamSimulatorProps {
  history: ExamAttemptRecord[];
  onRecordAttempt: (attempt: ExamAttemptRecord) => void;
}

type ExamPhase = 'setup' | 'active' | 'results';

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ExamSimulator({ history, onRecordAttempt }: ExamSimulatorProps) {
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [mode, setMode] = useState<'full' | 'sprint' | 'domain'>('full');
  const [domainFilter, setDomainFilter] = useState<Exclude<DomainId, 'foundations'>>('connectivity');
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [initialSeconds, setInitialSeconds] = useState(0);
  const [latestResult, setLatestResult] = useState<ExamAttemptRecord | null>(null);

  const startExam = (selectedMode: 'full' | 'sprint' | 'domain') => {
    let pool: ExamQuestion[] = [];
    let duration = 75 * 60;

    if (selectedMode === 'full') {
      pool = [...EXAM_QUESTIONS];
      duration = 75 * 60;
    } else if (selectedMode === 'sprint') {
      // Proportional 15-question sample across all 6 domains
      const quotas: Record<Exclude<DomainId, 'foundations'>, number> = {
        fundamentals: 3,
        access: 3,
        connectivity: 4,
        services: 1,
        security: 2,
        automation: 2,
      };
      for (const [dom, count] of Object.entries(quotas)) {
        const subset = EXAM_QUESTIONS.filter((q) => q.domainId === dom);
        pool.push(...subset.slice(0, count));
      }
      duration = 18 * 60;
    } else {
      pool = EXAM_QUESTIONS.filter((q) => q.domainId === domainFilter);
      duration = Math.max(10, pool.length * 1.5) * 60;
    }

    setMode(selectedMode);
    setQuestions(pool);
    setCurrentIdx(0);
    setAnswers({});
    setFlagged({});
    setSecondsLeft(duration);
    setInitialSeconds(duration);
    setLatestResult(null);
    setPhase('active');
  };

  const finishExam = () => {
    const scored = scoreExamAttempt(questions, answers);
    const record: ExamAttemptRecord = {
      id: `exam-${Date.now()}`,
      dateIso: new Date().toISOString(),
      mode,
      totalQuestions: scored.totalQuestions,
      correctCount: scored.correctCount,
      scaledScore: scored.scaledScore,
      passed: scored.passed,
      durationSeconds: Math.max(1, initialSeconds - secondsLeft),
      domainBreakdown: scored.domainBreakdown,
    };
    setLatestResult(record);
    onRecordAttempt(record);
    setPhase('results');
  };

  useEffect(() => {
    if (phase !== 'active') return;
    if (secondsLeft <= 0) {
      finishExam();
      return;
    }
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, secondsLeft]);

  if (phase === 'setup') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div>
          <div className="font-mono text-xs uppercase tracking-widest text-[#9A8F7D]">
            CCNA 200-301 v1.1 Exam Simulator
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2ECE1] mt-1">
            Timed Weighted Mock Exam
          </h1>
          <p className="text-sm text-[#9A8F7D] mt-2 max-w-2xl">
            Every full exam mirrors the exact Cisco 200-301 v1.1 blueprint weights (20% Fundamentals, 20% Access,
            25% IP Connectivity, 10% IP Services, 15% Security, 10% Automation) and scores on Cisco&apos;s 300-1000 scale (825 to pass).
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="hairline-panel rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="font-mono text-xs text-[#2F6BFF]">Full Blueprint</div>
              <h2 className="font-display text-lg font-semibold text-[#F2ECE1] mt-1">60-Question Mock</h2>
              <p className="text-xs text-[#9A8F7D] mt-2">
                75-minute timer, all 6 domains at exact exam weight, including v1.1 Terraform, AI/ML, and STP Guard items.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startExam('full')}
              className="btn-signal w-full py-2.5 rounded-lg text-xs font-medium"
            >
              Start Full Exam (75 min)
            </button>
          </div>

          <div className="hairline-panel rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="font-mono text-xs text-[#D9CBB3]">Quick Check</div>
              <h2 className="font-display text-lg font-semibold text-[#F2ECE1] mt-1">15-Question Sprint</h2>
              <p className="text-xs text-[#9A8F7D] mt-2">
                18-minute proportional warm-up across all 6 domains for rapid readiness checks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startExam('sprint')}
              className="btn-ghost w-full py-2.5 rounded-lg text-xs font-medium"
            >
              Start Sprint (18 min)
            </button>
          </div>

          <div className="hairline-panel rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="font-mono text-xs text-[#D9CBB3]">Targeted Focus</div>
              <h2 className="font-display text-lg font-semibold text-[#F2ECE1]">Single Domain Drill</h2>
              <select
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value as Exclude<DomainId, 'foundations'>)}
                className="w-full px-3 py-2 rounded-lg bg-[#0C0E12] border border-[rgba(217,203,179,0.2)] font-mono text-xs text-[#F2ECE1]"
              >
                {Object.entries(DOMAIN_WEIGHTS).map(([id, meta]) => (
                  <option key={id} value={id}>
                    {meta.label} ({meta.weight}%)
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => startExam('domain')}
              className="btn-ghost w-full py-2.5 rounded-lg text-xs font-medium"
            >
              Start Domain Drill
            </button>
          </div>
        </div>

        {history.length > 0 && (
          <div className="hairline-panel rounded-xl p-5 space-y-3">
            <div className="font-mono text-xs uppercase tracking-wider text-[#9A8F7D]">Recent Attempts</div>
            <div className="space-y-2">
              {history.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#111317] border border-[rgba(217,203,179,0.09)] font-mono text-xs"
                >
                  <span className="text-[#D9CBB3] uppercase">{item.mode}</span>
                  <span className="text-[#F2ECE1]">
                    {item.correctCount}/{item.totalQuestions} · Score {item.scaledScore}/1000
                  </span>
                  <span className={item.passed ? 'text-[#38B778]' : 'text-[#E05A5A]'}>
                    {item.passed ? 'PASS' : 'NEEDS REVIEW'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (phase === 'active') {
    const q = questions[currentIdx];
    const answeredCount = Object.keys(answers).length;

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid lg:grid-cols-12 gap-6">
        {/* Question Area */}
        <div className="lg:col-span-8 hairline-panel rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(217,203,179,0.12)] pb-4">
            <div className="flex items-center gap-2 font-mono text-xs">
              <span className="text-[#D9CBB3]">
                Question {currentIdx + 1} / {questions.length}
              </span>
              <span className="text-[#9A8F7D]">·</span>
              <span className="text-[#9A8F7D]">{DOMAIN_WEIGHTS[q.domainId].label}</span>
              {q.isV11New && (
                <span className="px-2 py-0.5 rounded bg-[#2F6BFF]/15 text-[#9BB8FF] text-[10px]">v1.1</span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                className={`inline-flex items-center gap-1 font-mono text-xs px-2.5 py-1 rounded border ${
                  flagged[q.id]
                    ? 'bg-[#D89B3C]/15 border-[#D89B3C]/40 text-[#D89B3C]'
                    : 'border-[rgba(217,203,179,0.16)] text-[#9A8F7D]'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                {flagged[q.id] ? 'Flagged' : 'Flag'}
              </button>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs px-3 py-1 rounded bg-[#111317] border border-[rgba(217,203,179,0.18)] text-[#F2ECE1]">
                <Clock className="w-3.5 h-3.5 text-[#2F6BFF]" />
                {formatClock(secondsLeft)}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-lg sm:text-xl font-medium text-[#F2ECE1] leading-snug">
              {q.question}
            </h2>
            {q.codeBlock && (
              <pre className="p-4 rounded-lg bg-[#0C0E12] border border-[rgba(217,203,179,0.14)] font-mono text-xs text-[#D9CBB3] overflow-x-auto">
                {q.codeBlock}
              </pre>
            )}
            <div className="space-y-2.5">
              {q.options.map((opt, idx) => {
                const selected = answers[q.id] === idx;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                    className={`w-full text-left px-4 py-3.5 rounded-lg border text-sm transition-colors flex items-start gap-3 ${
                      selected
                        ? 'bg-[#1C2028] border-[#2F6BFF] text-[#F2ECE1]'
                        : 'bg-[#111317] border-[rgba(217,203,179,0.12)] text-[#D9CBB3] hover:border-[rgba(217,203,179,0.3)]'
                    }`}
                  >
                    <span className="font-mono text-xs text-[#9A8F7D] mt-0.5">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-[rgba(217,203,179,0.12)]">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="btn-ghost px-4 py-2 rounded-lg text-xs font-mono disabled:opacity-40"
            >
              ← Previous
            </button>
            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="btn-signal px-5 py-2 rounded-lg text-xs font-medium"
              >
                Next Question →
              </button>
            ) : (
              <button
                type="button"
                onClick={finishExam}
                className="btn-signal px-5 py-2 rounded-lg text-xs font-medium"
              >
                Submit Exam ({answeredCount}/{questions.length})
              </button>
            )}
          </div>
        </div>

        {/* Question Navigator Grid */}
        <aside className="lg:col-span-4 hairline-panel rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-[#D9CBB3]">Navigator</span>
              <span className="text-[#9A8F7D]">
                {answeredCount}/{questions.length} answered
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {questions.map((item, idx) => {
                const isCur = idx === currentIdx;
                const isAns = answers[item.id] !== undefined;
                const isFlag = Boolean(flagged[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-8 rounded font-mono text-xs border transition-colors ${
                      isCur
                        ? 'bg-[#2F6BFF] border-[#2F6BFF] text-white'
                        : isFlag
                          ? 'bg-[#D89B3C]/20 border-[#D89B3C]/50 text-[#D89B3C]'
                          : isAns
                            ? 'bg-[#1C2028] border-[rgba(217,203,179,0.3)] text-[#F2ECE1]'
                            : 'bg-[#111317] border-[rgba(217,203,179,0.1)] text-[#9A8F7D]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={finishExam}
            className="btn-ghost w-full py-2.5 rounded-lg text-xs font-mono"
          >
            Finish & Grade Now
          </button>
        </aside>
      </div>
    );
  }

  // Results Phase
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {latestResult && (
        <>
          <div className="hairline-panel rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 font-mono text-xs">
                <Trophy className={`w-4 h-4 ${latestResult.passed ? 'text-[#38B778]' : 'text-[#D89B3C]'}`} />
                <span className={latestResult.passed ? 'text-[#38B778]' : 'text-[#D89B3C]'}>
                  {latestResult.passed ? 'PASSING SCORE (825+ THRESHOLD)' : 'BELOW 825 PASS THRESHOLD'}
                </span>
              </div>
              <h1 className="font-display text-3xl font-semibold text-[#F2ECE1]">
                Scaled Score: {latestResult.scaledScore} / 1000
              </h1>
              <p className="font-mono text-xs text-[#9A8F7D]">
                {latestResult.correctCount} of {latestResult.totalQuestions} correct · Time {formatClock(latestResult.durationSeconds)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="btn-signal inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Exam Session
            </button>
          </div>

          {/* Domain Breakdown */}
          <div className="hairline-panel rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F2ECE1]">Domain Score Breakdown</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {Object.entries(latestResult.domainBreakdown).map(([domId, stats]) => {
                if (stats.total === 0) return null;
                const pct = Math.round((stats.correct / stats.total) * 100);
                const meta = DOMAIN_WEIGHTS[domId as Exclude<DomainId, 'foundations'>];
                return (
                  <div key={domId} className="p-4 rounded-lg bg-[#111317] border border-[rgba(217,203,179,0.1)] space-y-2">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="text-[#F2ECE1]">{meta.label}</span>
                      <span className="text-[#D9CBB3]">
                        {stats.correct}/{stats.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#1C2028] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: pct >= 75 ? '#38B778' : pct >= 50 ? '#D89B3C' : '#E05A5A',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detailed Question Review */}
          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#F2ECE1]">Answer Explanations</h2>
            {questions.map((q, idx) => {
              const userAns = answers[q.id];
              const isCorrect = userAns === q.correctIndex;
              return (
                <div key={q.id} className="hairline-panel rounded-xl p-5 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-[#38B778] shrink-0 mt-1" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#E05A5A] shrink-0 mt-1" />
                    )}
                    <div className="space-y-1">
                      <div className="font-mono text-[11px] text-[#9A8F7D]">
                        Q{idx + 1} · {q.topic}
                      </div>
                      <div className="text-sm font-medium text-[#F2ECE1]">{q.question}</div>
                    </div>
                  </div>
                  <div className="ml-6 font-mono text-xs space-y-1">
                    <div className="text-[#6FE0A6]">Correct: {q.options[q.correctIndex]}</div>
                    {!isCorrect && (
                      <div className="text-[#F29B9B]">
                        Your answer: {userAns !== undefined ? q.options[userAns] : 'Unanswered'}
                      </div>
                    )}
                    <p className="font-sans text-xs text-[#9A8F7D] pt-1 leading-relaxed">{q.explanation}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
