import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Monitor, Router, Server } from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import { MULTI_DEVICE_LABS } from '../data/labs';
import { EXAM_QUESTIONS } from '../data/examQuestions';
import type { DomainId, VisualizerTab, WorkbenchProgress, WorkspaceView } from '../types';

interface OverviewHubProps {
  progress: WorkbenchProgress;
  onNavigate: (view: WorkspaceView, domainId?: DomainId, visualizerTab?: VisualizerTab) => void;
}

type HeroNodeId = 'r1' | 'sw1' | 'r2' | 'pc1';

const HERO_NODES: Record<
  HeroNodeId,
  {
    name: string;
    role: string;
    ip: string;
    x: number;
    y: number;
    status: 'up' | 'trunk';
    cliPrompt: string;
    cliCmd: string;
    cliOut: string;
    targetDomain: DomainId;
  }
> = {
  r1: {
    name: 'HQ-R1',
    role: 'ISR 4321 Router',
    ip: '10.0.12.1/30',
    x: 42,
    y: 44,
    status: 'up',
    cliPrompt: 'HQ-R1#',
    cliCmd: 'show ip ospf neighbor',
    cliOut: '2.2.2.2   Pri 1   FULL/DR   10.0.12.2   Gig0/0/0',
    targetDomain: 'connectivity',
  },
  r2: {
    name: 'BRANCH-R2',
    role: 'Edge Router',
    ip: '10.0.12.2/30',
    x: 78,
    y: 26,
    status: 'up',
    cliPrompt: 'BRANCH-R2#',
    cliCmd: 'show ip route ospf',
    cliOut: 'O  192.168.10.0/24 [110/2] via 10.0.12.1, Gig0/0/0',
    targetDomain: 'services',
  },
  sw1: {
    name: 'CORE-SW1',
    role: 'Catalyst 2960',
    ip: 'VLAN 10, 20 · Root',
    x: 74,
    y: 68,
    status: 'trunk',
    cliPrompt: 'CORE-SW1#',
    cliCmd: 'show spanning-tree summary',
    cliOut: 'Mode: rapid-pvst  Root Bridge: Priority 4096  RootGuard: Gi0/1',
    targetDomain: 'access',
  },
  pc1: {
    name: 'Admin-PC',
    role: 'Management Host',
    ip: '192.168.10.10/24',
    x: 16,
    y: 26,
    status: 'up',
    cliPrompt: 'Admin-PC>',
    cliCmd: 'ping 10.0.12.2',
    cliOut: '5/5 ICMP replies from 10.0.12.2 — avg RTT 2 ms',
    targetDomain: 'foundations',
  },
};

const QUICK_VISUALIZERS: { id: VisualizerTab; title: string; detail: string }[] = [
  { id: 'osi', title: 'OSI Stack', detail: 'L7 to L1 encapsulation' },
  { id: 'dora', title: 'DHCP DORA', detail: '4-step IPv4 lease flow' },
  { id: 'lpm', title: 'LPM Routing', detail: 'Prefix length vs AD' },
  { id: 'acl', title: 'Extended ACL', detail: 'Top-down packet filter' },
  { id: 'stp', title: 'STP Guards', detail: 'Root, Loop & BPDU Guard' },
  { id: 'subnet', title: 'Subnet Drill', detail: 'CIDR & wildcard speed math' },
];

export function OverviewHub({ progress, onNavigate }: OverviewHubProps) {
  const [selectedNode, setSelectedNode] = useState<HeroNodeId>('r1');

  const totalLessons = CURRICULUM_MODULES.reduce((acc, m) => acc + m.lessons.length, 0);
  const totalLabTasks = MULTI_DEVICE_LABS.reduce((acc, l) => acc + l.tasks.length, 0);
  const latestExam = progress.examHistory[0];
  const activeHero = HERO_NODES[selectedNode];

  return (
    <div className="studio-ambient">
      {/* Above-the-fold Hero: 1-2-rest + Live Interactive Packet-Tracer Stage */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-14 sm:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Dominant headline + concise promise + primary CTA */}
          <div className="lg:col-span-5 space-y-6">
            <h1 className="hero-title text-[#F4F4F6]">
              Configure real Cisco networks in your browser
            </h1>

            <p className="text-[16px] leading-[1.6] text-[#C8C8D0] max-w-[60ch]">
              Practice multi-device Cisco IOS routing and switching on an interactive topology canvas, inspect live
              protocols, and benchmark your readiness on the 200-301 v1.1 blueprint.
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('lab')}
                className="cta-primary inline-flex items-center gap-2 px-5 py-3 rounded-[10px] text-sm font-semibold"
              >
                Launch the CLI rack
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('exam')}
                className="link-quiet text-sm font-medium py-2"
              >
                Take the 200-301 mock exam
              </button>
            </div>

            {/* Quiet inline progress summary — zero boxed stat widgets */}
            <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#9A9AA2] tabular-data">
              <span>
                <strong className="font-semibold text-[#F4F4F6]">{progress.completedLabTaskIds.length}</strong>/{totalLabTasks} lab tasks
              </span>
              <span>
                <strong className="font-semibold text-[#F4F4F6]">{progress.completedLessonIds.length}</strong>/{totalLessons} lessons
              </span>
              <span>
                {latestExam ? (
                  <>
                    Last exam{' '}
                    <strong className={latestExam.passed ? 'text-[#86EFAC]' : 'text-[#FDE68A]'}>
                      {latestExam.scaledScore}/1000
                    </strong>
                  </>
                ) : (
                  <>
                    <strong className="font-semibold text-[#F4F4F6]">{EXAM_QUESTIONS.length}</strong> exam questions
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Right: Interactive Packet-Tracer Dot-Grid Stage (concentric radii: outer 20px, pad 8px, inner 12px) */}
          <div className="lg:col-span-7">
            <div className="studio-panel rounded-[20px] p-2">
              <div className="dot-canvas rounded-[12px] border border-white/[0.06] overflow-hidden">
                {/* Studio Stage Top Bar */}
                <div className="px-4 py-2.5 bg-[#161619]/90 border-b border-white/[0.07] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#D4D4D8]">
                    <span className="w-2 h-2 rounded-full bg-[#30D158]" aria-hidden="true" />
                    <span className="font-medium">HQ Campus · OSPF Area 0</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('lab', activeHero.targetDomain)}
                    className="link-quiet inline-flex items-center gap-1 text-xs font-medium"
                  >
                    Open {activeHero.name} in lab
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Spatial Dot-Grid Canvas */}
                <div className="relative h-[270px] sm:h-[310px] w-full select-none">
                  {/* Smooth Curved Orthogonal Signal Wires */}
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    {/* PC1 -> R1 */}
                    <path
                      d="M 16 26 L 16 44 L 42 44"
                      fill="none"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="0.55"
                    />
                    <path
                      d="M 16 26 L 16 44 L 42 44"
                      fill="none"
                      stroke="#246BFD"
                      strokeWidth="0.85"
                      className="packet-wire"
                    />

                    {/* R1 -> R2 */}
                    <path
                      d="M 42 44 L 58 44 L 58 26 L 78 26"
                      fill="none"
                      stroke="rgba(255,255,255,0.24)"
                      strokeWidth="0.55"
                    />
                    <path
                      d="M 42 44 L 58 44 L 58 26 L 78 26"
                      fill="none"
                      stroke="#5B9BFF"
                      strokeWidth="0.9"
                      className="packet-wire"
                    />

                    {/* R1 -> SW1 */}
                    <path
                      d="M 42 44 L 42 68 L 74 68"
                      fill="none"
                      stroke="rgba(255,255,255,0.2)"
                      strokeWidth="0.55"
                      strokeDasharray="1.8 1.4"
                    />

                    {/* Glowing Emerald Port Link LEDs */}
                    <circle cx="29" cy="44" r="1.2" fill="#30D158" />
                    <circle cx="58" cy="35" r="1.2" fill="#30D158" />
                    <circle cx="58" cy="68" r="1.2" fill="#30D158" />
                  </svg>

                  {/* Interactive Hardware Tiles */}
                  {(Object.keys(HERO_NODES) as HeroNodeId[]).map((id) => {
                    const node = HERO_NODES[id];
                    const active = id === selectedNode;
                    const Icon = id === 'pc1' ? Monitor : id === 'sw1' ? Server : Router;

                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedNode(id)}
                        style={{ left: `${node.x}%`, top: `${node.y}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2.5 text-left group rounded-xl p-1"
                      >
                        <span
                          className={`w-11 h-11 rounded-[12px] flex items-center justify-center border transition-all duration-150 ease-out ${
                            active
                              ? 'bg-[#246BFD] border-white/25 text-white shadow-[0_0_24px_-4px_rgba(36,107,253,0.75)]'
                              : 'bg-[#1D1D22] border-white/[0.1] text-[#D4D4D8] group-hover:border-white/25 group-hover:text-white'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <span className="hidden sm:block bg-[#111113]/85 backdrop-blur-sm px-2 py-0.5 rounded-md">
                          <span className="block text-xs font-semibold text-[#F4F4F6] leading-tight">
                            {node.name}
                          </span>
                          <span className="block font-mono text-[10px] text-[#9A9AA2] tabular-data mt-0.5">
                            {node.ip}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Docked IOS Readout for the Selected Hero Device */}
                <div className="px-4 py-3 bg-[#151518] border-t border-white/[0.07] font-mono text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="truncate">
                    <span className="text-[#5B9BFF]">{activeHero.cliPrompt}</span>{' '}
                    <span className="text-[#F4F4F6]">{activeHero.cliCmd}</span>
                  </div>
                  <div className="text-[#86EFAC] tabular-data text-[11px] truncate">
                    {activeHero.cliOut}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Protocol Instruments Strip — Single unified hairline bar, zero stacked boxes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <h2 className="font-display text-lg font-semibold text-[#F4F4F6]">
            Interactive protocol instruments
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('visualizers')}
            className="link-quiet text-xs font-medium"
          >
            Open all visualizers
          </button>
        </div>

        <div className="studio-panel rounded-[14px] overflow-hidden grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.07]">
          {QUICK_VISUALIZERS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onNavigate('visualizers', undefined, v.id)}
              className="px-4 py-3.5 text-left hover:bg-white/[0.035] transition-colors duration-150 group"
            >
              <div className="text-[13px] font-semibold text-[#F4F4F6] group-hover:text-[#5B9BFF] transition-colors">
                {v.title}
              </div>
              <div className="text-xs text-[#9A9AA2] mt-0.5 truncate">{v.detail}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Architectural Hairline Syllabus Ledger — 3 clean vertical alignment lines */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <h2 className="section-title text-[#F4F4F6]">CCNA 200-301 v1.1 blueprint</h2>
          <p className="text-sm text-[#9A9AA2] max-w-[54ch]">
            Includes v1.1 exam additions: Terraform alongside Ansible, Predictive and Generative AI in NetOps, Cisco
            Catalyst Center, and STP Root, Loop, and BPDU Guard.
          </p>
        </div>

        <div className="border-t border-white/[0.09] divide-y divide-white/[0.08]">
          {CURRICULUM_MODULES.map((mod) => {
            const doneLessons = mod.lessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
            const complete = doneLessons === mod.lessons.length;

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate('curriculum', mod.id)}
                className="w-full py-4 sm:py-5 px-2 -mx-2 rounded-lg grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-center text-left hover:bg-white/[0.03] transition-colors duration-150 group"
              >
                {/* Alignment line 1: Code + Title + Scope */}
                <div className="md:col-span-7 flex items-baseline gap-4 min-w-0">
                  <span className="font-mono text-xs text-[#9A9AA2] tabular-data w-7 shrink-0">
                    {mod.code}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display font-semibold text-[15px] text-[#F4F4F6] group-hover:text-[#5B9BFF] transition-colors">
                        {mod.title}
                      </span>
                      {mod.v11Highlights[0] && mod.examWeight > 0 && (
                        <span className="text-xs text-[#9A9AA2]">
                          · {mod.v11Highlights[0]}
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-[#9A9AA2] mt-1 line-clamp-1">
                      {mod.summary}
                    </p>
                  </div>
                </div>

                {/* Alignment line 2: Exam weight bar */}
                <div className="md:col-span-3 flex items-center gap-3 pl-11 md:pl-0">
                  <div className="flex-1 h-1 rounded-full bg-white/[0.08] overflow-hidden max-w-[120px]">
                    <div
                      className="h-full rounded-full bg-[#D4D4D8]"
                      style={{ width: `${Math.min(100, mod.examWeight * 4)}%` }}
                    />
                  </div>
                  <span className="text-xs text-[#C8C8D0] tabular-data w-16">
                    {mod.examWeight > 0 ? `${mod.examWeight}% exam` : 'Prep'}
                  </span>
                </div>

                {/* Alignment line 3: Progress + Action */}
                <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-4 pl-11 md:pl-0 text-xs tabular-data">
                  <span className={complete ? 'text-[#86EFAC] font-medium' : 'text-[#9A9AA2]'}>
                    {doneLessons}/{mod.lessons.length} done
                  </span>
                  <span className="text-[#D4D4D8] group-hover:text-[#F4F4F6] group-hover:translate-x-0.5 transition-transform">
                    Study →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
