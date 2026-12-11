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
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#9FB0C3] px-2 pb-2">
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
                    ? 'bg-[#18212E] border-[#38BDF8]/60 text-[#EDF2F7]'
                    : 'bg-[#121821] border-[rgba(148,163,184,0.16)] text-[#CBD5E1] hover:text-[#EDF2F7] hover:border-[rgba(148,163,184,0.34)]'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className={active ? 'text-[#38BDF8]' : 'text-[#9FB0C3]'}>Domain {mod.code}</span>
                  <span className="text-[#9FB0C3]">{mod.examWeight > 0 ? `${mod.examWeight}%` : 'Core'}</span>
                </div>
                <div className="font-display font-medium text-sm mt-0.5">{mod.shortTitle}</div>
                <div className="font-mono text-[11px] text-[#9FB0C3] mt-1">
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
              <div className="flex items-center gap-2 font-mono text-xs text-[#38BDF8]">
                <span>Domain {activeModule.code}</span>
                <span className="text-[#9FB0C3]">·</span>
                <span className="text-[#CBD5E1]">
                  {activeModule.examWeight > 0 ? `${activeModule.examWeight}% of CCNA 200-301 v1.1` : 'CLI Prerequisite'}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#EDF2F7] mt-1">
                {activeModule.title}
              </h1>
              <p className="text-sm text-[#CBD5E1] mt-2 max-w-[64ch] leading-relaxed">{activeModule.summary}</p>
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
                    <div className="flex flex-wrap items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#38BDF8]" />
                      <h2 className="font-display text-xl font-semibold text-[#EDF2F7]">{lesson.heading}</h2>
                      {lesson.isV11New && (
                        <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-[#0C4A6E]/60 border border-[#38BDF8]/40 text-[#BAE6FD]">
                          v1.1 New
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleLesson(lesson.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-xs border transition-colors ${
                        completed
                          ? 'bg-[#052E16]/70 border-[#22C55E]/45 text-[#86EFAC]'
                          : 'bg-[#0B0F14] border-[rgba(148,163,184,0.28)] text-[#CBD5E1] hover:border-[#38BDF8]/60'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      {completed ? 'Completed' : 'Mark Complete'}
                    </button>
                  </div>

                  {/* ELI5 Callout */}
                  <div className="rounded-lg bg-[#0B0F14] border border-[rgba(148,163,184,0.2)] p-4">
                    <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#BAE6FD] mb-1.5">
                      <Lightbulb className="w-3.5 h-3.5 text-[#38BDF8]" />
                      Plain-English Mental Model
                    </div>
                    <p className="text-sm text-[#EDF2F7] max-w-[64ch] leading-relaxed">{lesson.eli5}</p>
                  </div>

                  <p className="text-sm text-[#CBD5E1] max-w-[64ch] leading-relaxed">{lesson.summary}</p>

                  <ul className="space-y-2 text-sm text-[#EDF2F7] max-w-[64ch]">
                    {lesson.keyPoints.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5 leading-relaxed">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] mt-2 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>

                  {lesson.cliSnippet && (
                    <div className="rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.22)] overflow-hidden">
                      <div className="flex items-center justify-between px-4 py-2 border-b border-[rgba(148,163,184,0.16)] bg-[#121821]">
                        <span className="font-mono text-xs text-[#BAE6FD]">{lesson.cliSnippet.title}</span>
                        <button
                          type="button"
                          onClick={() => handleCopySnippet(lesson.id, lesson.cliSnippet!.lines)}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-[#CBD5E1] hover:text-[#EDF2F7]"
                        >
                          {copiedId === lesson.id ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedId === lesson.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <pre className="p-4 font-mono text-xs text-[#EDF2F7] overflow-x-auto leading-relaxed">
                        {lesson.cliSnippet.lines.join('\n')}
                      </pre>
                    </div>
                  )}

                  {lesson.examTrap && (
                    <div className="rounded-lg bg-[#451A03]/55 border border-[#F59E0B]/40 p-3.5 flex items-start gap-2.5 text-xs text-[#FEF3C7] max-w-[64ch]">
                      <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                      <div className="leading-relaxed">
                        <span className="font-mono uppercase text-[#FDE68A] mr-1.5">Exam Trap:</span>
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
              <h3 className="font-display text-lg font-semibold text-[#EDF2F7]">Key Formulas & Reference</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                {activeModule.concepts.map((c) => (
                  <div key={c.id} className="hairline-panel rounded-xl p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold text-[#EDF2F7]">{c.title}</span>
                      {c.isV11New && (
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0C4A6E]/60 text-[#BAE6FD]">
                          v1.1
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-xs text-[#38BDF8]">{c.highlight}</div>
                    <p className="text-xs text-[#CBD5E1] leading-relaxed">{c.summary}</p>
                    {c.formula && (
                      <div className="font-mono text-[11px] bg-[#070A0E] border border-[rgba(148,163,184,0.18)] rounded px-3 py-2 text-[#EDF2F7]">
                        {c.formula}
                      </div>
                    )}
                    <div className="text-xs text-[#FDE68A] pt-1">Tip: {c.examTip}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 3D Flip Flashcards */}
          {activeModule.flashcards.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#EDF2F7]">Active Recall Flashcards</h3>
                <span className="font-mono text-xs text-[#9FB0C3]">Click or press Enter to flip</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                {activeModule.flashcards.map((card) => {
                  const flipped = Boolean(flippedIds[card.id]);
                  const mastered = progress.masteredFlashcardIds.includes(card.id);
                  return (
                    <div key={card.id} className="perspective-1000 min-h-[172px]">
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
                        className={`relative w-full h-full min-h-[172px] transition-transform duration-500 preserve-3d cursor-pointer rounded-xl ${
                          flipped ? 'rotate-y-180' : ''
                        }`}
                      >
                        {/* Front */}
                        <div className="absolute inset-0 backface-hidden hairline-panel rounded-xl p-5 flex flex-col justify-between">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#0B0F14] text-[#BAE6FD] border border-[rgba(148,163,184,0.22)]">
                              {card.tag}
                            </span>
                            <RotateCw className="w-3.5 h-3.5 text-[#9FB0C3]" />
                          </div>
                          <p className="text-sm font-medium text-[#EDF2F7] leading-snug">{card.front}</p>
                          <div className="font-mono text-[11px] text-[#9FB0C3]">
                            {mastered ? 'Mastered' : 'Tap to reveal answer'}
                          </div>
                        </div>

                        {/* Back */}
                        <div className="absolute inset-0 backface-hidden rotate-y-180 hairline-panel-elevated rounded-xl p-5 flex flex-col justify-between">
                          <div className="font-mono text-[11px] uppercase tracking-wider text-[#38BDF8]">
                            Answer
                          </div>
                          <p className="text-sm text-[#EDF2F7] leading-relaxed">{card.back}</p>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFlashcard(card.id);
                            }}
                            className={`self-start font-mono text-[11px] px-2.5 py-1 rounded border ${
                              mastered
                                ? 'bg-[#052E16]/70 border-[#22C55E]/45 text-[#86EFAC]'
                                : 'bg-[#0B0F14] border-[rgba(148,163,184,0.28)] text-[#CBD5E1]'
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
