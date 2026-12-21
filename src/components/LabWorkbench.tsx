import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  HelpCircle,
  Monitor,
  Play,
  RotateCcw,
  Router,
  Server,
  Shield,
} from 'lucide-react';
import { MULTI_DEVICE_LABS } from '../data/labs';
import { executeIosCommand, getCliPrompt, tabCompleteCommand } from '../engine/iosEngine';
import type { DeviceCliState, DomainId, MultiDeviceLab } from '../types';

interface LabWorkbenchProps {
  initialDomain?: DomainId;
  completedTaskIds: string[];
  onTasksCompleted: (taskIds: string[], xpGain: number) => void;
}

type InspectorTab = 'cli' | 'objectives' | 'interfaces' | 'config';

function renderHighlightedCommand(command: string) {
  const tokens = command.split(/(\s+)/);
  return tokens.map((tok, i) => {
    const low = tok.toLowerCase();
    let cls = 'text-[#F4F4F6]';
    if (['enable', 'en', 'no', 'permit', 'active', 'up'].includes(low)) {
      cls = 'text-[#86EFAC]';
    } else if (['exit', 'end', 'shutdown', 'shut', 'deny', 'disable'].includes(low)) {
      cls = 'text-[#FCA5A5]';
    } else if (
      [
        'interface',
        'int',
        'hostname',
        'vlan',
        'router',
        'ospf',
        'switchport',
        'spanning-tree',
        'ip',
        'line',
        'configure',
        'conf',
        'access-list',
      ].includes(low)
    ) {
      cls = 'text-[#F4F4F6] font-medium';
    } else if (/^\d+(\.\d+){3}$/.test(tok) || /^(gi|fa|se|lo|vl)/i.test(tok)) {
      cls = 'text-[#7DD3FC]';
    }
    return (
      <span key={i} className={cls}>
        {tok}
      </span>
    );
  });
}

function buildOrthogonalPath(x1: number, y1: number, x2: number, y2: number): string {
  const midX = (x1 + x2) / 2;
  if (Math.abs(y1 - y2) < 6) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }
  return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
}

export function LabWorkbench({ initialDomain, completedTaskIds, onTasksCompleted }: LabWorkbenchProps) {
  const defaultLab =
    (initialDomain && MULTI_DEVICE_LABS.find((l) => l.domainId === initialDomain)) || MULTI_DEVICE_LABS[0];

  const [selectedLabId, setSelectedLabId] = useState<string>(defaultLab.id);
  const activeLab: MultiDeviceLab =
    MULTI_DEVICE_LABS.find((l) => l.id === selectedLabId) ?? MULTI_DEVICE_LABS[0];

  const [devices, setDevices] = useState<Record<string, DeviceCliState>>(() => activeLab.initialDevices());
  const [activeDeviceId, setActiveDeviceId] = useState<string>(() => Object.keys(activeLab.initialDevices())[0]);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('cli');
  const [commandInput, setCommandInput] = useState('');
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [showHintId, setShowHintId] = useState<string | null>(null);
  const [copiedRun, setCopiedRun] = useState(false);

  const terminalEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const switchLab = (lab: MultiDeviceLab) => {
    const fresh = lab.initialDevices();
    setSelectedLabId(lab.id);
    setDevices(fresh);
    setActiveDeviceId(Object.keys(fresh)[0]);
    setCommandInput('');
    setHistoryCursor(-1);
    setShowHintId(null);
  };

  useEffect(() => {
    if (!initialDomain) return;
    const match = MULTI_DEVICE_LABS.find((l) => l.domainId === initialDomain);
    if (match && match.id !== selectedLabId) {
      switchLab(match);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDomain]);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [devices, activeDeviceId, inspectorTab]);

  const activeDevice = devices[activeDeviceId] ?? Object.values(devices)[0];

  const evaluateTasks = (nextDevices: Record<string, DeviceCliState>) => {
    const newlyCompleted: string[] = [];
    let xpGain = 0;
    for (const task of activeLab.tasks) {
      if (task.check(nextDevices) && !completedTaskIds.includes(task.id)) {
        newlyCompleted.push(task.id);
        xpGain += task.xp;
      }
    }
    if (newlyCompleted.length > 0) {
      onTasksCompleted(newlyCompleted, xpGain);
    }
  };

  const runCommand = (rawCmd: string) => {
    const current = devices[activeDeviceId];
    if (!current) return;
    const { updated } = executeIosCommand(current, rawCmd, devices);
    const nextDevices = { ...devices, [activeDeviceId]: updated };
    setDevices(nextDevices);
    setCommandInput('');
    setHistoryCursor(-1);
    evaluateTasks(nextDevices);
  };

  const handleAutoSolve = () => {
    let working = activeLab.initialDevices();
    for (const step of activeLab.solutionSteps) {
      let dev = working[step.deviceId];
      if (!dev) continue;
      for (const cmd of step.commands) {
        const res = executeIosCommand(dev, cmd, working);
        dev = res.updated;
        working = { ...working, [step.deviceId]: dev };
      }
    }
    setDevices(working);
    setActiveDeviceId(activeLab.solutionSteps[activeLab.solutionSteps.length - 1]?.deviceId ?? activeDeviceId);
    evaluateTasks(working);
  };

  const handleReset = () => {
    const fresh = activeLab.initialDevices();
    setDevices(fresh);
    setActiveDeviceId(Object.keys(fresh)[0]);
    setCommandInput('');
    setHistoryCursor(-1);
  };

  const handleCopyRunningConfig = () => {
    if (!activeDevice) return;
    const res = executeIosCommand(activeDevice, 'show running-config', devices);
    navigator.clipboard?.writeText(res.output).catch(() => {});
    setCopiedRun(true);
    setTimeout(() => setCopiedRun(false), 1500);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runCommand(commandInput);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (activeDevice) {
        setCommandInput(tabCompleteCommand(activeDevice, commandInput));
      }
      return;
    }
    if (e.key === 'ArrowUp' && activeDevice) {
      e.preventDefault();
      const hist = activeDevice.history;
      if (hist.length === 0) return;
      const nextIdx = historyCursor === -1 ? hist.length - 1 : Math.max(0, historyCursor - 1);
      setHistoryCursor(nextIdx);
      setCommandInput(hist[nextIdx]);
      return;
    }
    if (e.key === 'ArrowDown' && activeDevice) {
      e.preventDefault();
      const hist = activeDevice.history;
      if (historyCursor === -1) return;
      if (historyCursor >= hist.length - 1) {
        setHistoryCursor(-1);
        setCommandInput('');
      } else {
        const nextIdx = historyCursor + 1;
        setHistoryCursor(nextIdx);
        setCommandInput(hist[nextIdx]);
      }
    }
  };

  const labCompletedCount = activeLab.tasks.filter((t) => t.check(devices)).length;
  const allComplete = labCompletedCount === activeLab.tasks.length;
  const liveRunningConfig = activeDevice
    ? executeIosCommand(activeDevice, 'show running-config', devices).output
    : '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-5">
      {/* Compact Studio Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Choose CCNA lab"
              value={activeLab.id}
              onChange={(e) => {
                const found = MULTI_DEVICE_LABS.find((l) => l.id === e.target.value);
                if (found) switchLab(found);
              }}
              className="px-3 py-1.5 rounded-[10px] bg-[#1C1C20] border border-white/[0.12] text-xs font-medium text-[#F4F4F6]"
            >
              {MULTI_DEVICE_LABS.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  {lab.title}
                </option>
              ))}
            </select>
            <span
              className={`text-xs font-medium tabular-data ${
                allComplete ? 'text-[#86EFAC]' : 'text-[#9A9AA2]'
              }`}
            >
              {labCompletedCount}/{activeLab.tasks.length} objectives verified
            </span>
          </div>
          <p className="text-sm text-[#B4B4BC] max-w-[64ch] leading-relaxed">{activeLab.summary}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAutoSolve}
            className="btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-medium"
          >
            <Play className="w-3.5 h-3.5" />
            Run solution
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-medium"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset rack
          </button>
        </div>
      </div>

      {/* Main Spatial Studio Frame (Concentric: outer 20px, pad 8px, inner 12px) */}
      <div className="studio-panel rounded-[20px] p-2">
        <div className="grid lg:grid-cols-12 gap-2">
          {/* Left: Spatial Dot-Grid Topology Canvas */}
          <div className="lg:col-span-6 dot-canvas rounded-[12px] border border-white/[0.06] flex flex-col justify-between min-h-[460px] lg:min-h-[580px] relative overflow-hidden">
            {/* Floating top status bar */}
            <div className="px-4 py-3 flex items-center justify-between gap-2 z-10">
              <div className="inline-flex items-center gap-1 rounded-[10px] bg-[#1C1C20]/90 border border-white/[0.09] p-1 text-xs">
                <span className="px-2.5 py-1 rounded-[7px] bg-white/[0.08] text-[#F4F4F6] font-medium">
                  Logical
                </span>
                <span className="px-2.5 py-1 text-[#9A9AA2] tabular-data">
                  {activeLab.difficulty} · {activeLab.estimatedMinutes}m
                </span>
              </div>

              <div className="hidden sm:flex items-center gap-3 text-[11px] text-[#9A9AA2]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#30D158]" /> Link up
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#FFB340]" /> Admin down
                </span>
              </div>
            </div>

            {/* Interactive SVG Wires + Hardware Tiles */}
            <div className="relative flex-1 min-h-[320px] select-none">
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                {activeLab.links.map((link) => {
                  const fromNode = activeLab.nodes.find((n) => n.id === link.from);
                  const toNode = activeLab.nodes.find((n) => n.id === link.to);
                  if (!fromNode || !toNode) return null;

                  const fromDev = devices[link.from];
                  const toDev = devices[link.to];
                  const fromUp = fromDev
                    ? Object.values(fromDev.config.interfaces).some((i) => !i.shutdown)
                    : true;
                  const toUp = toDev
                    ? Object.values(toDev.config.interfaces).some((i) => !i.shutdown)
                    : true;
                  const linkActive = fromUp && toUp;
                  const d = buildOrthogonalPath(fromNode.x, fromNode.y, toNode.x, toNode.y);
                  const midX = (fromNode.x + toNode.x) / 2;
                  const midY = (fromNode.y + toNode.y) / 2;

                  return (
                    <g key={link.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={link.kind === 'trunk' ? 'rgba(91,155,255,0.45)' : 'rgba(255,255,255,0.2)'}
                        strokeWidth={link.kind === 'trunk' ? '0.75' : '0.55'}
                        strokeDasharray={link.kind === 'trunk' ? '2 1.4' : undefined}
                      />
                      {linkActive && (
                        <path
                          d={d}
                          fill="none"
                          stroke="#246BFD"
                          strokeWidth="0.9"
                          className="packet-wire"
                        />
                      )}
                      <circle
                        cx={midX}
                        cy={midY}
                        r="1.3"
                        fill={linkActive ? '#30D158' : '#FFB340'}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Link interface labels */}
              {activeLab.links.map((link) => {
                const fromNode = activeLab.nodes.find((n) => n.id === link.from);
                const toNode = activeLab.nodes.find((n) => n.id === link.to);
                if (!fromNode || !toNode || !link.label) return null;
                return (
                  <div
                    key={`${link.id}-label`}
                    style={{
                      left: `${(fromNode.x + toNode.x) / 2}%`,
                      top: `${(fromNode.y + toNode.y) / 2 + 6}%`,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-[#111113]/90 border border-white/[0.08] font-mono text-[10px] text-[#C8C8D0] pointer-events-none whitespace-nowrap tabular-data"
                  >
                    {link.label}
                  </div>
                );
              })}

              {/* Clickable Hardware Nodes */}
              {activeLab.nodes.map((node) => {
                const devState = devices[node.id];
                const isSelected = node.id === activeDeviceId;
                const upCount = devState
                  ? Object.values(devState.config.interfaces).filter((i) => !i.shutdown).length
                  : 0;
                const Icon =
                  node.role === 'router'
                    ? Router
                    : node.role === 'switch'
                      ? Shield
                      : node.role === 'pc'
                        ? Monitor
                        : Server;

                return (
                  <button
                    key={node.id}
                    type="button"
                    disabled={!node.configurable}
                    onClick={() => {
                      if (node.configurable && devices[node.id]) {
                        setActiveDeviceId(node.id);
                        setInspectorTab('cli');
                        setTimeout(() => inputRef.current?.focus(), 0);
                      }
                    }}
                    style={{ left: `${node.x}%`, top: `${node.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 group rounded-xl p-1"
                  >
                    <span
                      className={`relative w-12 h-12 rounded-[14px] flex items-center justify-center border transition-all duration-150 ease-out ${
                        isSelected
                          ? 'bg-[#246BFD] border-white/30 text-white shadow-[0_0_26px_-4px_rgba(36,107,253,0.8)]'
                          : node.configurable
                            ? 'bg-[#1D1D22] border-white/[0.12] text-[#E4E4E7] group-hover:border-white/30 group-hover:bg-[#232329]'
                            : 'bg-[#17171A] border-white/[0.07] text-[#9A9AA2] cursor-default'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      {node.configurable && (
                        <span
                          aria-label={upCount > 0 ? 'Active interface up' : 'Interfaces administratively down'}
                          className={`absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full ring-2 ring-[#0E0E10] ${
                            upCount > 0 ? 'bg-[#30D158]' : 'bg-[#FFB340]'
                          }`}
                        />
                      )}
                    </span>
                    <span className="bg-[#111113]/90 backdrop-blur-sm px-2 py-0.5 rounded-md text-center">
                      <span className="block text-xs font-semibold text-[#F4F4F6] leading-tight whitespace-nowrap">
                        {devState ? devState.config.hostname : node.label}
                      </span>
                      <span className="block font-mono text-[10px] text-[#9A9AA2] whitespace-nowrap mt-0.5 tabular-data">
                        {node.subtitle}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Bottom Floating Device Dock */}
            <div className="p-3 flex items-center justify-center z-10">
              <div className="inline-flex items-center gap-1 rounded-[12px] bg-[#1C1C20]/95 backdrop-blur-md border border-white/[0.1] p-1">
                {Object.values(devices).map((dev) => {
                  const selected = dev.id === activeDeviceId;
                  return (
                    <button
                      key={dev.id}
                      type="button"
                      onClick={() => {
                        setActiveDeviceId(dev.id);
                        inputRef.current?.focus();
                      }}
                      className={`px-3 py-1.5 rounded-[8px] text-xs font-medium transition-colors duration-150 ${
                        selected
                          ? 'bg-[#246BFD] text-white font-semibold'
                          : 'text-[#B4B4BC] hover:text-[#F4F4F6] hover:bg-white/[0.05]'
                      }`}
                    >
                      {dev.config.hostname}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Docked Hardware Device Inspector */}
          <div className="lg:col-span-6 bg-[#18181B] rounded-[12px] border border-white/[0.08] flex flex-col overflow-hidden min-h-[540px] lg:min-h-[580px]">
            {/* Inspector Title & Tabs */}
            <div className="px-4 pt-3.5 pb-0 border-b border-white/[0.08] bg-[#1C1C20]/70">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <div className="font-display font-semibold text-sm text-[#F4F4F6]">
                    {activeDevice?.config.hostname ?? 'Device'}
                  </div>
                  <div className="text-xs text-[#9A9AA2]">
                    Cisco IOS XE · {activeDevice?.role === 'switch' ? 'Layer 2 Switch' : 'Layer 3 Router'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectorTab(inspectorTab === 'objectives' ? 'cli' : 'objectives')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium tabular-data border transition-colors ${
                    allComplete
                      ? 'bg-[#30D158]/15 border-[#30D158]/40 text-[#86EFAC]'
                      : 'bg-white/[0.04] border-white/[0.1] text-[#D4D4D8] hover:border-white/25'
                  }`}
                >
                  {labCompletedCount}/{activeLab.tasks.length} Verified
                </button>
              </div>

              <div className="flex items-center gap-5 text-xs">
                {(
                  [
                    ['cli', 'CLI'],
                    ['objectives', 'Objectives'],
                    ['interfaces', 'Interfaces'],
                    ['config', 'Config'],
                  ] as [InspectorTab, string][]
                ).map(([id, label]) => {
                  const active = inspectorTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setInspectorTab(id)}
                      className={`pb-2.5 border-b-2 transition-colors duration-150 ${
                        active
                          ? 'border-[#246BFD] text-[#F4F4F6] font-semibold'
                          : 'border-transparent text-[#9A9AA2] hover:text-[#E4E4E7]'
                      }`}
                    >
                      <span className="nav-stable" data-label={label}>
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab 1: Syntax-Highlighted Cisco IOS CLI */}
            {inspectorTab === 'cli' && (
              <>
                <div
                  onClick={() => inputRef.current?.focus()}
                  className="flex-1 bg-[#111113] p-4 font-mono text-[12.5px] leading-[1.65] overflow-y-auto max-h-[430px] cursor-text space-y-2.5"
                >
                  <div className="text-[#9A9AA2]">
                    --- Cisco IOS Command Line Interface ({activeDevice?.config.hostname}) ---
                    <br />
                    Type <span className="text-[#86EFAC]">enable</span>, press{' '}
                    <span className="text-[#F4F4F6]">Tab</span> to complete, or{' '}
                    <span className="text-[#F4F4F6]">?</span> for context help.
                  </div>
                  {activeDevice?.transcript.map((entry, idx) => (
                    <div key={idx} className="space-y-0.5">
                      <div>
                        <span className="text-[#9A9AA2]">{entry.prompt}</span>{' '}
                        {renderHighlightedCommand(entry.command)}
                      </div>
                      {entry.output && (
                        <pre
                          className={`whitespace-pre-wrap font-mono text-xs leading-relaxed ${
                            entry.isError ? 'text-[#FCA5A5]' : 'text-[#C8C8D0]'
                          }`}
                        >
                          {entry.output}
                        </pre>
                      )}
                    </div>
                  ))}
                  <div ref={terminalEndRef} />
                </div>

                {/* Live Prompt Bar */}
                <div className="px-4 py-3 bg-[#151518] border-t border-white/[0.09] flex items-center gap-2 font-mono text-xs focus-within:ring-2 focus-within:ring-[#5B9BFF] focus-within:ring-inset">
                  <span className="text-[#5B9BFF] font-semibold shrink-0">
                    {activeDevice ? getCliPrompt(activeDevice) : 'Router>'}
                  </span>
                  <input
                    ref={inputRef}
                    type="text"
                    aria-label="Cisco IOS CLI command input"
                    value={commandInput}
                    onChange={(e) => setCommandInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Enter IOS command..."
                    autoComplete="off"
                    spellCheck={false}
                    className="flex-1 bg-transparent text-[#F4F4F6] placeholder:text-[#8A8A94] focus:outline-none"
                  />
                </div>

                {/* Inspector Footer Bar */}
                <div className="px-4 py-2.5 bg-[#1C1C20]/60 border-t border-white/[0.07] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#9A9AA2]">
                    {activeLab.tasks.find((t) => !t.check(devices))?.title ?? 'All lab objectives complete'}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => runCommand('?')}
                      className="btn-surface px-2.5 py-1 rounded-[7px] text-xs font-medium"
                    >
                      Help (?)
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyRunningConfig}
                      className="btn-surface inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] text-xs font-medium"
                    >
                      {copiedRun ? <Check className="w-3 h-3 text-[#30D158]" /> : <Copy className="w-3 h-3" />}
                      {copiedRun ? 'Copied' : 'Copy config'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Tab 2: Auto-Graded Objectives */}
            {inspectorTab === 'objectives' && (
              <div className="flex-1 p-4 overflow-y-auto space-y-2.5">
                {activeLab.tasks.map((task) => {
                  const done = task.check(devices);
                  const hintOpen = showHintId === task.id;
                  const targetHost = devices[task.deviceId]?.config.hostname ?? task.deviceId;
                  return (
                    <div
                      key={task.id}
                      className={`p-3.5 rounded-[10px] border transition-colors ${
                        done
                          ? 'bg-[#30D158]/[0.08] border-[#30D158]/35 border-l-2 border-l-[#30D158] confirm-once'
                          : 'bg-[#141417] border-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-[#30D158] shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-[#8A8A94] shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[13px] font-semibold text-[#F4F4F6]">{task.title}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveDeviceId(task.deviceId);
                                  setInspectorTab('cli');
                                }}
                                className="font-mono text-[11px] text-[#5B9BFF] hover:underline"
                              >
                                {targetHost}
                              </button>
                            </div>
                            <p className="text-xs text-[#B4B4BC] mt-1 leading-relaxed max-w-[58ch]">
                              {task.instruction}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowHintId(hintOpen ? null : task.id)}
                          className="text-[#9A9AA2] hover:text-[#F4F4F6] shrink-0 p-1 rounded"
                          aria-label={`Toggle CLI hint for ${task.title}`}
                        >
                          <HelpCircle className="w-4 h-4" />
                        </button>
                      </div>
                      {hintOpen && (
                        <div className="mt-2.5 ml-6 font-mono text-[11px] px-3 py-2 rounded-[8px] bg-[#0D0D0F] border border-white/[0.08] text-[#7DD3FC]">
                          {task.hint}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab 3: Live Interfaces Table */}
            {inspectorTab === 'interfaces' && activeDevice && (
              <div className="flex-1 p-4 overflow-auto">
                <table className="w-full text-left text-xs border-collapse tabular-data">
                  <thead>
                    <tr className="border-b border-white/[0.09] text-[#9A9AA2]">
                      <th className="py-2 pr-3 font-medium">Interface</th>
                      <th className="py-2 pr-3 font-medium">Address / VLAN</th>
                      <th className="py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {Object.values(activeDevice.config.interfaces).map((iface) => (
                      <tr key={iface.name}>
                        <td className="py-2.5 pr-3 font-mono text-[#F4F4F6]">{iface.name}</td>
                        <td className="py-2.5 pr-3 font-mono text-[#C8C8D0]">
                          {iface.ip
                            ? `${iface.ip}`
                            : iface.switchportMode === 'trunk'
                              ? `Trunk (native ${iface.nativeVlan})`
                              : iface.switchportMode === 'access'
                                ? `Access VLAN ${iface.accessVlan}`
                                : 'unassigned'}
                        </td>
                        <td className="py-2.5 font-medium">
                          <span className={iface.shutdown ? 'text-[#FDE68A]' : 'text-[#86EFAC]'}>
                            {iface.shutdown ? 'admin down' : 'up/up'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Tab 4: Live Running Config */}
            {inspectorTab === 'config' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <pre className="flex-1 bg-[#111113] p-4 font-mono text-xs text-[#D4D4D8] overflow-auto leading-relaxed">
                  {liveRunningConfig}
                </pre>
                <div className="px-4 py-2.5 bg-[#1C1C20]/60 border-t border-white/[0.07] flex justify-end">
                  <button
                    type="button"
                    onClick={handleCopyRunningConfig}
                    className="btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-medium"
                  >
                    {copiedRun ? <Check className="w-3.5 h-3.5 text-[#30D158]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedRun ? 'Copied running-config' : 'Copy running-config'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
