import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  RotateCw,
  Terminal,
  XCircle,
} from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import type { DomainId, LessonBlock, LessonStoryCard, WorkbenchProgress } from '../types';
import { InlineGlossaryText } from './InlineGlossaryText';
import { VisualSubnetLab } from './VisualSubnetLab';

interface CurriculumViewProps {
  selectedDomain: DomainId;
  onSelectDomain: (id: DomainId) => void;
  progress: WorkbenchProgress;
  onToggleLesson: (lessonId: string) => void;
  onToggleFlashcard: (cardId: string) => void;
  onLaunchPacketTracerLab: (ptLabId: string, returnLabel: string) => void;
}

type StudyMode = 'guided' | 'review';

function buildFallbackStoryCards(lesson: LessonBlock): LessonStoryCard[] {
  return [
    {
      tag: 'The everyday idea',
      title: lesson.heading,
      body: lesson.eli5,
    },
    {
      tag: 'How it works',
      title: 'Breaking down the details',
      body: lesson.summary,
      takeaway: lesson.keyPoints[0],
    },
  ];
}

export function CurriculumView({
  selectedDomain,
  onSelectDomain,
  progress,
  onToggleLesson,
  onToggleFlashcard,
  onLaunchPacketTracerLab,
}: CurriculumViewProps) {
  const [studyMode, setStudyMode] = useState<StudyMode>('guided');
  const [activeLessonIdx, setActiveLessonIdx] = useState<number>(0);
  const [activeCardIdx, setActiveCardIdx] = useState<number>(0);
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [checkpointAnswers, setCheckpointAnswers] = useState<Record<string, number>>({});

  const activeModule = CURRICULUM_MODULES.find((m) => m.id === selectedDomain) ?? CURRICULUM_MODULES[0];
  const activeLesson = activeModule.lessons[activeLessonIdx] ?? activeModule.lessons[0];

  useEffect(() => {
    setActiveLessonIdx(0);
    setActiveCardIdx(0);
  }, [selectedDomain]);

  useEffect(() => {
    setActiveCardIdx(0);
  }, [activeLesson?.id]);

  const handleCopySnippet = (id: string, lines: string[]) => {
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const storyCards = activeLesson?.storyCards?.length
    ? activeLesson.storyCards
    : activeLesson
      ? buildFallbackStoryCards(activeLesson)
      : [];

  const totalLessonStages =
    storyCards.length +
    (activeLesson?.showVisualSubnetLab ? 1 : 0) +
    (activeLesson?.decodedCli?.length || activeLesson?.cliSnippet ? 1 : 0) +
    (activeLesson?.checkpoint ? 1 : 0);

  // Build ordered stage list for the active lesson in Guided Cards mode
  type StageItem =
    | { kind: 'story'; card: (typeof storyCards)[number] }
    | { kind: 'subnet-lab' }
    | { kind: 'cli-decoder' }
    | { kind: 'checkpoint' };

  const stages: StageItem[] = [
    ...storyCards.map((card) => ({ kind: 'story' as const, card })),
    ...(activeLesson?.showVisualSubnetLab ? [{ kind: 'subnet-lab' as const }] : []),
    ...(activeLesson?.decodedCli?.length || activeLesson?.cliSnippet ? [{ kind: 'cli-decoder' as const }] : []),
    ...(activeLesson?.checkpoint ? [{ kind: 'checkpoint' as const }] : []),
  ];

  const clampedCardIdx = Math.min(activeCardIdx, Math.max(0, stages.length - 1));
  const currentStage = stages[clampedCardIdx];
  const isLastStage = clampedCardIdx >= stages.length - 1;

  const lessonCompleted = activeLesson ? progress.completedLessonIds.includes(activeLesson.id) : false;
  const pickedIdx = activeLesson ? checkpointAnswers[activeLesson.id] : undefined;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="grid lg:grid-cols-12 gap-8 lg:gap-10">
        {/* Clean Left Chapter Index */}
        <aside className="lg:col-span-3">
          <div className="lg:sticky lg:top-20 space-y-1">
            <div className="text-xs font-semibold text-[#5F6862] px-3 pb-2">
              CCNA Study Path
            </div>
            {CURRICULUM_MODULES.map((mod) => {
              const active = mod.id === activeModule.id;
              const doneCount = mod.lessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onSelectDomain(mod.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-r-[9px] border-l-2 transition-colors duration-150 ${
                    active
                      ? 'border-l-[#0C6E52] bg-white text-[#161A17] shadow-sm'
                      : 'border-l-transparent text-[#5F6862] hover:text-[#161A17] hover:bg-white/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] tabular-data">
                    <span className="font-mono">{mod.code}</span>
                    <span>
                      {doneCount}/{mod.lessons.length}
                    </span>
                  </div>
                  <div className={`text-sm mt-0.5 ${active ? 'font-semibold text-[#161A17]' : 'font-medium'}`}>
                    {mod.shortTitle}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Calm Learning Area */}
        <div className="lg:col-span-9 space-y-7">
          {/* Chapter Header + Mode Switcher */}
          <div className="pb-5 border-b border-[#161A17]/[0.1] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs text-[#5F6862] tabular-data">
                Chapter {activeModule.code} ·{' '}
                {activeModule.examWeight > 0 ? `${activeModule.examWeight}% of CCNA exam` : 'Hands-on foundation'}
              </div>
              <h1 className="section-title text-[#161A17]">{activeModule.title}</h1>
              <p className="text-sm text-[#434B46] max-w-[62ch] leading-relaxed">
                <InlineGlossaryText text={activeModule.summary} />
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center rounded-[10px] bg-[#EFEFEA] border border-[#161A17]/[0.1] p-1 text-xs">
                {(
                  [
                    ['guided', 'Guided Cards'],
                    ['review', 'Quick Review'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setStudyMode(m)}
                    className={`px-3 py-1.5 rounded-[7px] font-medium transition-colors ${
                      studyMode === m
                        ? 'bg-white text-[#161A17] font-semibold shadow-sm'
                        : 'text-[#5F6862] hover:text-[#161A17]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* MODE 1: Calm Guided Step-by-Step Story Cards (Default) */}
          {studyMode === 'guided' && activeLesson && (
            <div className="space-y-6">
              {/* Lesson Selector Strip inside Chapter */}
              <div className="flex flex-wrap items-center gap-2">
                {activeModule.lessons.map((lesson, idx) => {
                  const active = idx === activeLessonIdx;
                  const done = progress.completedLessonIds.includes(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => setActiveLessonIdx(idx)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-[#161A17] border-[#161A17] text-white font-semibold'
                          : done
                            ? 'bg-[#ECFDF3] border-[#86EFAC] text-[#166534]'
                            : 'bg-white border-[#161A17]/[0.12] text-[#434B46] hover:border-[#0C6E52]'
                      }`}
                    >
                      {done && <Check className="w-3.5 h-3.5 shrink-0" />}
                      <span className="truncate max-w-[230px]">
                        {idx + 1}. {lesson.heading}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Single Focused Card Container */}
              <div className="studio-panel rounded-[20px] p-6 sm:p-8 space-y-6 bg-white">
                {/* Top Card Stepper Progress */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-[#5F6862]">
                      <BookOpen className="w-3.5 h-3.5 text-[#0C6E52]" />
                      <span className="font-medium text-[#161A17]">{activeLesson.heading}</span>
                      {activeLesson.isV11New && (
                        <span className="px-2 py-0.5 rounded bg-[#E7F5EF] text-[#084D38] text-[10px] font-semibold">
                          v1.1
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-mono text-[#5F6862] tabular-data">
                      Card {clampedCardIdx + 1} of {Math.max(1, totalLessonStages)}
                    </div>
                  </div>

                  {/* Clickable Progress Segments */}
                  <div className="flex gap-1.5" role="tablist" aria-label="Lesson cards">
                    {stages.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={`Go to card ${i + 1}`}
                        onClick={() => setActiveCardIdx(i)}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                          i < clampedCardIdx
                            ? 'bg-[#0C6E52]/55'
                            : i === clampedCardIdx
                              ? 'bg-[#0C6E52]'
                              : 'bg-[#E4E5DD] hover:bg-[#CFD3C7]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Tip about tap-to-explain glossary */}
                <div className="text-[11px] text-[#5F6862]">
                  Tip: Tap any word with a <span className="border-b border-dotted border-[#0C6E52]">dotted underline</span> for a plain-English breakdown.
                </div>

                {/* Stage Content: Story Card */}
                {currentStage?.kind === 'story' && (
                  <div className="space-y-5 py-2">
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#0C6E52]">{currentStage.card.tag}</div>
                      <h2 className="font-display text-2xl font-semibold text-[#161A17] leading-tight max-w-[34ch]">
                        {currentStage.card.title}
                      </h2>
                    </div>

                    <p className="text-[16px] text-[#161A17] leading-[1.75] max-w-[64ch]">
                      <InlineGlossaryText text={currentStage.card.body} />
                    </p>

                    {currentStage.card.analogy && (
                      <div className="rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] p-4 max-w-[64ch] space-y-1">
                        <div className="text-[11px] font-semibold text-[#5F6862]">Everyday picture</div>
                        <p className="text-sm text-[#161A17] leading-relaxed">
                          <InlineGlossaryText text={currentStage.card.analogy} />
                        </p>
                      </div>
                    )}

                    {currentStage.card.takeaway && (
                      <div className="rounded-[12px] bg-[#E7F5EF]/60 border border-[#A7DFCA] p-4 max-w-[64ch] text-sm text-[#084D38] leading-relaxed">
                        <strong className="font-semibold">Remember this: </strong>
                        <InlineGlossaryText text={currentStage.card.takeaway} />
                      </div>
                    )}
                  </div>
                )}

                {/* Stage Content: Interactive Visual Binary & Subnet Lab */}
                {currentStage?.kind === 'subnet-lab' && (
                  <div className="space-y-4">
                    <div>
                      <div className="text-xs font-semibold text-[#0C6E52]">Hands-on visual math</div>
                      <h2 className="font-display text-xl font-semibold text-[#161A17] mt-0.5">
                        Flip bits and slice subnets visually
                      </h2>
                    </div>
                    <VisualSubnetLab />
                  </div>
                )}

                {/* Stage Content: Line-by-Line Cisco CLI Decoder */}
                {currentStage?.kind === 'cli-decoder' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#0C6E52] inline-flex items-center gap-1.5">
                          <Terminal className="w-3.5 h-3.5" />
                          Cisco IOS commands, translated word by word
                        </div>
                        <h2 className="font-display text-xl font-semibold text-[#161A17] mt-0.5">
                          {activeLesson.cliSnippet?.title ?? 'How engineers type this on real hardware'}
                        </h2>
                      </div>
                      {(activeLesson.decodedCli || activeLesson.cliSnippet) && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopySnippet(
                              activeLesson.id,
                              activeLesson.decodedCli
                                ? activeLesson.decodedCli.map((d) => d.command)
                                : activeLesson.cliSnippet!.lines,
                            )
                          }
                          className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-medium"
                        >
                          {copiedId === activeLesson.id ? (
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === activeLesson.id ? 'Copied' : 'Copy commands'}
                        </button>
                      )}
                    </div>

                    {activeLesson.decodedCli && activeLesson.decodedCli.length > 0 ? (
                      <div className="rounded-[14px] border border-[#161A17]/[0.11] overflow-hidden divide-y divide-[#161A17]/[0.08]">
                        {activeLesson.decodedCli.map((row, idx) => (
                          <div
                            key={`${row.command}-${idx}`}
                            className="grid sm:grid-cols-12 gap-3 p-3.5 bg-white items-start"
                          >
                            <div className="sm:col-span-5">
                              <code className="inline-block px-2.5 py-1 rounded-[7px] bg-[#161A17] text-[#6EE7B7] font-mono text-xs break-all">
                                {row.command}
                              </code>
                            </div>
                            <div className="sm:col-span-7 text-xs sm:text-[13px] text-[#161A17] leading-relaxed">
                              <InlineGlossaryText text={row.plain} />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      activeLesson.cliSnippet && (
                        <pre className="p-4 rounded-[12px] bg-[#161A17] font-mono text-xs text-[#F3F5F3] overflow-x-auto leading-relaxed">
                          {activeLesson.cliSnippet.lines.join('\n')}
                        </pre>
                      )
                    )}

                    {activeLesson.examTrap && (
                      <div className="rounded-[10px] bg-[#FFFBEB] border border-[#FCD34D] border-l-2 border-l-[#D97706] p-3.5 flex items-start gap-2.5 text-xs text-[#92400E] max-w-[64ch]">
                        <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                        <div className="leading-relaxed">
                          <strong className="text-[#78350F] mr-1">Common mistake:</strong>
                          <InlineGlossaryText text={activeLesson.examTrap} />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Stage Content: Interactive Mastery Checkpoint */}
                {currentStage?.kind === 'checkpoint' && activeLesson.checkpoint && (
                  <div className="space-y-4 max-w-2xl">
                    <div className="text-xs font-semibold text-[#0C6E52]">Quick check before you practice</div>
                    <h2 className="font-display text-lg font-semibold text-[#161A17] leading-snug">
                      <InlineGlossaryText text={activeLesson.checkpoint.question} />
                    </h2>
                    <div className="space-y-2">
                      {activeLesson.checkpoint.options.map((opt, oIdx) => {
                        const selected = pickedIdx === oIdx;
                        const answered = pickedIdx !== undefined;
                        const isRight = oIdx === activeLesson.checkpoint!.correctIndex;
                        let cls = 'bg-[#F7F7F3] border-[#161A17]/[0.1] text-[#161A17] hover:border-[#0C6E52]';
                        if (answered && isRight) {
                          cls = 'bg-[#ECFDF3] border-[#86EFAC] text-[#166534] font-medium';
                        } else if (answered && selected && !isRight) {
                          cls = 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B] font-medium';
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => {
                              setCheckpointAnswers((prev) => ({ ...prev, [activeLesson.id]: oIdx }));
                              if (oIdx === activeLesson.checkpoint!.correctIndex && !lessonCompleted) {
                                onToggleLesson(activeLesson.id);
                              }
                            }}
                            className={`w-full text-left px-4 py-3 rounded-[10px] border text-sm transition-colors flex items-center justify-between gap-2 ${cls}`}
                          >
                            <span>{opt}</span>
                            {answered && isRight && <CheckCircle2 className="w-4 h-4 shrink-0 text-[#16A34A]" />}
                            {answered && selected && !isRight && <XCircle className="w-4 h-4 shrink-0 text-[#DC2626]" />}
                          </button>
                        );
                      })}
                    </div>
                    {pickedIdx !== undefined && (
                      <div className="p-4 rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] text-sm text-[#161A17] leading-relaxed">
                        <InlineGlossaryText text={activeLesson.checkpoint.explanation} />
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Card Navigation Controls */}
                <div className="pt-5 border-t border-[#161A17]/[0.09] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={clampedCardIdx === 0}
                    onClick={() => setActiveCardIdx((i) => Math.max(0, i - 1))}
                    className="btn-surface inline-flex items-center gap-1.5 px-4 py-2 rounded-[9px] text-xs font-semibold disabled:opacity-35"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </button>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {!isLastStage ? (
                      <button
                        type="button"
                        onClick={() => setActiveCardIdx((i) => Math.min(stages.length - 1, i + 1))}
                        className="cta-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[9px] text-xs font-semibold"
                      >
                        Continue
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <>
                        {!lessonCompleted && (
                          <button
                            type="button"
                            onClick={() => onToggleLesson(activeLesson.id)}
                            className="btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] text-xs font-semibold"
                          >
                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                            Mark lesson done
                          </button>
                        )}
                        {activeLesson.ptLabId && (
                          <button
                            type="button"
                            onClick={() => onLaunchPacketTracerLab(activeLesson.ptLabId!, activeModule.shortTitle)}
                            className="cta-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[9px] text-xs font-semibold"
                          >
                            <Cpu className="w-4 h-4" />
                            Try this in Packet Tracer
                          </button>
                        )}
                        {activeLessonIdx < activeModule.lessons.length - 1 && (
                          <button
                            type="button"
                            onClick={() => setActiveLessonIdx((i) => i + 1)}
                            className="btn-surface inline-flex items-center gap-1.5 px-4 py-2 rounded-[9px] text-xs font-semibold"
                          >
                            Next lesson
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Compact Always-Available Packet Tracer Launch Bar */}
              {activeLesson.ptLabId && !isLastStage && (
                <div className="rounded-[14px] bg-[#E7F5EF]/60 border border-[#A7DFCA] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-semibold text-[#084D38]">Hands-on lab paired with this lesson</div>
                    <div className="text-sm font-semibold text-[#161A17]">
                      {activeLesson.ptLabAction ?? 'Practice this network live in Packet Tracer'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLaunchPacketTracerLab(activeLesson.ptLabId!, activeModule.shortTitle)}
                    className="btn-surface shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] text-xs font-semibold text-[#0C6E52]"
                  >
                    Open Packet Tracer lab
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MODE 2: Quick Review Sheet + Formulas + Flashcards */}
          {studyMode === 'review' && (
            <div className="space-y-10">
              <div className="divide-y divide-[#161A17]/[0.09]">
                {activeModule.lessons.map((lesson, idx) => {
                  const completed = progress.completedLessonIds.includes(lesson.id);
                  return (
                    <article key={lesson.id} className={`${idx === 0 ? 'pb-8' : 'py-8'} space-y-4`}>
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <h2 className="font-display text-lg font-semibold text-[#161A17]">{lesson.heading}</h2>
                        <button
                          type="button"
                          onClick={() => onToggleLesson(lesson.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] text-xs font-semibold border ${
                            completed
                              ? 'bg-[#ECFDF3] border-[#86EFAC] text-[#166534]'
                              : 'bg-white border-[#161A17]/[0.14] text-[#434B46]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {completed ? 'Done' : 'Mark done'}
                        </button>
                      </div>
                      <p className="text-sm text-[#161A17] max-w-[64ch] leading-relaxed">
                        <InlineGlossaryText text={lesson.eli5} />
                      </p>
                      <ul className="space-y-2 text-sm text-[#434B46] max-w-[64ch]">
                        {lesson.keyPoints.map((pt) => (
                          <li key={pt} className="flex items-start gap-2.5 leading-relaxed">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#0C6E52] mt-2 shrink-0" />
                            <span>
                              <InlineGlossaryText text={pt} />
                            </span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>

              {activeModule.concepts.length > 0 && (
                <section className="space-y-4 pt-4 border-t border-[#161A17]/[0.1]">
                  <h2 className="font-display text-lg font-semibold text-[#161A17]">Key formulas &amp; cheat cards</h2>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {activeModule.concepts.map((c) => (
                      <div key={c.id} className="studio-panel rounded-[14px] p-5 space-y-2.5">
                        <div className="font-display font-semibold text-sm text-[#161A17]">{c.title}</div>
                        <div className="text-xs font-semibold text-[#0C6E52]">{c.highlight}</div>
                        <p className="text-xs text-[#434B46] leading-relaxed">
                          <InlineGlossaryText text={c.summary} />
                        </p>
                        {c.formula && (
                          <div className="font-mono text-[11px] bg-[#F7F7F3] border border-[#161A17]/[0.1] rounded-[8px] px-3 py-2 text-[#161A17]">
                            {c.formula}
                          </div>
                        )}
                        <div className="text-xs text-[#92400E] pt-1">{c.examTip}</div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {activeModule.flashcards.length > 0 && (
                <section className="space-y-4 pt-4 border-t border-[#161A17]/[0.1]">
                  <div className="flex items-baseline justify-between">
                    <h2 className="font-display text-lg font-semibold text-[#161A17]">Active recall flashcards</h2>
                    <span className="text-xs text-[#5F6862]">Click any card to flip</span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {activeModule.flashcards.map((card) => {
                      const flipped = Boolean(flippedIds[card.id]);
                      const mastered = progress.masteredFlashcardIds.includes(card.id);
                      return (
                        <div key={card.id} className="perspective-1000 min-h-[175px]">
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
                            className={`relative w-full h-full min-h-[175px] transition-transform duration-300 ease-out preserve-3d cursor-pointer rounded-[14px] ${
                              flipped ? 'rotate-y-180' : ''
                            }`}
                          >
                            <div className="absolute inset-0 backface-hidden studio-panel rounded-[14px] p-5 flex flex-col justify-between">
                              <div className="flex items-center justify-between text-xs text-[#5F6862]">
                                <span>{card.tag}</span>
                                <RotateCw className="w-3.5 h-3.5" />
                              </div>
                              <p className="text-sm font-medium text-[#161A17] leading-snug">{card.front}</p>
                              <div className="text-xs text-[#5F6862]">
                                {mastered ? 'Mastered' : 'Flip for answer'}
                              </div>
                            </div>

                            <div className="absolute inset-0 backface-hidden rotate-y-180 studio-panel-elevated rounded-[14px] p-5 flex flex-col justify-between bg-[#F7F7F3]">
                              <div className="text-xs font-semibold text-[#0C6E52]">Answer</div>
                              <p className="text-sm text-[#161A17] leading-relaxed">{card.back}</p>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleFlashcard(card.id);
                                }}
                                className={`self-start text-xs font-semibold px-2.5 py-1 rounded-[7px] border ${
                                  mastered
                                    ? 'bg-[#ECFDF3] border-[#86EFAC] text-[#166534]'
                                    : 'bg-white border-[#161A17]/[0.15] text-[#161A17]'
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
          )}
        </div>
      </div>
    </div>
  );
}
