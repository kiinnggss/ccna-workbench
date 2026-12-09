import { useState } from 'react';
import { AlertTriangle, BookOpen, Check, Copy, Lightbulb, RotateCw, Terminal } from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import type { DomainId, WorkbenchProgress } from '../types';

interface CurriculumViewProps {
  selectedDomain: DomainId;
  onSelectDomain: (id: DomainId) => void;
  progress: WorkbenchProgress;
  onToggleLesson: (lessonId: string) => void;
  onToggleFlashcard: (cardId: string) => void;
  onOpenLabForDomain: (domainId: DomainId) => void;
}

export function CurriculumView({
  selectedDomain,
  onSelectDomain,
  progress,
  onToggleLesson,
  onToggleFlashcard,
  onOpenLabForDomain,
}: CurriculumViewProps) {
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeModule = CURRICULUM_MODULES.find((m) => m.id === selectedDomain) ?? CURRICULUM_MODULES[0];

  const handleCopySnippet = (id: string, lines: string[]) => {
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="grid lg:grid-cols-12 gap-8">
        {/* Module Sidebar */}
        <aside className="lg:col-span-3 space-y-2">
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#9A8F7D] px-2 pb-2">
            200-301 v1.1 Syllabus
          </div>
          {CURRICULUM_MODULES.map((mod) => {
            const active = mod.id === activeModule.id;
            const doneCount = mod.lessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectDomain(mod.id)}
                className={`w-full text-left px-3.5 py-3 rounded-lg border transition-colors ${
                  active
                    ? 'bg-[#1C2028] border-[rgba(217,203,179,0.34)] text-[#F2ECE1]'
                    : 'bg-[#161920]/60 border-[rgba(217,203,179,0.09)] text-[#9A8F7D] hover:text-[#F2ECE1] hover:border-[rgba(217,203,179,0.2)]'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className={active ? 'text-[#D9CBB3]' : 'text-[#9A8F7D]'}>Domain {mod.code}</span>
                  <span>{mod.examWeight > 0 ? `${mod.examWeight}%` : 'Core'}</span>
                </div>
                <div className="font-display font-medium text-sm mt-0.5">{mod.shortTitle}</div>
                <div className="font-mono text-[10px] text-[#9A8F7D] mt-1">
                  {doneCount}/{mod.lessons.length} complete
                </div>
              </button>
            );
          })}
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 space-y-8">
          {/* Module Header */}
          <div className="hairline-panel rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs text-[#D9CBB3]">
                <span>Domain {activeModule.code}</span>
                <span className="text-[#9A8F7D]">·</span>
                <span className="text-[#9A8F7D]">
                  {activeModule.examWeight > 0 ? `${activeModule.examWeight}% of CCNA 200-301 v1.1` : 'CLI Prerequisite'}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2ECE1] mt-1">
                {activeModule.title}
              </h1>
              <p className="text-sm text-[#9A8F7D] mt-2 max-w-2xl">{activeModule.summary}</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenLabForDomain(activeModule.id)}
              className="btn-signal shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium"
            >
              <Terminal className="w-4 h-4" />
              Practice in CLI Lab
            </button>
          </div>

          {/* Lessons */}
          <div className="space-y-5">
            {activeModule.lessons.map((lesson) => {
              const completed = progress.completedLessonIds.includes(lesson.id);
              return (
                <article key={lesson.id} className="hairline-panel rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-[#D9CBB3]" />
                        <h2 className="font-display text-xl font-semibold text-[#F2ECE1]">{lesson.heading}</h2>
                        {lesson.isV11New && (
                          <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-[#2F6BFF]/15 border border-[#2F6BFF]/40 text-[#9BB8FF]">
                            v1.1 New
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleLesson(lesson.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs border transition-colors ${
                        completed
                          ? 'bg-[#38B778]/15 border-[#38B778]/40 text-[#6FE0A6]'
                          : 'bg-[#111317] border-[rgba(217,203,179,0.18)] text-[#D9CBB3] hover:border-[#D9CBB3]/40'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {completed ? 'Completed' : 'Mark Complete'}
                    </button>
                  </div>

                  {/* ELI5 Callout */}
                  <div className="rounded-lg bg-[#111317] border border-[rgba(217,203,179,0.14)] p-4">
                    <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#D9CBB3] mb-1.5">
                      <Lightbulb className="w-3.5 h-3.5" />
                      Plain-English Mental Model
                    </div>
                    <p className="text-sm text-[#EFE9DD]/90 leading-relaxed">{lesson.eli5}</p>
                  </div>

                  <p className="text-sm text-[#D9CBB3]/85 leading-relaxed">{lesson.summary}</p>

                  <ul className="space-y-2 text-sm text-[#F2ECE1]/90">
                    {lesson.keyPoints.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D9CBB3] mt-2 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>

                  {lesson.cliSnippet && (
                    <div className="rounded-lg bg-[#0C0E12] border border-[rgba(217,203,179,0.14)] overflow-hidden">
                      <div className="flex items-center justify-between px-4 py-2 border-b border-[rgba(217,203,179,0.1)] bg-[#161920]/70">
                        <span className="font-mono text-xs text-[#D9CBB3]">{lesson.cliSnippet.title}</span>
                        <button
                          type="button"
                          onClick={() => handleCopySnippet(lesson.id, lesson.cliSnippet!.lines)}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-[#9A8F7D] hover:text-[#F2ECE1]"
                        >
                          {copiedId === lesson.id ? <Check className="w-3.5 h-3.5 text-[#38B778]" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedId === lesson.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <pre className="p-4 font-mono text-xs text-[#D9CBB3] overflow-x-auto leading-relaxed">
                        {lesson.cliSnippet.lines.join('\n')}
                      </pre>
                    </div>
                  )}

                  {lesson.examTrap && (
                    <div className="rounded-lg bg-[#D89B3C]/10 border border-[#D89B3C]/30 p-3.5 flex items-start gap-2.5 text-xs text-[#F2ECE1]">
                      <AlertTriangle className="w-4 h-4 text-[#D89B3C] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-mono uppercase text-[#D89B3C] mr-1.5">Exam Trap:</span>
                        {lesson.examTrap}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Concept Reference Cards */}
          {activeModule.concepts.length > 0 && (
            <section className="space-y-3">
              <h3 className="font-display text-lg font-semibold text-[#F2ECE1]">Key Formulas & Reference</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                {activeModule.concepts.map((c) => (
                  <div key={c.id} className="hairline-panel rounded-xl p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold text-[#F2ECE1]">{c.title}</span>
                      {c.isV11New && (
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#2F6BFF]/15 text-[#9BB8FF]">
                          v1.1
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-xs text-[#D9CBB3]">{c.highlight}</div>
                    <p className="text-xs text-[#9A8F7D] leading-relaxed">{c.summary}</p>
                    {c.formula && (
                      <div className="font-mono text-[11px] bg-[#111317] border border-[rgba(217,203,179,0.1)] rounded px-3 py-2 text-[#EFE9DD]">
                        {c.formula}
                      </div>
                    )}
                    <div className="text-[11px] text-[#D89B3C] pt-1">Tip: {c.examTip}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 3D Flip Flashcards */}
          {activeModule.flashcards.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#F2ECE1]">Active Recall Flashcards</h3>
                <span className="font-mono text-xs text-[#9A8F7D]">Click any card to flip</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                {activeModule.flashcards.map((card) => {
                  const flipped = Boolean(flippedIds[card.id]);
                  const mastered = progress.masteredFlashcardIds.includes(card.id);
                  return (
                    <div key={card.id} className="perspective-1000 min-h-[168px]">
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setFlippedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setFlippedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }));
                          }
                        }}
                        className={`relative w-full h-full min-h-[168px] transition-transform duration-500 preserve-3d cursor-pointer ${
                          flipped ? 'rotate-y-180' : ''
                        }`}
                      >
                        {/* Front */}
                        <div className="absolute inset-0 backface-hidden hairline-panel rounded-xl p-5 flex flex-col justify-between">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#111317] text-[#D9CBB3] border border-[rgba(217,203,179,0.14)]">
                              {card.tag}
                            </span>
                            <RotateCw className="w-3.5 h-3.5 text-[#9A8F7D]" />
                          </div>
                          <p className="text-sm font-medium text-[#F2ECE1] leading-snug">{card.front}</p>
                          <div className="font-mono text-[10px] text-[#9A8F7D]">
                            {mastered ? 'Mastered' : 'Tap to reveal answer'}
                          </div>
                        </div>

                        {/* Back */}
                        <div className="absolute inset-0 backface-hidden rotate-y-180 hairline-panel-elevated rounded-xl p-5 flex flex-col justify-between">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#D9CBB3]">
                            Answer
                          </div>
                          <p className="text-sm text-[#F2ECE1] leading-relaxed">{card.back}</p>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFlashcard(card.id);
                            }}
                            className={`self-start font-mono text-[11px] px-2.5 py-1 rounded border ${
                              mastered
                                ? 'bg-[#38B778]/15 border-[#38B778]/40 text-[#6FE0A6]'
                                : 'bg-[#111317] border-[rgba(217,203,179,0.2)] text-[#D9CBB3]'
                            }`}
                          >
                            {mastered ? '✓ Mastered' : 'Mark Mastered'}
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
