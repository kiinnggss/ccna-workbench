import type { MouseEvent } from 'react';
import { ArrowRight, CheckCircle2, Cpu, GraduationCap, Network, Terminal } from 'lucide-react';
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
      {/* Above-the-fold Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-16 sm:pb-18 border-b border-[rgba(148,163,184,0.16)]">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#38BDF8]/35 bg-[#121821] font-mono text-[11px] uppercase tracking-widest text-[#BAE6FD] mb-5">
              <Terminal className="w-3.5 h-3.5 text-[#38BDF8]" />
              Cisco CCNA 200-301 v1.1 Lab Suite
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#EDF2F7] leading-[1.08]">
              Build Cisco routing and switching fluency in a{' '}
              <span className="text-[#38BDF8]">live CLI rack.</span>
            </h1>

            <p className="mt-5 text-base text-[#CBD5E1] max-w-[64ch] leading-relaxed">
              Practice multi-device Cisco IOS configurations with instant verification, step through OSI, DHCP DORA,
              LPM routing, Extended ACLs, and Rapid PVST+ guards, then test yourself on a weighted 200-301 v1.1 mock exam.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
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
                Timed Mock Exam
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

          {/* Visual Proof: Live Rack Telemetry + Mini Topology */}
          <div className="lg:col-span-5 hairline-panel rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[rgba(148,163,184,0.16)] pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#22C55E]" aria-hidden="true" />
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#CBD5E1]">
                  Rack Telemetry · 6 Topologies Ready
                </span>
              </div>
              <span className="font-mono text-xs text-[#38BDF8]">{progress.totalXp} XP</span>
            </div>

            {/* Compact Live Schematic Proof */}
            <div className="rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.16)] px-4 py-3 font-mono text-[11px]">
              <div className="flex items-center justify-between text-[#9FB0C3] mb-2">
                <span>HQ-R1 (OSPF Area 0)</span>
                <span className="text-[#86EFAC]">Gi0/0/0 UP/UP</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="px-2 py-1 rounded bg-[#121821] border border-[#38BDF8]/40 text-[#EDF2F7]">HQ-R1</span>
                <span className="flex-1 border-t border-dashed border-[#38BDF8]/50 text-center text-[10px] text-[#BAE6FD] -mt-0.5">
                  802.1Q · 10.0.12.0/30
                </span>
                <span className="px-2 py-1 rounded bg-[#121821] border border-[#22C55E]/40 text-[#EDF2F7]">SW1</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-[#0B0F14] border border-[rgba(148,163,184,0.14)]">
                <div className="font-mono text-[11px] text-[#9FB0C3]">Lessons</div>
                <div className="font-display text-2xl font-semibold text-[#EDF2F7] mt-1">
                  {progress.completedLessonIds.length}
                  <span className="text-sm text-[#9FB0C3] font-normal">/{totalLessons}</span>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B0F14] border border-[rgba(148,163,184,0.14)]">
                <div className="font-mono text-[11px] text-[#9FB0C3]">Lab Objectives</div>
                <div className="font-display text-2xl font-semibold text-[#EDF2F7] mt-1">
                  {progress.completedLabTaskIds.length}
                  <span className="text-sm text-[#9FB0C3] font-normal">/{totalLabTasks}</span>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B0F14] border border-[rgba(148,163,184,0.14)]">
                <div className="font-mono text-[11px] text-[#9FB0C3]">Subnet Streak</div>
                <div className="font-display text-2xl font-semibold text-[#EDF2F7] mt-1">
                  {progress.bestSubnetStreak}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#0B0F14] border border-[rgba(148,163,184,0.14)]">
                <div className="font-mono text-[11px] text-[#9FB0C3]">Last Mock</div>
                <div
                  className={`font-display text-2xl font-semibold mt-1 ${
                    latestExam
                      ? latestExam.passed
                        ? 'text-[#86EFAC]'
                        : 'text-[#FDE68A]'
                      : 'text-[#EDF2F7]'
                  }`}
                >
                  {latestExam ? `${latestExam.scaledScore}` : '--'}
                </div>
              </div>
            </div>

            <div className="text-xs text-[#9FB0C3] font-mono flex items-center justify-between pt-1">
              <span>Bank: {EXAM_QUESTIONS.length} weighted items</span>
              <span>Pass Target: 825/1000</span>
            </div>
          </div>
        </div>
      </section>

      {/* Blueprint Domain Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-[#9FB0C3]">
              Official Exam Blueprint
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#EDF2F7] mt-1">
              CCNA 200-301 v1.1 Modules
            </h2>
          </div>
          <p className="text-sm text-[#CBD5E1] max-w-[60ch] leading-relaxed">
            Updated for v1.1: Terraform IaC alongside Ansible, Predictive and Generative AI in NetOps, Cisco Catalyst
            Center, and STP Root Guard, Loop Guard, and BPDU Guard.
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
                    <span className="font-mono text-xs px-2 py-0.5 rounded border border-[rgba(148,163,184,0.28)] bg-[#0B0F14] text-[#BAE6FD]">
                      Domain {mod.code}
                    </span>
                    <span className="font-mono text-xs text-[#9FB0C3]">
                      {mod.examWeight > 0 ? `${mod.examWeight}% Weight` : 'Prerequisite'}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#EDF2F7] group-hover:text-[#38BDF8] transition-colors">
                    {mod.title}
                  </h3>
                  <p className="text-sm text-[#CBD5E1] mt-2 leading-relaxed max-w-[60ch]">{mod.summary}</p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[rgba(148,163,184,0.14)]">
                  <div className="flex flex-wrap gap-1.5">
                    {mod.v11Highlights.map((tag) => (
                      <span
                        key={tag}
                        className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#0B0F14] border border-[rgba(148,163,184,0.18)] text-[#CBD5E1]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono text-[#9FB0C3]">
                    <span className="inline-flex items-center gap-1.5">
                      {allDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />
                      ) : (
                        <Cpu className="w-3.5 h-3.5 text-[#38BDF8]" />
                      )}
                      {doneLessons}/{mod.lessons.length} lessons
                    </span>
                    <span className="text-[#BAE6FD] group-hover:translate-x-0.5 transition-transform">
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
