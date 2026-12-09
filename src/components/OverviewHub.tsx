import type { MouseEvent } from 'react';
import { ArrowRight, CheckCircle2, Cpu, GraduationCap, Network, Sparkles } from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import { MULTI_DEVICE_LABS } from '../data/labs';
import { EXAM_QUESTIONS } from '../data/examQuestions';
import type { DomainId, WorkbenchProgress, WorkspaceView } from '../types';

interface OverviewHubProps {
  progress: WorkbenchProgress;
  onNavigate: (view: WorkspaceView, domainId?: DomainId) => void;
}

export function OverviewHub({ progress, onNavigate }: OverviewHubProps) {
  const totalLessons = CURRICULUM_MODULES.reduce((acc, m) => acc + m.lessons.length, 0);
  const totalLabTasks = MULTI_DEVICE_LABS.reduce((acc, l) => acc + l.tasks.length, 0);
  const latestExam = progress.examHistory[0];

  const handleCardPointer = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div className="hero-shaft">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-20 border-b border-[rgba(217,203,179,0.12)]">
        <div className="grid lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[rgba(217,203,179,0.18)] bg-[#161920] font-mono text-[11px] uppercase tracking-widest text-[#D9CBB3] mb-6">
              <Sparkles className="w-3.5 h-3.5 text-[#2F6BFF]" />
              Cisco CCNA 200-301 v1.1 Blueprint
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-[#F2ECE1] leading-[1.06]">
              Master Cisco networking by{' '}
              <span className="font-serif italic font-medium text-[#D9CBB3]">
                wiring real protocols,
              </span>{' '}
              not reading slides.
            </h1>

            <p className="mt-6 text-base sm:text-lg text-[#9A8F7D] max-w-2xl leading-relaxed">
              One offline-ready workbench combining a multi-device Cisco IOS CLI simulator, live protocol visualizers
              for OSI, DHCP DORA, LPM routing, ACLs, and Rapid PVST+ guards, plus a weighted 200-301 v1.1 mock exam.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('lab')}
                className="btn-signal inline-flex items-center gap-2 px-6 py-3 rounded-lg font-medium text-sm"
              >
                Open Multi-Device CLI Lab
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('exam')}
                className="btn-ghost inline-flex items-center gap-2 px-5 py-3 rounded-lg font-medium text-sm"
              >
                <GraduationCap className="w-4 h-4" />
                Start Timed Mock Exam
              </button>
              <button
                type="button"
                onClick={() => onNavigate('visualizers')}
                className="btn-ghost inline-flex items-center gap-2 px-5 py-3 rounded-lg font-medium text-sm"
              >
                <Network className="w-4 h-4" />
                Protocol Visualizers
              </button>
            </div>
          </div>

          {/* Live Telemetry Panel */}
          <div className="lg:col-span-4 hairline-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[rgba(217,203,179,0.12)] pb-3">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#9A8F7D]">
                Readiness Telemetry
              </span>
              <span className="font-mono text-xs text-[#D9CBB3]">{progress.totalXp} XP</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-[#111317] border border-[rgba(217,203,179,0.09)]">
                <div className="font-mono text-[11px] text-[#9A8F7D]">Lessons</div>
                <div className="font-display text-2xl font-semibold text-[#F2ECE1] mt-1">
                  {progress.completedLessonIds.length}
                  <span className="text-sm text-[#9A8F7D] font-normal">/{totalLessons}</span>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#111317] border border-[rgba(217,203,179,0.09)]">
                <div className="font-mono text-[11px] text-[#9A8F7D]">Lab Tasks</div>
                <div className="font-display text-2xl font-semibold text-[#F2ECE1] mt-1">
                  {progress.completedLabTaskIds.length}
                  <span className="text-sm text-[#9A8F7D] font-normal">/{totalLabTasks}</span>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#111317] border border-[rgba(217,203,179,0.09)]">
                <div className="font-mono text-[11px] text-[#9A8F7D]">Subnet Streak</div>
                <div className="font-display text-2xl font-semibold text-[#F2ECE1] mt-1">
                  {progress.bestSubnetStreak}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#111317] border border-[rgba(217,203,179,0.09)]">
                <div className="font-mono text-[11px] text-[#9A8F7D]">Last Exam</div>
                <div className="font-display text-2xl font-semibold text-[#F2ECE1] mt-1">
                  {latestExam ? `${latestExam.scaledScore}` : '--'}
                </div>
              </div>
            </div>

            <div className="text-xs text-[#9A8F7D] font-mono flex items-center justify-between pt-1">
              <span>Question Bank: {EXAM_QUESTIONS.length} items</span>
              <span>Pass Target: 825/1000</span>
            </div>
          </div>
        </div>
      </section>

      {/* Blueprint Domain Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-[#9A8F7D]">
              Official Exam Blueprint
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2ECE1] mt-1">
              CCNA 200-301 v1.1 Modules
            </h2>
          </div>
          <p className="text-sm text-[#9A8F7D] max-w-md">
            Updated for v1.1: includes Terraform IaC, Predictive & Generative AI in NetOps, Cisco Catalyst Center,
            and STP Root Guard, Loop Guard, and BPDU Guard.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CURRICULUM_MODULES.map((mod) => {
            const doneLessons = mod.lessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
            const allDone = doneLessons === mod.lessons.length;

            return (
              <button
                key={mod.id}
                type="button"
                onMouseMove={handleCardPointer}
                onClick={() => onNavigate('curriculum', mod.id)}
                className="spotlight-card rounded-xl p-5 text-left flex flex-col justify-between gap-4 group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono text-xs px-2 py-0.5 rounded border border-[rgba(217,203,179,0.2)] text-[#D9CBB3]">
                      Domain {mod.code}
                    </span>
                    <span className="font-mono text-xs text-[#9A8F7D]">
                      {mod.examWeight > 0 ? `${mod.examWeight}% Exam Weight` : 'Prerequisite'}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#F2ECE1] group-hover:text-[#D9CBB3] transition-colors">
                    {mod.title}
                  </h3>
                  <p className="text-sm text-[#9A8F7D] mt-2 leading-relaxed">{mod.summary}</p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[rgba(217,203,179,0.09)]">
                  <div className="flex flex-wrap gap-1.5">
                    {mod.v11Highlights.map((tag) => (
                      <span
                        key={tag}
                        className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#111317] border border-[rgba(217,203,179,0.12)] text-[#D9CBB3]/90"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono text-[#9A8F7D]">
                    <span className="inline-flex items-center gap-1.5">
                      {allDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#38B778]" />
                      ) : (
                        <Cpu className="w-3.5 h-3.5 text-[#D9CBB3]/70" />
                      )}
                      {doneLessons}/{mod.lessons.length} lessons
                    </span>
                    <span className="text-[#D9CBB3] group-hover:translate-x-0.5 transition-transform">
                      Open →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
