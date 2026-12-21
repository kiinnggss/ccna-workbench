import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Cpu, Monitor, Router, Server } from 'lucide-react';
import { CURRICULUM_MODULES } from '../data/curriculum';
import { PT_GUIDED_LABS } from '../data/ptLabs';
import { EXAM_QUESTIONS } from '../data/examQuestions';
import { createPtNode, runIosOnPtNode } from '../engine/packetTracerEngine';
import type { PtTopologyState } from '../engine/packetTracerTypes';
import type { DomainId, VisualizerTab, WorkbenchProgress, WorkspaceView } from '../types';
import { PacketTracerDeviceModal } from './PacketTracerDeviceModal';

interface OverviewHubProps {
  progress: WorkbenchProgress;
  onNavigate: (view: WorkspaceView, domainId?: DomainId, visualizerTab?: VisualizerTab, ptLabId?: string) => void;
}

function createLiveHeroTopology(): PtTopologyState {
  const pc = createPtNode('pc-pt', 16, 28, {
    id: 'hero-pc',
    name: 'PC-Admin',
    ip: '192.168.10.10',
    mask: '255.255.255.0',
    gateway: '192.168.10.1',
    dns: '10.0.0.10',
  });
  let sw = createPtNode('cat-2960', 44, 68, { id: 'hero-sw', name: 'Switch0' });
  let rtr = createPtNode('isr-4331', 48, 30, { id: 'hero-r1', name: 'HQ-R1' });
  const srv = createPtNode('server-pt', 82, 46, {
    id: 'hero-srv',
    name: 'Server-PT',
    ip: '10.0.0.10',
    mask: '255.255.255.0',
    gateway: '10.0.0.1',
    dns: '10.0.0.10',
  });
  srv.services!.dhcpEnabled = true;

  for (const cmd of [
    'enable',
    'conf t',
    'int gi0/0/0',
    'ip address 192.168.10.1 255.255.255.0',
    'no shut',
    'int gi0/0/1',
    'ip address 10.0.0.1 255.255.255.0',
    'no shut',
    'end',
  ]) {
    rtr = runIosOnPtNode(rtr, cmd, [rtr]).node;
  }
  for (const cmd of ['enable', 'conf t', 'vlan 10', 'name OFFICE', 'end']) {
    sw = runIosOnPtNode(sw, cmd, [sw]).node;
  }

  return {
    nodes: [pc, sw, rtr, srv],
    links: [
      { id: 'hl-1', fromNodeId: 'hero-pc', fromPort: 'FastEthernet0', toNodeId: 'hero-sw', toPort: 'FastEthernet0/1', cableType: 'straight' },
      { id: 'hl-2', fromNodeId: 'hero-sw', fromPort: 'GigabitEthernet0/1', toNodeId: 'hero-r1', toPort: 'GigabitEthernet0/0/0', cableType: 'straight' },
      { id: 'hl-3', fromNodeId: 'hero-r1', fromPort: 'GigabitEthernet0/0/1', toNodeId: 'hero-srv', toPort: 'FastEthernet0', cableType: 'crossover' },
      { id: 'hl-4', fromNodeId: 'hero-pc', fromPort: 'RS-232', toNodeId: 'hero-r1', toPort: 'Console', cableType: 'console' },
    ],
  };
}

const QUICK_VISUALIZERS: { id: VisualizerTab; title: string; detail: string }[] = [
  { id: 'osi', title: 'OSI Stack', detail: 'L7 to L1 encapsulation' },
  { id: 'dora', title: 'DHCP DORA', detail: '4-step IPv4 lease flow' },
  { id: 'lpm', title: 'LPM Routing', detail: 'Prefix length vs AD' },
  { id: 'acl', title: 'Extended ACL', detail: 'Top-down packet filter' },
  { id: 'stp', title: 'STP Guards', detail: 'Root, Loop & BPDU Guard' },
  { id: 'subnet', title: 'Subnet Drill', detail: 'CIDR & wildcard speed math' },
];

export function OverviewHub({ progress, onNavigate }: OverviewHubProps) {
  const [heroTopology, setHeroTopology] = useState<PtTopologyState>(() => createLiveHeroTopology());
  const [openHeroNodeId, setOpenHeroNodeId] = useState<string | null>(null);
  const [lastHeroStatus, setLastHeroStatus] = useState<string>(
    'Click any device above to open its real Desktop, Command Prompt, Terminal, or Cisco IOS CLI.',
  );

  const totalLessons = CURRICULUM_MODULES.reduce((acc, m) => acc + m.lessons.length, 0);
  const totalLabTasks = PT_GUIDED_LABS.reduce((acc, l) => acc + l.objectives.length, 0);
  const latestExam = progress.examHistory[0];
  const openHeroNode = openHeroNodeId ? heroTopology.nodes.find((n) => n.id === openHeroNodeId) ?? null : null;

  return (
    <div className="studio-ambient">
      {/* Above-the-fold Sunlit Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-14 sm:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-6">
            <h1 className="hero-title text-[#161A17]">
              Learn CCNA inside a live Cisco Packet Tracer studio
            </h1>

            <p className="text-[16px] leading-[1.6] text-[#434B46] max-w-[60ch]">
              Study every 200-301 v1.1 domain with interactive checkpoints, then wire switches, routers, PCs, printers,
              and servers, open real PC terminals and Cisco IOS CLIs, and inspect PDUs across all 7 OSI layers.
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('lab', undefined, undefined, 'pt-lab-osi-simulation')}
                className="cta-primary inline-flex items-center gap-2 px-5 py-3 rounded-[10px] text-sm font-semibold"
              >
                Open Packet Tracer
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('curriculum', 'fundamentals')}
                className="link-quiet text-sm font-medium py-2"
              >
                Start the CCNA Academy
              </button>
            </div>

            <div className="pt-4 border-t border-[#161A17]/[0.09] flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#5F6862] tabular-data">
              <span>
                <strong className="font-semibold text-[#161A17]">{progress.completedLabTaskIds.length}</strong>/{totalLabTasks} lab tasks
              </span>
              <span>
                <strong className="font-semibold text-[#161A17]">{progress.completedLessonIds.length}</strong>/{totalLessons} lessons
              </span>
              <span>
                {latestExam ? (
                  <>
                    Last exam{' '}
                    <strong className={latestExam.passed ? 'text-[#166534]' : 'text-[#92400E]'}>
                      {latestExam.scaledScore}/1000
                    </strong>
                  </>
                ) : (
                  <>
                    <strong className="font-semibold text-[#161A17]">{EXAM_QUESTIONS.length}</strong> exam questions
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Live Interactive Packet Tracer Stage right in the Hero */}
          <div className="lg:col-span-7">
            <div className="studio-panel rounded-[20px] p-2">
              <div className="dot-canvas rounded-[12px] border border-[#161A17]/[0.1] overflow-hidden">
                <div className="px-4 py-2.5 bg-[#F7F7F3] border-b border-[#161A17]/[0.09] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#161A17]">
                    <span className="w-2 h-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
                    <span className="font-medium">Live topology · Click any PC, Switch, Router, or Server to open it</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('lab', undefined, undefined, 'pt-lab-osi-simulation')}
                    className="link-quiet inline-flex items-center gap-1 text-xs font-semibold text-[#0C6E52] shrink-0"
                  >
                    Full canvas
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="relative h-[270px] sm:h-[310px] w-full select-none">
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    {/* PC -> Switch (Straight black) */}
                    <path d="M 16 28 L 16 68 L 44 68" fill="none" stroke="#1C201E" strokeOpacity="0.8" strokeWidth="0.6" />
                    <path d="M 16 28 L 16 68 L 44 68" fill="none" stroke="#0C6E52" strokeWidth="0.95" className="packet-wire" />
                    {/* Switch -> Router (Straight black) */}
                    <path d="M 44 68 L 48 30" fill="none" stroke="#1C201E" strokeOpacity="0.8" strokeWidth="0.6" />
                    {/* Router -> Server (Cross-over dashed) */}
                    <path d="M 48 30 L 66 30 L 66 46 L 82 46" fill="none" stroke="#3F4742" strokeOpacity="0.75" strokeWidth="0.6" strokeDasharray="1.8 1.3" />
                    <path d="M 48 30 L 66 30 L 66 46 L 82 46" fill="none" stroke="#0C6E52" strokeWidth="0.95" className="packet-wire" />
                    {/* PC -> Router (Rollover Console cable) */}
                    <path d="M 16 28 L 48 30" fill="none" stroke="#0284C7" strokeOpacity="0.75" strokeWidth="0.55" strokeDasharray="1.4 1.2" />
                    {/* Link Up LEDs */}
                    <circle cx="28" cy="68" r="1.4" fill="#16A34A" stroke="#FFFFFF" strokeWidth="0.3" />
                    <circle cx="46" cy="49" r="1.4" fill="#16A34A" stroke="#FFFFFF" strokeWidth="0.3" />
                    <circle cx="66" cy="38" r="1.4" fill="#16A34A" stroke="#FFFFFF" strokeWidth="0.3" />
                  </svg>

                  {heroTopology.nodes.map((node) => {
                    const Icon =
                      node.modelId === 'pc-pt'
                        ? Monitor
                        : node.modelId === 'cat-2960'
                          ? Cpu
                          : node.modelId === 'server-pt'
                            ? Server
                            : Router;
                    const active = openHeroNodeId === node.id;
                    const subtitle =
                      node.host?.ip ||
                      (node.modelId === 'isr-4331' ? '192.168.10.1 · IOS CLI' : 'VLAN 10 · IOS CLI');

                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setOpenHeroNodeId(node.id)}
                        style={{ left: `${node.x}%`, top: `${node.y}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 text-center group rounded-xl p-1 cursor-pointer"
                      >
                        <span
                          className={`relative w-12 h-12 rounded-[14px] flex items-center justify-center border transition-all duration-150 ease-out ${
                            active
                              ? 'bg-[#0C6E52] border-[#084D38] text-white shadow-[0_8px_20px_-6px_rgba(12,110,82,0.55)]'
                              : 'bg-white border-[#161A17]/[0.16] text-[#161A17] shadow-sm group-hover:border-[#0C6E52] group-hover:text-[#0C6E52] group-hover:shadow-md'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                          <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#16A34A] ring-2 ring-white" />
                        </span>
                        <span className="bg-white/95 border border-[#161A17]/[0.09] px-2 py-0.5 rounded-md shadow-sm">
                          <span className="block text-[11px] font-semibold text-[#161A17] leading-tight whitespace-nowrap">
                            {node.name}
                          </span>
                          <span className="block font-mono text-[10px] text-[#5F6862] tabular-data whitespace-nowrap">
                            {subtitle}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="px-4 py-3 bg-[#F7F7F3] border-t border-[#161A17]/[0.09] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#434B46] truncate">{lastHeroStatus}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setOpenHeroNodeId('hero-pc')}
                      className="btn-surface px-2.5 py-1 rounded-[7px] text-[11px] font-semibold text-[#0C6E52]"
                    >
                      Open PC Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenHeroNodeId('hero-r1')}
                      className="btn-surface px-2.5 py-1 rounded-[7px] text-[11px] font-semibold"
                    >
                      Open Router CLI
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Protocol Instruments Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <h2 className="font-display text-lg font-semibold text-[#161A17]">Interactive protocol instruments</h2>
          <button
            type="button"
            onClick={() => onNavigate('visualizers')}
            className="link-quiet text-xs font-medium"
          >
            Open all visualizers
          </button>
        </div>

        <div className="studio-panel rounded-[14px] overflow-hidden grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-[#161A17]/[0.08]">
          {QUICK_VISUALIZERS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onNavigate('visualizers', undefined, v.id)}
              className="px-4 py-3.5 text-left hover:bg-[#E7F5EF]/50 transition-colors duration-150 group"
            >
              <div className="text-[13px] font-semibold text-[#161A17] group-hover:text-[#0C6E52] transition-colors">
                {v.title}
              </div>
              <div className="text-xs text-[#5F6862] mt-0.5 truncate">{v.detail}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Hairline Syllabus Ledger */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <h2 className="section-title text-[#161A17]">CCNA 200-301 v1.1 academy path</h2>
          <p className="text-sm text-[#5F6862] max-w-[54ch]">
            Every chapter pairs plain-English theory and inline mastery checks with a one-tap Packet Tracer lab.
          </p>
        </div>

        <div className="border-t border-[#161A17]/[0.1] divide-y divide-[#161A17]/[0.08]">
          {CURRICULUM_MODULES.map((mod) => {
            const doneLessons = mod.lessons.filter((l) => progress.completedLessonIds.includes(l.id)).length;
            const complete = doneLessons === mod.lessons.length;

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate('curriculum', mod.id)}
                className="w-full py-4 sm:py-5 px-2.5 -mx-2.5 rounded-lg grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-center text-left hover:bg-white transition-colors duration-150 group"
              >
                <div className="md:col-span-7 flex items-baseline gap-4 min-w-0">
                  <span className="font-mono text-xs text-[#5F6862] tabular-data w-7 shrink-0">{mod.code}</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display font-semibold text-[15px] text-[#161A17] group-hover:text-[#0C6E52] transition-colors">
                        {mod.title}
                      </span>
                      {mod.v11Highlights[0] && (
                        <span className="text-xs text-[#5F6862]">· {mod.v11Highlights[0]}</span>
                      )}
                    </div>
                    <p className="text-[13px] text-[#5F6862] mt-1 line-clamp-1">{mod.summary}</p>
                  </div>
                </div>

                <div className="md:col-span-3 flex items-center gap-3 pl-11 md:pl-0">
                  <div className="flex-1 h-1.5 rounded-full bg-[#E4E5DD] overflow-hidden max-w-[120px]">
                    <div
                      className="h-full rounded-full bg-[#0C6E52]"
                      style={{ width: `${Math.min(100, mod.examWeight * 4)}%` }}
                    />
                  </div>
                  <span className="text-xs text-[#434B46] tabular-data w-16">
                    {mod.examWeight > 0 ? `${mod.examWeight}% exam` : 'Core'}
                  </span>
                </div>

                <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-4 pl-11 md:pl-0 text-xs tabular-data">
                  <span className={complete ? 'text-[#166534] font-semibold' : 'text-[#5F6862]'}>
                    {doneLessons}/{mod.lessons.length} done
                  </span>
                  <span className="text-[#434B46] group-hover:text-[#0C6E52] group-hover:translate-x-0.5 transition-transform font-medium">
                    Study →
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Live Packet Tracer Device Window straight from the Hero */}
      {openHeroNode && (
        <PacketTracerDeviceModal
          key={openHeroNode.id}
          node={openHeroNode}
          topology={heroTopology}
          onSwitchNode={(id) => setOpenHeroNodeId(id)}
          onUpdateNode={(updated) =>
            setHeroTopology((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) => (n.id === updated.id ? updated : n)),
            }))
          }
          onUpdateOtherNode={(updated) =>
            setHeroTopology((prev) => ({
              ...prev,
              nodes: prev.nodes.map((n) => (n.id === updated.id ? updated : n)),
            }))
          }
          onEmitEvents={(_events, summary) => setLastHeroStatus(summary)}
          onClose={() => setOpenHeroNodeId(null)}
        />
      )}
    </div>
  );
}
