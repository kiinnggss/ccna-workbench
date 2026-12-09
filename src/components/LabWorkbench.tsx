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
          <div className="font-mono text-xs uppercase tracking-widest text-[#9A8F7D]">
            Multi-Device Cisco IOS Simulator
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2ECE1] mt-1">
            {activeLab.title}
          </h1>
        </div>
        <div className="flex items-center gap-2">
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
                  ? 'bg-[#1C2028] border-[rgba(217,203,179,0.38)] text-[#F2ECE1]'
                  : 'bg-[#161920]/70 border-[rgba(217,203,179,0.1)] text-[#9A8F7D] hover:text-[#F2ECE1]'
              }`}
            >
              <div className="font-mono text-[10px] uppercase text-[#D9CBB3]">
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
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#D9CBB3]">
                Interactive Topology · Click Device to Switch Console
              </span>
              <span className="font-mono text-[11px] text-[#9A8F7D]">
                Active: {activeDevice?.config.hostname}
              </span>
            </div>

            <div className="relative w-full h-64 rounded-lg bg-[#0C0E12] border border-[rgba(217,203,179,0.1)] overflow-hidden">
              {/* Background grid */}
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                {activeLab.links.map((link) => {
                  const fromNode = activeLab.nodes.find((n) => n.id === link.from);
                  const toNode = activeLab.nodes.find((n) => n.id === link.to);
                  if (!fromNode || !toNode) return null;
                  const strokeColor =
                    link.kind === 'trunk' ? '#2F6BFF' : link.kind === 'fiber' ? '#D9CBB3' : 'rgba(217,203,179,0.35)';
                  return (
                    <g key={link.id}>
                      <line
                        x1={fromNode.x}
                        y1={fromNode.y}
                        x2={toNode.x}
                        y2={toNode.y}
                        stroke={strokeColor}
                        strokeWidth={link.kind === 'trunk' ? '0.9' : '0.6'}
                        strokeDasharray={link.kind === 'trunk' ? '2 1.2' : undefined}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Link labels */}
              {activeLab.links.map((link) => {
                const fromNode = activeLab.nodes.find((n) => n.id === link.from);
                const toNode = activeLab.nodes.find((n) => n.id === link.to);
                if (!fromNode || !toNode || !link.label) return null;
                return (
                  <div
                    key={`${link.id}-lbl`}
                    style={{ left: `${(fromNode.x + toNode.x) / 2}%`, top: `${(fromNode.y + toNode.y) / 2}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-[#111317]/90 border border-[rgba(217,203,179,0.14)] font-mono text-[9px] text-[#9A8F7D] pointer-events-none whitespace-nowrap"
                  >
                    {link.label}
                  </div>
                );
              })}

              {/* Device Nodes */}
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
                        ? 'bg-[#1C2028] border-[#2F6BFF] shadow-[0_0_20px_rgba(47,107,255,0.28)]'
                        : node.configurable
                          ? 'bg-[#161920] border-[rgba(217,203,179,0.25)] hover:border-[#D9CBB3]'
                          : 'bg-[#111317]/90 border-[rgba(217,203,179,0.12)] cursor-default opacity-80'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      {node.role === 'router' ? (
                        <Server className="w-3.5 h-3.5 text-[#D9CBB3]" />
                      ) : node.role === 'switch' ? (
                        <Shield className="w-3.5 h-3.5 text-[#D9CBB3]" />
                      ) : (
                        <Terminal className="w-3.5 h-3.5 text-[#9A8F7D]" />
                      )}
                      <span className="font-mono text-xs font-semibold text-[#F2ECE1]">
                        {devState ? devState.config.hostname : node.label}
                      </span>
                      {node.configurable && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            upCount > 0 ? 'bg-[#38B778]' : 'bg-[#D89B3C]'
                          }`}
                        />
                      )}
                    </div>
                    <div className="font-mono text-[9px] text-[#9A8F7D] mt-0.5 whitespace-nowrap">
                      {node.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Auto-Graded Task Checklist */}
          <div className="hairline-panel rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[rgba(217,203,179,0.1)] pb-3">
              <span className="font-display font-semibold text-sm text-[#F2ECE1]">
                Auto-Graded Objectives
              </span>
              <span className="font-mono text-xs text-[#D9CBB3]">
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
                        ? 'bg-[#38B778]/10 border-[#38B778]/35'
                        : 'bg-[#111317] border-[rgba(217,203,179,0.1)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-[#38B778] shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#9A8F7D] shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="text-xs font-semibold text-[#F2ECE1]">{task.title}</div>
                          <p className="text-xs text-[#9A8F7D] mt-0.5 leading-relaxed">{task.instruction}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowHintId(hintOpen ? null : task.id)}
                        className="text-[#9A8F7D] hover:text-[#D9CBB3] shrink-0"
                        title="Toggle CLI hint"
                      >
                        <HelpCircle className="w-4 h-4" />
                      </button>
                    </div>
                    {hintOpen && (
                      <div className="mt-2.5 ml-6 font-mono text-[11px] px-2.5 py-1.5 rounded bg-[#0C0E12] border border-[rgba(217,203,179,0.14)] text-[#D9CBB3]">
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
          <div className="px-4 py-3 bg-[#161920] border-b border-[rgba(217,203,179,0.12)] flex flex-wrap items-center justify-between gap-3">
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
                        ? 'bg-[#2F6BFF]/20 border-[#2F6BFF] text-[#F2ECE1]'
                        : 'bg-[#111317] border-[rgba(217,203,179,0.14)] text-[#9A8F7D] hover:text-[#F2ECE1]'
                    }`}
                  >
                    {dev.config.hostname}
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-[11px] text-[#9A8F7D]">
              Tab: autocomplete · ? : help · ↑↓ : history
            </span>
          </div>

          {/* Terminal Scrollback */}
          <div
            onClick={() => inputRef.current?.focus()}
            className="flex-1 bg-[#0C0E12] p-4 font-mono text-xs leading-relaxed overflow-y-auto max-h-[460px] cursor-text space-y-2"
          >
            <div className="text-[#9A8F7D]">
              Cisco IOS XE Virtual Console ({activeDevice?.config.hostname}) — Type <span className="text-[#D9CBB3]">enable</span> or <span className="text-[#D9CBB3]">?</span> to begin.
            </div>
            {activeDevice?.transcript.map((entry, idx) => (
              <div key={idx} className="space-y-0.5">
                <div>
                  <span className="text-[#D9CBB3]">{entry.prompt}</span>{' '}
                  <span className="text-[#F2ECE1]">{entry.command}</span>
                </div>
                {entry.output && (
                  <pre
                    className={`whitespace-pre-wrap font-mono text-xs ${
                      entry.isError ? 'text-[#E05A5A]' : 'text-[#9A8F7D]'
                    }`}
                  >
                    {entry.output}
                  </pre>
                )}
              </div>
            ))}
            <div ref={terminalEndRef} />
          </div>

          {/* Command Input Prompt */}
          <div className="px-4 py-3 bg-[#111317] border-t border-[rgba(217,203,179,0.14)] flex items-center gap-2 font-mono text-xs">
            <span className="text-[#2F6BFF] font-semibold shrink-0">
              {activeDevice ? getCliPrompt(activeDevice) : 'Router>'}
            </span>
            <input
              ref={inputRef}
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter Cisco IOS command..."
              autoComplete="off"
              spellCheck={false}
              className="flex-1 bg-transparent text-[#F2ECE1] placeholder:text-[#9A8F7D]/50 focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
