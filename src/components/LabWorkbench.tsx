import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Circle, HelpCircle, Play, RotateCcw, Server, Shield, Terminal } from 'lucide-react';
import { MULTI_DEVICE_LABS } from '../data/labs';
import { executeIosCommand, getCliPrompt, tabCompleteCommand } from '../engine/iosEngine';
import type { DeviceCliState, DomainId, MultiDeviceLab } from '../types';

interface LabWorkbenchProps {
  initialDomain?: DomainId;
  completedTaskIds: string[];
  onTasksCompleted: (taskIds: string[], xpGain: number) => void;
}

export function LabWorkbench({ initialDomain, completedTaskIds, onTasksCompleted }: LabWorkbenchProps) {
  const defaultLab =
    (initialDomain && MULTI_DEVICE_LABS.find((l) => l.domainId === initialDomain)) || MULTI_DEVICE_LABS[0];

  const [selectedLabId, setSelectedLabId] = useState<string>(defaultLab.id);
  const activeLab: MultiDeviceLab =
    MULTI_DEVICE_LABS.find((l) => l.id === selectedLabId) ?? MULTI_DEVICE_LABS[0];

  const [devices, setDevices] = useState<Record<string, DeviceCliState>>(() => activeLab.initialDevices());
  const [activeDeviceId, setActiveDeviceId] = useState<string>(() => Object.keys(activeLab.initialDevices())[0]);
  const [commandInput, setCommandInput] = useState('');
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [showHintId, setShowHintId] = useState<string | null>(null);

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
  }, [devices, activeDeviceId]);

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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Lab Selector Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="font-mono text-xs uppercase tracking-widest text-[#9FB0C3]">
            Multi-Device Cisco IOS Simulator
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#EDF2F7] mt-1">
            {activeLab.title}
          </h1>
          <p className="text-sm text-[#CBD5E1] mt-1.5 max-w-[64ch] leading-relaxed">{activeLab.summary}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAutoSolve}
            className="btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono"
          >
            <Play className="w-3.5 h-3.5" />
            Run Solution
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="btn-ghost inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Horizontal Lab Picker */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {MULTI_DEVICE_LABS.map((lab, idx) => {
          const active = lab.id === activeLab.id;
          return (
            <button
              key={lab.id}
              type="button"
              onClick={() => switchLab(lab)}
              className={`shrink-0 px-3.5 py-2 rounded-lg border text-left transition-colors ${
                active
                  ? 'bg-[#18212E] border-[#38BDF8] text-[#EDF2F7]'
                  : 'bg-[#121821] border-[rgba(148,163,184,0.18)] text-[#CBD5E1] hover:text-[#EDF2F7]'
              }`}
            >
              <div className="font-mono text-[10px] uppercase text-[#BAE6FD]">
                Lab 0{idx + 1} · {lab.difficulty}
              </div>
              <div className="text-xs font-medium mt-0.5">{lab.title.replace(/^Lab \d+:\s*/, '')}</div>
            </button>
          );
        })}
      </div>

      {/* Main Split: Topology + Tasks | Live Console */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Interactive SVG Topology + Auto-Graded Checklist */}
        <div className="lg:col-span-5 space-y-5">
          {/* Interactive Topology Canvas */}
          <div className="hairline-panel rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#BAE6FD]">
                Topology · Click Device for Console
              </span>
              <div className="flex items-center gap-3 font-mono text-[10px] text-[#9FB0C3]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#22C55E]" /> UP
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> ADMIN-DOWN
                </span>
              </div>
            </div>

            <div className="relative w-full h-64 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.18)] overflow-hidden">
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                {activeLab.links.map((link) => {
                  const fromNode = activeLab.nodes.find((n) => n.id === link.from);
                  const toNode = activeLab.nodes.find((n) => n.id === link.to);
                  if (!fromNode || !toNode) return null;
                  const strokeColor =
                    link.kind === 'trunk' ? '#38BDF8' : link.kind === 'fiber' ? '#22C55E' : 'rgba(148,163,184,0.45)';
                  return (
                    <g key={link.id}>
                      <line
                        x1={fromNode.x}
                        y1={fromNode.y}
                        x2={toNode.x}
                        y2={toNode.y}
                        stroke={strokeColor}
                        strokeWidth={link.kind === 'trunk' ? '0.95' : '0.65'}
                        strokeDasharray={link.kind === 'trunk' ? '2 1.2' : undefined}
                      />
                    </g>
                  );
                })}
              </svg>

              {activeLab.links.map((link) => {
                const fromNode = activeLab.nodes.find((n) => n.id === link.from);
                const toNode = activeLab.nodes.find((n) => n.id === link.to);
                if (!fromNode || !toNode || !link.label) return null;
                return (
                  <div
                    key={`${link.id}-lbl`}
                    style={{ left: `${(fromNode.x + toNode.x) / 2}%`, top: `${(fromNode.y + toNode.y) / 2}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#0B0F14]/95 border border-[rgba(148,163,184,0.24)] font-mono text-[10px] text-[#CBD5E1] pointer-events-none whitespace-nowrap"
                  >
                    {link.label}
                  </div>
                );
              })}

              {activeLab.nodes.map((node) => {
                const devState = devices[node.id];
                const isSelected = node.id === activeDeviceId;
                const upCount = devState
                  ? Object.values(devState.config.interfaces).filter((i) => !i.shutdown).length
                  : 0;

                return (
                  <button
                    key={node.id}
                    type="button"
                    disabled={!node.configurable}
                    onClick={() => {
                      if (node.configurable && devices[node.id]) {
                        setActiveDeviceId(node.id);
                        inputRef.current?.focus();
                      }
                    }}
                    style={{ left: `${node.x}%`, top: `${node.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 px-3 py-2 rounded-lg border text-left transition-all ${
                      isSelected
                        ? 'bg-[#18212E] border-[#38BDF8] shadow-[0_0_20px_rgba(56,189,248,0.28)]'
                        : node.configurable
                          ? 'bg-[#121821] border-[rgba(148,163,184,0.34)] hover:border-[#38BDF8]'
                          : 'bg-[#0B0F14]/95 border-[rgba(148,163,184,0.2)] cursor-default'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      {node.role === 'router' ? (
                        <Server className="w-3.5 h-3.5 text-[#38BDF8]" />
                      ) : node.role === 'switch' ? (
                        <Shield className="w-3.5 h-3.5 text-[#38BDF8]" />
                      ) : (
                        <Terminal className="w-3.5 h-3.5 text-[#9FB0C3]" />
                      )}
                      <span className="font-mono text-xs font-semibold text-[#EDF2F7]">
                        {devState ? devState.config.hostname : node.label}
                      </span>
                      {node.configurable && (
                        <span
                          aria-label={upCount > 0 ? 'Interfaces up' : 'Interfaces administratively down'}
                          className={`w-2 h-2 rounded-full ${
                            upCount > 0 ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'
                          }`}
                        />
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-[#9FB0C3] mt-0.5 whitespace-nowrap">
                      {node.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Auto-Graded Task Checklist */}
          <div className="hairline-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[rgba(148,163,184,0.16)] pb-3">
              <span className="font-display font-semibold text-sm text-[#EDF2F7]">
                Auto-Graded Objectives
              </span>
              <span className="font-mono text-xs text-[#BAE6FD]">
                {labCompletedCount}/{activeLab.tasks.length} Verified
              </span>
            </div>

            <div className="space-y-2.5">
              {activeLab.tasks.map((task) => {
                const done = task.check(devices);
                const hintOpen = showHintId === task.id;
                return (
                  <div
                    key={task.id}
                    className={`rounded-lg p-3.5 border transition-colors ${
                      done
                        ? 'bg-[#052E16]/55 border-[#22C55E]/45'
                        : 'bg-[#0B0F14] border-[rgba(148,163,184,0.16)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#9FB0C3] shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="text-xs font-semibold text-[#EDF2F7]">{task.title}</div>
                          <p className="text-xs text-[#CBD5E1] mt-0.5 leading-relaxed">{task.instruction}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowHintId(hintOpen ? null : task.id)}
                        className="text-[#9FB0C3] hover:text-[#38BDF8] shrink-0 rounded"
                        aria-label={`Toggle CLI hint for ${task.title}`}
                        title="Toggle CLI hint"
                      >
                        <HelpCircle className="w-4 h-4" />
                      </button>
                    </div>
                    {hintOpen && (
                      <div className="mt-2.5 ml-6 font-mono text-[11px] px-2.5 py-1.5 rounded bg-[#070A0E] border border-[rgba(148,163,184,0.22)] text-[#BAE6FD]">
                        {task.hint}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Cisco IOS CLI Console */}
        <div className="lg:col-span-7 hairline-panel rounded-xl flex flex-col overflow-hidden min-h-[540px]">
          {/* Console Header & Device Tabs */}
          <div className="px-4 py-3 bg-[#121821] border-b border-[rgba(148,163,184,0.18)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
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
                    className={`px-3 py-1 rounded font-mono text-xs border transition-colors ${
                      selected
                        ? 'bg-[#2563EB] border-[#38BDF8] text-white font-medium'
                        : 'bg-[#0B0F14] border-[rgba(148,163,184,0.22)] text-[#CBD5E1] hover:text-[#EDF2F7]'
                    }`}
                  >
                    {dev.config.hostname}
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-[11px] text-[#9FB0C3]">
              Tab: autocomplete · ? : help · ↑↓ : history
            </span>
          </div>

          {/* Terminal Scrollback */}
          <div
            onClick={() => inputRef.current?.focus()}
            className="flex-1 bg-[#070A0E] p-4 font-mono text-xs leading-relaxed overflow-y-auto max-h-[460px] cursor-text space-y-2"
          >
            <div className="text-[#9FB0C3]">
              Cisco IOS XE Virtual Console ({activeDevice?.config.hostname}) — Type <span className="text-[#BAE6FD]">enable</span> or <span className="text-[#BAE6FD]">?</span> to begin.
            </div>
            {activeDevice?.transcript.map((entry, idx) => (
              <div key={idx} className="space-y-0.5">
                <div>
                  <span className="text-[#38BDF8]">{entry.prompt}</span>{' '}
                  <span className="text-[#EDF2F7]">{entry.command}</span>
                </div>
                {entry.output && (
                  <pre
                    className={`whitespace-pre-wrap font-mono text-xs ${
                      entry.isError ? 'text-[#FCA5A5]' : 'text-[#CBD5E1]'
                    }`}
                  >
                    {entry.output}
                  </pre>
                )}
              </div>
            ))}
            <div ref={terminalEndRef} />
          </div>

          {/* Command Input Prompt with visible focus-within ring */}
          <div className="px-4 py-3 bg-[#0B0F14] border-t border-[rgba(148,163,184,0.2)] flex items-center gap-2 font-mono text-xs focus-within:ring-2 focus-within:ring-[#38BDF8] focus-within:ring-inset">
            <span className="text-[#38BDF8] font-semibold shrink-0">
              {activeDevice ? getCliPrompt(activeDevice) : 'Router>'}
            </span>
            <input
              ref={inputRef}
              type="text"
              aria-label="Cisco IOS CLI command input"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter Cisco IOS command..."
              autoComplete="off"
              spellCheck={false}
              className="flex-1 bg-transparent text-[#EDF2F7] placeholder:text-[#9FB0C3] focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
