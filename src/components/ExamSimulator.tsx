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
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div className="space-y-2">
          <h1 className="section-title text-[#F4F4F6]">Timed CCNA 200-301 v1.1 mock exam</h1>
          <p className="text-[15px] text-[#B4B4BC] max-w-[64ch] leading-relaxed">
            Mirrors the official 200-301 v1.1 blueprint weights (20% Fundamentals, 20% Access, 25% IP Connectivity,
            10% IP Services, 15% Security, 10% Automation) and grades on Cisco&apos;s 300–1000 scale with an 825 pass mark.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="studio-panel-elevated rounded-[16px] p-6 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#5B9BFF]">Full blueprint · 75 min</div>
              <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">60-question mock exam</h2>
              <p className="text-sm text-[#B4B4BC] leading-relaxed">
                All six exam domains at exact Cisco weighting, including v1.1 Terraform, AI/ML, and STP Guard items.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startExam('full')}
              className="cta-primary w-full py-2.5 rounded-[10px] text-xs font-semibold"
            >
              Start full 60-question exam
            </button>
          </div>

          <div className="studio-panel rounded-[16px] p-6 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#9A9AA2]">Quick check · 18 min</div>
              <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">15-question sprint</h2>
              <p className="text-sm text-[#B4B4BC] leading-relaxed">
                Proportional sample across every domain for a fast pre-study calibration check.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startExam('sprint')}
              className="btn-surface w-full py-2.5 rounded-[10px] text-xs font-medium"
            >
              Start 15-question sprint
            </button>
          </div>

          <div className="studio-panel rounded-[16px] p-6 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#9A9AA2]">Targeted practice</div>
              <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">Single-domain drill</h2>
              <select
                aria-label="Select exam domain"
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value as Exclude<DomainId, 'foundations'>)}
                className="w-full px-3 py-2 rounded-[10px] bg-[#111113] border border-white/[0.14] text-xs text-[#F4F4F6]"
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
              className="btn-surface w-full py-2.5 rounded-[10px] text-xs font-medium"
            >
              Start domain drill
            </button>
          </div>
        </div>

        {history.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-white/[0.08]">
            <h2 className="font-display text-sm font-semibold text-[#D4D4D8]">Recent attempts</h2>
            <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
              {history.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs tabular-data"
                >
                  <span className="capitalize text-[#D4D4D8] font-medium">{item.mode} exam</span>
                  <span className="text-[#F4F4F6]">
                    {item.correctCount}/{item.totalQuestions} correct · {item.scaledScore}/1000
                  </span>
                  <span className={item.passed ? 'text-[#86EFAC] font-medium' : 'text-[#FCA5A5] font-medium'}>
                    {item.passed ? 'Passed' : 'Needs review'}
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
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 studio-panel rounded-[16px] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="flex flex-wrap items-center gap-2 text-xs tabular-data">
              <span className="font-semibold text-[#F4F4F6]">
                Question {currentIdx + 1} of {questions.length}
              </span>
              <span className="text-[#9A9AA2]">·</span>
              <span className="text-[#B4B4BC]">{DOMAIN_WEIGHTS[q.domainId].label}</span>
              {q.isV11New && (
                <span className="px-2 py-0.5 rounded bg-[#246BFD]/20 text-[#93C5FD] text-[11px] font-medium">
                  v1.1
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-[8px] border transition-colors ${
                  flagged[q.id]
                    ? 'bg-[#FFB340]/[0.14] border-[#FFB340]/45 text-[#FDE68A]'
                    : 'border-white/[0.12] text-[#B4B4BC] hover:text-[#F4F4F6]'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                {flagged[q.id] ? 'Flagged' : 'Flag'}
              </button>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs px-3 py-1 rounded-[8px] bg-[#111113] border border-white/[0.12] text-[#F4F4F6] tabular-data">
                <Clock className="w-3.5 h-3.5 text-[#5B9BFF]" />
                {formatClock(secondsLeft)}
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-lg sm:text-xl font-medium text-[#F4F4F6] leading-snug max-w-[64ch]">
              {q.question}
            </h2>
            {q.codeBlock && (
              <pre className="p-4 rounded-[10px] bg-[#0D0D0F] border border-white/[0.09] font-mono text-xs text-[#E4E4E7] overflow-x-auto leading-relaxed">
                {q.codeBlock}
              </pre>
            )}
            <div className="space-y-2">
              {q.options.map((opt, idx) => {
                const selected = answers[q.id] === idx;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                    className={`w-full text-left px-4 py-3.5 rounded-[10px] border text-sm transition-colors flex items-start gap-3 ${
                      selected
                        ? 'bg-[#246BFD]/[0.14] border-[#246BFD] border-l-2 border-l-[#246BFD] text-[#F4F4F6]'
                        : 'bg-[#141417] border-white/[0.08] text-[#D4D4D8] hover:border-white/[0.22]'
                    }`}
                  >
                    <span className="font-mono text-xs text-[#9A9AA2] mt-0.5 shrink-0">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span className="leading-relaxed">{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-white/[0.08]">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="btn-surface px-4 py-2 rounded-[10px] text-xs font-medium disabled:opacity-40"
            >
              Previous
            </button>
            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="cta-primary px-5 py-2 rounded-[10px] text-xs font-semibold"
              >
                Next question
              </button>
            ) : (
              <button
                type="button"
                onClick={finishExam}
                className="cta-primary px-5 py-2 rounded-[10px] text-xs font-semibold tabular-data"
              >
                Submit exam ({answeredCount}/{questions.length})
              </button>
            )}
          </div>
        </div>

        <aside className="lg:col-span-4 studio-panel rounded-[16px] p-5 space-y-5">
          <div className="flex items-center justify-between text-xs tabular-data">
            <span className="font-semibold text-[#F4F4F6]">Question map</span>
            <span className="text-[#9A9AA2]">
              {answeredCount}/{questions.length} answered
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1.5 tabular-data">
            {questions.map((item, idx) => {
              const isCur = idx === currentIdx;
              const isAns = answers[item.id] !== undefined;
              const isFlag = Boolean(flagged[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-8 rounded-[7px] font-mono text-xs border transition-colors ${
                    isCur
                      ? 'bg-[#246BFD] border-[#246BFD] text-white font-semibold'
                      : isFlag
                        ? 'bg-[#FFB340]/[0.16] border-[#FFB340]/50 text-[#FDE68A]'
                        : isAns
                          ? 'bg-white/[0.08] border-white/[0.16] text-[#F4F4F6]'
                          : 'bg-[#121215] border-white/[0.07] text-[#9A9AA2]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={finishExam}
            className="btn-surface w-full py-2.5 rounded-[10px] text-xs font-medium"
          >
            Finish and grade now
          </button>
        </aside>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      {latestResult && (
        <>
          <div className="studio-panel rounded-[16px] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-medium">
                <Trophy className={`w-4 h-4 ${latestResult.passed ? 'text-[#30D158]' : 'text-[#FFB340]'}`} />
                <span className={latestResult.passed ? 'text-[#86EFAC]' : 'text-[#FDE68A]'}>
                  {latestResult.passed ? 'Passing score (825+ threshold met)' : 'Below 825 pass threshold'}
                </span>
              </div>
              <h1 className="font-display text-3xl font-bold text-[#F4F4F6] tabular-data">
                {latestResult.scaledScore} / 1000
              </h1>
              <p className="text-xs text-[#B4B4BC] tabular-data">
                {latestResult.correctCount} of {latestResult.totalQuestions} correct · Elapsed{' '}
                {formatClock(latestResult.durationSeconds)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="cta-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Start another session
            </button>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">Domain breakdown</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {Object.entries(latestResult.domainBreakdown).map(([domId, stats]) => {
                if (stats.total === 0) return null;
                const pct = Math.round((stats.correct / stats.total) * 100);
                const meta = DOMAIN_WEIGHTS[domId as Exclude<DomainId, 'foundations'>];
                return (
                  <div key={domId} className="studio-panel rounded-[12px] p-4 space-y-2.5 tabular-data">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#F4F4F6]">{meta.label}</span>
                      <span className="text-[#C8C8D0]">
                        {stats.correct}/{stats.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: pct >= 75 ? '#30D158' : pct >= 50 ? '#FFB340' : '#FF453A',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">Answer review</h2>
            <div className="divide-y divide-white/[0.08] border-t border-white/[0.08]">
              {questions.map((q, idx) => {
                const userAns = answers[q.id];
                const isCorrect = userAns === q.correctIndex;
                return (
                  <div key={q.id} className="py-5 space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      {isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-[#30D158] shrink-0 mt-1" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#FF453A] shrink-0 mt-1" />
                      )}
                      <div className="space-y-1">
                        <div className="text-xs text-[#9A9AA2] tabular-data">
                          Q{idx + 1} · {q.topic}
                        </div>
                        <div className="text-sm font-medium text-[#F4F4F6] max-w-[64ch]">{q.question}</div>
                      </div>
                    </div>
                    <div className="ml-6 text-xs space-y-1">
                      <div className="text-[#86EFAC]">Correct: {q.options[q.correctIndex]}</div>
                      {!isCorrect && (
                        <div className="text-[#FCA5A5]">
                          Your answer: {userAns !== undefined ? q.options[userAns] : 'Unanswered'}
                        </div>
                      )}
                      <p className="text-[#B4B4BC] pt-1 leading-relaxed max-w-[64ch]">{q.explanation}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
