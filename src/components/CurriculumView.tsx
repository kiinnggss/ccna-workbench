import { useState } from 'react';
import { AlertTriangle, ArrowRight, Check, CheckCircle2, Copy, Cpu, RotateCw, XCircle } from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import type { DomainId, WorkbenchProgress } from '../types';

interface CurriculumViewProps {
  selectedDomain: DomainId;
  onSelectDomain: (id: DomainId) => void;
  progress: WorkbenchProgress;
  onToggleLesson: (lessonId: string) => void;
  onToggleFlashcard: (cardId: string) => void;
  onLaunchPacketTracerLab: (ptLabId: string, returnLabel: string) => void;
}

export function CurriculumView({
  selectedDomain,
  onSelectDomain,
  progress,
  onToggleLesson,
  onToggleFlashcard,
  onLaunchPacketTracerLab,
}: CurriculumViewProps) {
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checkpointAnswers, setCheckpointAnswers] = useState<Record<string, number>>({});

  const activeModule = CURRICULUM_MODULES.find((m) => m.id === selectedDomain) ?? CURRICULUM_MODULES[0];

  const handleCopySnippet = (id: string, lines: string[]) => {
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="grid lg:grid-cols-12 gap-10">
        {/* Clean Borderless Chapter Index */}
        <aside className="lg:col-span-3">
          <div className="lg:sticky lg:top-20 space-y-1">
            <div className="text-xs font-medium text-[#9A9AA2] px-3 pb-2">
              CCNA 200-301 v1.1 Academy
            </div>
            {CURRICULUM_MODULES.map((mod) => {
              const active = mod.id === activeModule.id;
              const doneCount = mod.lessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onSelectDomain(mod.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-r-[8px] border-l-2 transition-colors duration-150 ${
                    active
                      ? 'border-l-[#246BFD] bg-white/[0.04] text-[#F4F4F6]'
                      : 'border-l-transparent text-[#9A9AA2] hover:text-[#F4F4F6] hover:bg-white/[0.025]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] tabular-data">
                    <span className="font-mono">{mod.code}</span>
                    <span>
                      {doneCount}/{mod.lessons.length}
                    </span>
                  </div>
                  <div className={`text-sm mt-0.5 ${active ? 'font-semibold text-[#F4F4F6]' : 'font-medium'}`}>
                    {mod.shortTitle}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Academic Interactive Course Column */}
        <div className="lg:col-span-9 space-y-10">
          {/* Module Header */}
          <div className="pb-6 border-b border-white/[0.09] flex flex-col sm:flex-row sm:items-end justify-between gap-5">
            <div className="space-y-2">
              <div className="text-xs text-[#9A9AA2] tabular-data">
                Domain {activeModule.code} ·{' '}
                {activeModule.examWeight > 0 ? `${activeModule.examWeight}% exam weight` : 'Hands-on prerequisite'}
              </div>
              <h1 className="section-title text-[#F4F4F6]">{activeModule.title}</h1>
              <p className="text-[15px] text-[#B4B4BC] max-w-[64ch] leading-relaxed">{activeModule.summary}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                onLaunchPacketTracerLab(activeModule.lessons[0]?.ptLabId ?? 'sandbox', activeModule.shortTitle)
              }
              className="cta-primary shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] text-xs font-semibold"
            >
              <Cpu className="w-4 h-4" />
              Open in Packet Tracer
            </button>
          </div>

          {/* Interactive Lessons */}
          <div className="divide-y divide-white/[0.08]">
            {activeModule.lessons.map((lesson, idx) => {
              const completed = progress.completedLessonIds.includes(lesson.id);
              const pickedIdx = checkpointAnswers[lesson.id];
              const cp = lesson.checkpoint;

              return (
                <article key={lesson.id} className={`${idx === 0 ? 'pb-10' : 'py-10'} space-y-5`}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-xl font-semibold text-[#F4F4F6]">{lesson.heading}</h2>
                      {lesson.isV11New && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#246BFD]/20 text-[#93C5FD]">
                          v1.1 addition
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleLesson(lesson.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-medium border transition-colors ${
                        completed
                          ? 'bg-[#30D158]/[0.12] border-[#30D158]/40 text-[#86EFAC]'
                          : 'bg-[#1A1A1E] border-white/[0.12] text-[#C8C8D0] hover:border-white/25'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {completed ? 'Completed' : 'Mark complete'}
                    </button>
                  </div>

                  {/* Plain-English mental model */}
                  <p className="text-[15px] font-medium text-[#F4F4F6] max-w-[64ch] leading-[1.65]">
                    {lesson.eli5}
                  </p>

                  <p className="text-sm text-[#B4B4BC] max-w-[64ch] leading-[1.65] narrow-copy">
                    {lesson.summary}
                  </p>

                  <ul className="space-y-2.5 text-sm text-[#E4E4E7] max-w-[64ch]">
                    {lesson.keyPoints.map((pt) => (
                      <li key={pt} className="flex items-start gap-3 leading-relaxed">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#5B9BFF] mt-2 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>

                  {lesson.cliSnippet && (
                    <div className="rounded-[12px] bg-[#0D0D0F] border border-white/[0.09] overflow-hidden max-w-2xl">
                      <div className="flex items-center justify-between px-4 py-2 border-b border-white/[0.07] bg-[#161619]">
                        <span className="text-xs font-medium text-[#D4D4D8]">{lesson.cliSnippet.title}</span>
                        <button
                          type="button"
                          onClick={() => handleCopySnippet(lesson.id, lesson.cliSnippet!.lines)}
                          className="inline-flex items-center gap-1 text-xs text-[#9A9AA2] hover:text-[#F4F4F6]"
                        >
                          {copiedId === lesson.id ? (
                            <Check className="w-3.5 h-3.5 text-[#30D158]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === lesson.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <pre className="p-4 font-mono text-xs text-[#E4E4E7] overflow-x-auto leading-relaxed">
                        {lesson.cliSnippet.lines.join('\n')}
                      </pre>
                    </div>
                  )}

                  {lesson.examTrap && (
                    <div className="rounded-[10px] bg-[#FFB340]/[0.08] border border-[#FFB340]/25 border-l-2 border-l-[#FFB340] p-3.5 flex items-start gap-2.5 text-xs text-[#FEF3C7] max-w-[64ch]">
                      <AlertTriangle className="w-4 h-4 text-[#FFB340] shrink-0 mt-0.5" />
                      <div className="leading-relaxed">
                        <strong className="text-[#FDE68A] mr-1.5">Exam trap:</strong>
                        {lesson.examTrap}
                      </div>
                    </div>
                  )}

                  {/* Inline Academic Mastery Checkpoint (Brilliant / zyBooks style) */}
                  {cp && (
                    <div className="studio-panel rounded-[14px] p-5 max-w-2xl space-y-3.5">
                      <div className="text-xs font-semibold text-[#5B9BFF]">Check your understanding</div>
                      <p className="text-sm font-medium text-[#F4F4F6] leading-snug">{cp.question}</p>
                      <div className="space-y-1.5">
                        {cp.options.map((opt, oIdx) => {
                          const selected = pickedIdx === oIdx;
                          const answered = pickedIdx !== undefined;
                          const isRight = oIdx === cp.correctIndex;
                          let cls = 'bg-[#141417] border-white/[0.08] text-[#D4D4D8] hover:border-white/[0.22]';
                          if (answered && isRight) {
                            cls = 'bg-[#30D158]/[0.12] border-[#30D158]/45 text-[#86EFAC]';
                          } else if (answered && selected && !isRight) {
                            cls = 'bg-[#FF453A]/[0.12] border-[#FF453A]/45 text-[#FCA5A5]';
                          }
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setCheckpointAnswers((prev) => ({ ...prev, [lesson.id]: oIdx }));
                                if (oIdx === cp.correctIndex && !completed) {
                                  onToggleLesson(lesson.id);
                                }
                              }}
                              className={`w-full text-left px-3.5 py-2.5 rounded-[9px] border text-xs transition-colors flex items-center justify-between gap-2 ${cls}`}
                            >
                              <span>{opt}</span>
                              {answered && isRight && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                              {answered && selected && !isRight && <XCircle className="w-3.5 h-3.5 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                      {pickedIdx !== undefined && (
                        <p className="text-xs text-[#C8C8D0] pt-1 leading-relaxed">{cp.explanation}</p>
                      )}
                    </div>
                  )}

                  {/* Seamless Tap-to-Build Packet Tracer Infusion Card */}
                  {lesson.ptLabId && (
                    <div className="max-w-2xl rounded-[14px] bg-[#161619] border border-white/[0.11] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-medium text-[#86EFAC]">Hands-on Packet Tracer Lab</div>
                        <div className="text-sm font-semibold text-[#F4F4F6] mt-0.5">
                          {lesson.ptLabAction ?? 'Build this topology in Cisco Packet Tracer'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onLaunchPacketTracerLab(lesson.ptLabId!, activeModule.shortTitle)}
                        className="cta-primary shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-[9px] text-xs font-semibold"
                      >
                        Build in Packet Tracer
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Key Formulas & Quick Reference */}
          {activeModule.concepts.length > 0 && (
            <section className="space-y-4 pt-4 border-t border-white/[0.09]">
              <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">Quick reference & formulas</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                {activeModule.concepts.map((c) => (
                  <div key={c.id} className="studio-panel rounded-[14px] p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold text-sm text-[#F4F4F6] card-title-clamp">
                        {c.title}
                      </span>
                      {c.isV11New && <span className="text-[11px] font-medium text-[#93C5FD]">v1.1</span>}
                    </div>
                    <div className="text-xs font-medium text-[#5B9BFF]">{c.highlight}</div>
                    <p className="text-xs text-[#B4B4BC] leading-relaxed">{c.summary}</p>
                    {c.formula && (
                      <div className="font-mono text-[11px] bg-[#111113] border border-white/[0.08] rounded-[8px] px-3 py-2 text-[#F4F4F6]">
                        {c.formula}
                      </div>
                    )}
                    <div className="text-xs text-[#FDE68A] pt-1">{c.examTip}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Active Recall Flashcards */}
          {activeModule.flashcards.length > 0 && (
            <section className="space-y-4 pt-4 border-t border-white/[0.09]">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">Active recall flashcards</h2>
                <span className="text-xs text-[#9A9AA2]">Select any card to flip</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                {activeModule.flashcards.map((card) => {
                  const flipped = Boolean(flippedIds[card.id]);
                  const mastered = progress.masteredFlashcardIds.includes(card.id);
                  return (
                    <div key={card.id} className="perspective-1000 min-h-[170px]">
                      <div
                        role="button"
                        tabIndex={0}
                        aria-pressed={flipped}
                        onClick={() => setFlippedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setFlippedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }));
                          }
                        }}
                        className={`relative w-full h-full min-h-[170px] transition-transform duration-300 ease-out preserve-3d cursor-pointer rounded-[14px] ${
                          flipped ? 'rotate-y-180' : ''
                        }`}
                      >
                        <div className="absolute inset-0 backface-hidden studio-panel rounded-[14px] p-5 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-xs text-[#9A9AA2]">
                            <span>{card.tag}</span>
                            <RotateCw className="w-3.5 h-3.5" />
                          </div>
                          <p className="text-sm font-medium text-[#F4F4F6] leading-snug">{card.front}</p>
                          <div className="text-xs text-[#9A9AA2]">
                            {mastered ? 'Mastered' : 'Flip for answer'}
                          </div>
                        </div>

                        <div className="absolute inset-0 backface-hidden rotate-y-180 studio-panel-elevated rounded-[14px] p-5 flex flex-col justify-between">
                          <div className="text-xs font-medium text-[#5B9BFF]">Answer</div>
                          <p className="text-sm text-[#F4F4F6] leading-relaxed">{card.back}</p>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFlashcard(card.id);
                            }}
                            className={`self-start text-xs font-medium px-2.5 py-1 rounded-[7px] border ${
                              mastered
                                ? 'bg-[#30D158]/[0.14] border-[#30D158]/40 text-[#86EFAC]'
                                : 'bg-[#141417] border-white/[0.14] text-[#D4D4D8]'
                            }`}
                          >
                            {mastered ? 'Mastered' : 'Mark mastered'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
