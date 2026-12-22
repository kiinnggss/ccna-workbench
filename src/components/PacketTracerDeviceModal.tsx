import { useEffect, useRef, useState } from 'react';
import {
  Cable,
  Check,
  Copy,
  FileText,
  Globe,
  GripHorizontal,
  KeyRound,
  Network,
  Power,
  Radio,
  RefreshCw,
  Terminal,
  Wifi,
  X,
} from 'lucide-react';
import { getCliPrompt, tabCompleteCommand } from '../engine/iosEngine';
import {
  executeHostCommand,
  findConsoleTarget,
  findReachableCliTarget,
  getCatalogItem,
  requestDhcpLease,
  runIosOnPtNode,
  simulatePduTrace,
} from '../engine/packetTracerEngine';
import type { PtNode, PtSimEvent, PtTopologyState } from '../engine/packetTracerTypes';
import { CiscoDeviceArtwork, PhysicalChassisFaceplate } from './CiscoDeviceArtwork';
import { InlineGlossaryText } from './InlineGlossaryText';

interface PacketTracerDeviceModalProps {
  node: PtNode;
  topology: PtTopologyState;
  onUpdateNode: (updated: PtNode) => void;
  onUpdateOtherNode: (updated: PtNode) => void;
  onSwitchNode?: (nodeId: string) => void;
  onAttachConsoleCable?: (pcNodeId: string, targetNodeId: string) => void;
  onEmitEvents: (events: PtSimEvent[], summary: string) => void;
  onClose: () => void;
}

type DeviceTab = 'physical' | 'config' | 'cli' | 'desktop' | 'gui' | 'services';
type DesktopApp = 'home' | 'ipconfig' | 'cmd' | 'terminal' | 'browser' | 'ssh' | 'editor' | 'wireless';

function highlightIos(cmd: string) {
  return cmd.split(/(\s+)/).map((tok, i) => {
    const l = tok.toLowerCase();
    let cls = 'text-[#F3F4F1]';
    if (['enable', 'en', 'no', 'permit', 'active', 'show', 'sh'].includes(l)) cls = 'text-[#6EE7B7]';
    else if (['exit', 'end', 'shutdown', 'shut', 'deny'].includes(l)) cls = 'text-[#FCA5A5]';
    else if (/^\d+(\.\d+){3}$/.test(tok) || /^(gi|fa|se|lo|vl)/i.test(tok)) cls = 'text-[#FCD34D]';
    return (
      <span key={i} className={cls}>
        {tok}
      </span>
    );
  });
}

const QUICK_IOS_COMMANDS = [
  'show ip interface brief',
  'show running-config',
  'show vlan brief',
  'show ip route',
  'show ip ospf neighbor',
];

export function PacketTracerDeviceModal({
  node,
  topology,
  onUpdateNode,
  onUpdateOtherNode,
  onSwitchNode,
  onAttachConsoleCable,
  onEmitEvents,
  onClose,
}: PacketTracerDeviceModalProps) {
  const spec = getCatalogItem(node.modelId);
  const hasGui = Boolean(node.wirelessConfig);
  const defaultTab: DeviceTab = spec.hasCli ? 'cli' : spec.hasDesktop ? 'desktop' : hasGui ? 'gui' : 'physical';

  const [tab, setTab] = useState<DeviceTab>(defaultTab);
  const [desktopApp, setDesktopApp] = useState<DesktopApp>('home');

  // CLI state
  const [cliInput, setCliInput] = useState('');
  const [cliHistIdx, setCliHistIdx] = useState(-1);
  const [copiedCfg, setCopiedCfg] = useState(false);
  const cliEndRef = useRef<HTMLDivElement | null>(null);
  const cmdEndRef = useRef<HTMLDivElement | null>(null);

  // Desktop CMD state
  const [cmdInput, setCmdInput] = useState('');
  const [cmdHistIdx, setCmdHistIdx] = useState(-1);

  // Desktop RS-232 Terminal configuration step (authentic Cisco Packet Tracer serial prompt)
  const [terminalReady, setTerminalReady] = useState(false);
  const [baudRate, setBaudRate] = useState('9600');

  // Desktop Telnet / SSH Client state
  const [remoteProto, setRemoteProto] = useState<'SSH' | 'Telnet'>('SSH');
  const [remoteHost, setRemoteHost] = useState('');
  const [remoteUser, setRemoteUser] = useState('admin');
  const [remoteError, setRemoteError] = useState('');
  const [sshSessionNodeId, setSshSessionNodeId] = useState<string | null>(null);

  // Desktop Web Browser state
  const [browserUrl, setBrowserUrl] = useState('http://corp.local');
  const [browserResult, setBrowserResult] = useState<{ status: string; title: string; body: string } | null>(null);

  // Desktop IP / Physical notices
  const [dhcpMsg, setDhcpMsg] = useState<string>('');
  const [powerNotice, setPowerNotice] = useState<string>('');

  // Server DNS new record inputs
  const [newDnsDomain, setNewDnsDomain] = useState('');
  const [newDnsIp, setNewDnsIp] = useState('');

  // Draggable window position so users can slide the device modal aside to watch the canvas
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [draggingWindow, setDraggingWindow] = useState(false);
  const windowDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    if (!draggingWindow) return;
    const onMove = (ev: PointerEvent) => {
      const start = windowDragRef.current;
      if (!start) return;
      const maxX = Math.max(220, window.innerWidth * 0.45);
      const maxY = Math.max(160, window.innerHeight * 0.42);
      const nextX = Math.max(-maxX, Math.min(maxX, start.origX + (ev.clientX - start.startX)));
      const nextY = Math.max(-Math.max(110, window.innerHeight * 0.25), Math.min(maxY, start.origY + (ev.clientY - start.startY)));
      setDragOffset({ x: nextX, y: nextY });
    };
    const onUp = () => {
      windowDragRef.current = null;
      setDraggingWindow(false);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [draggingWindow]);

  const handleTitleBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('button, select, input, a')) return;
    e.preventDefault();
    windowDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: dragOffset.x,
      origY: dragOffset.y,
    };
    setDraggingWindow(true);
  };

  const consoleTarget = spec.hasDesktop ? findConsoleTarget(node, topology) : null;
  const sshTargetNode = sshSessionNodeId ? topology.nodes.find((n) => n.id === sshSessionNodeId) ?? null : null;

  // Candidate CLI devices for quick 1-click console wiring or SSH
  const cliCandidates = topology.nodes.filter((n) => n.id !== node.id && Boolean(n.cli) && n.powerOn);
  const wirelessAps = topology.nodes.filter((n) => Boolean(n.wirelessConfig) && n.powerOn);

  // Determine first peer IP for helpful quick-ping button
  const samplePeerIp =
    topology.nodes.find((n) => n.id !== node.id && n.host?.ip)?.host?.ip ||
    topology.nodes
      .filter((n) => n.id !== node.id && n.cli)
      .flatMap((n) => Object.values(n.cli!.config.interfaces))
      .find((i) => i.ip && !i.shutdown)?.ip ||
    '192.168.1.1';

  useEffect(() => {
    cliEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [node.cli?.transcript.length, consoleTarget?.cli?.transcript.length, sshTargetNode?.cli?.transcript.length, tab, desktopApp]);

  useEffect(() => {
    cmdEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [node.host?.cmdHistory.length, desktopApp]);

  const tabs: { id: DeviceTab; label: string }[] = [
    { id: 'physical', label: 'Physical' },
    { id: 'config', label: 'Config' },
    ...(spec.hasCli ? [{ id: 'cli' as const, label: 'CLI' }] : []),
    ...(spec.hasDesktop ? [{ id: 'desktop' as const, label: 'Desktop' }] : []),
    ...(hasGui ? [{ id: 'gui' as const, label: 'GUI' }] : []),
    ...(spec.hasServices ? [{ id: 'services' as const, label: 'Services' }] : []),
  ];

  const handleRunIos = (targetNode: PtNode, raw: string, isOther: boolean) => {
    if (!targetNode.powerOn) return;
    const res = runIosOnPtNode(targetNode, raw, topology.nodes);
    if (isOther) onUpdateOtherNode(res.node);
    else onUpdateNode(res.node);
    setCliInput('');
    setCliHistIdx(-1);
  };

  const handleModuleToggle = (slot: string, modId: string | null) => {
    if (node.powerOn) {
      setPowerNotice('Cannot add or remove hardware modules while power is ON. Toggle the power switch OFF first.');
      return;
    }
    setPowerNotice('');
    const nextInstalled = { ...node.installedModules, [slot]: modId };
    const extraPorts = Object.values(nextInstalled)
      .filter((id): id is string => Boolean(id))
      .flatMap((id) => spec.availableModules.find((m) => m.id === id)?.addsPorts ?? []);
    onUpdateNode({
      ...node,
      installedModules: nextInstalled,
      ports: [...spec.ports.map((p) => ({ ...p })), ...extraPorts],
    });
  };

  const handleDhcpRequest = () => {
    const lease = requestDhcpLease(node, topology);
    setDhcpMsg(lease.message);
    if (lease.events.length > 0) onEmitEvents(lease.events, lease.message);
    if (lease.ok && lease.ip && node.host) {
      onUpdateNode({
        ...node,
        host: {
          ...node.host,
          ipMode: 'dhcp',
          ip: lease.ip,
          mask: lease.mask ?? '255.255.255.0',
          gateway: lease.gateway ?? '',
          dns: lease.dns ?? '',
        },
      });
    }
  };

  const runHostCmdString = (rawCommand: string) => {
    const trimmed = rawCommand.trim();
    if (!trimmed || !node.host) return;
    const res = executeHostCommand(node, trimmed, topology);
    if (res.clearScreen) {
      onUpdateNode({
        ...node,
        host: { ...node.host, cmdHistory: [] },
      });
      setCmdInput('');
      setCmdHistIdx(-1);
      return;
    }
    if (res.traceEvents && res.traceEvents.length > 0) {
      onEmitEvents(res.traceEvents, `${node.name}: ${trimmed}`);
    }
    onUpdateNode({
      ...node,
      host: {
        ...node.host,
        ...(res.updatedHost ?? {}),
        cmdHistory: [...node.host.cmdHistory, { command: trimmed, output: res.output }],
      },
    });
    if (res.sshTargetId) {
      setSshSessionNodeId(res.sshTargetId);
      setDesktopApp('ssh');
    }
    setCmdInput('');
    setCmdHistIdx(-1);
  };

  const handleSshConnect = () => {
    const check = findReachableCliTarget(node, remoteHost, topology);
    if (!check.ok) {
      setRemoteError(check.error);
      return;
    }
    setRemoteError('');
    setSshSessionNodeId(check.target.id);
  };

  const handleBrowserGo = () => {
    const hostPart = browserUrl.replace(/^https?:\/\//i, '').split('/')[0].trim().toLowerCase();
    let targetServer: PtNode | undefined = topology.nodes.find((n) => n.host?.ip === hostPart && n.services?.httpEnabled);
    if (!targetServer) {
      for (const n of topology.nodes) {
        if (n.services?.dnsEnabled) {
          const rec = n.services.dnsRecords.find((r) => r.domain.toLowerCase() === hostPart);
          if (rec) {
            targetServer = topology.nodes.find((s) => s.host?.ip === rec.ip && s.services?.httpEnabled);
            break;
          }
        }
      }
    }
    if (!targetServer || !targetServer.services) {
      setBrowserResult({
        status: '404 Host Name Unresolved',
        title: 'Server Not Found',
        body: `Could not reach ${hostPart}. Verify Server-PT IP, HTTP/DNS service, and cables.`,
      });
      return;
    }
    const trace = simulatePduTrace(topology, node.id, targetServer.id, 'HTTP');
    onEmitEvents(trace.events, trace.summary);
    if (!trace.success) {
      setBrowserResult({ status: 'Request Timed Out', title: 'Connection Failed', body: trace.summary });
      return;
    }
    setBrowserResult({
      status: '200 OK',
      title: targetServer.services.httpTitle,
      body: targetServer.services.httpBody,
    });
  };

  const renderCliPane = (target: PtNode, isOther: boolean) => {
    if (!target.powerOn) {
      return (
        <div className="p-6 text-xs text-[#92400E] bg-[#FFFBEB] border-t border-[#FCD34D] font-mono">
          Device {target.name} is powered OFF. Switch to the Physical tab to turn power ON.
        </div>
      );
    }
    if (!target.cli) return null;
    const cli = target.cli;

    return (
      <div className="flex flex-col h-[430px] bg-[#161A17]">
        {/* Quick IOS command bar */}
        <div className="px-3.5 py-2 bg-[#1E231F] border-b border-white/[0.08] flex items-center gap-1.5 overflow-x-auto">
          <span className="text-[10px] font-medium text-[#9BA39D] shrink-0 mr-1">Quick CLI:</span>
          {QUICK_IOS_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => handleRunIos(target, cmd, isOther)}
              className="shrink-0 px-2 py-0.5 rounded bg-white/[0.07] hover:bg-[#0C6E52] text-[11px] font-mono text-[#E7ECE8] transition-colors"
            >
              {cmd}
            </button>
          ))}
        </div>

        <div className="flex-1 p-4 font-mono text-xs leading-relaxed overflow-y-auto space-y-2">
          <div className="text-[#9BA39D]">
            Cisco IOS XE Console ({target.name}) · Press Tab to complete, ? for context help, Up/Down for history.
          </div>
          {cli.transcript.map((line, i) => (
            <div key={i} className="space-y-0.5">
              <div>
                <span className="text-[#9BA39D]">{line.prompt}</span> {highlightIos(line.command)}
              </div>
              {line.output && (
                <pre className={`whitespace-pre-wrap font-mono text-xs ${line.isError ? 'text-[#FCA5A5]' : 'text-[#DCE3DE]'}`}>
                  {line.output}
                </pre>
              )}
            </div>
          ))}
          <div ref={cliEndRef} />
        </div>

        <div className="px-4 py-2.5 bg-[#1D221E] border-t border-white/[0.1] flex items-center gap-2 font-mono text-xs focus-within:ring-2 focus-within:ring-[#10B981] focus-within:ring-inset">
          <span className="text-[#6EE7B7] font-semibold shrink-0">{getCliPrompt(cli)}</span>
          <input
            type="text"
            aria-label={`CLI input for ${target.name}`}
            value={cliInput}
            onChange={(e) => setCliInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleRunIos(target, cliInput, isOther);
              } else if (e.key === 'Tab') {
                e.preventDefault();
                setCliInput(tabCompleteCommand(cli, cliInput));
              } else if (e.key === 'ArrowUp' && cli.history.length > 0) {
                e.preventDefault();
                const idx = cliHistIdx === -1 ? cli.history.length - 1 : Math.max(0, cliHistIdx - 1);
                setCliHistIdx(idx);
                setCliInput(cli.history[idx]);
              } else if (e.key === 'ArrowDown' && cliHistIdx !== -1) {
                e.preventDefault();
                if (cliHistIdx >= cli.history.length - 1) {
                  setCliHistIdx(-1);
                  setCliInput('');
                } else {
                  const idx = cliHistIdx + 1;
                  setCliHistIdx(idx);
                  setCliInput(cli.history[idx]);
                }
              }
            }}
            placeholder="Enter Cisco IOS command (e.g. enable, conf t, show ip int brief)..."
            autoComplete="off"
            spellCheck={false}
            autoFocus
            className="flex-1 bg-transparent text-[#F3F5F3] placeholder:text-[#848E87] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const out = runIosOnPtNode(target, 'show running-config', topology.nodes).output;
              navigator.clipboard?.writeText(out).catch(() => {});
              setCopiedCfg(true);
              setTimeout(() => setCopiedCfg(false), 1400);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] text-[11px] bg-white/[0.08] hover:bg-white/[0.14] text-[#E7ECE8] border border-white/[0.12]"
          >
            {copiedCfg ? <Check className="w-3 h-3 text-[#4ADE80]" /> : <Copy className="w-3 h-3" />}
            {copiedCfg ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161A17]/15 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`${node.name} device inspector`}
      onClick={onClose}
    >
      <div
        className="studio-panel-elevated rounded-[18px] w-full max-w-3xl overflow-hidden bg-white shadow-2xl"
        style={{ transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0)` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Light Packet Tracer Window Title Bar (draggable 1:1) */}
        <div
          onPointerDown={handleTitleBarPointerDown}
          title="Drag title bar to move window"
          className={`px-5 py-3.5 bg-[#F7F7F3] border-b border-[#161A17]/[0.1] flex flex-wrap items-center justify-between gap-3 select-none ${
            draggingWindow ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <GripHorizontal className="w-4 h-4 text-[#8E9690] shrink-0 hidden sm:block" aria-hidden="true" />
            <CiscoDeviceArtwork modelId={node.modelId} powerOn={node.powerOn} size="sm" />
            <div className="min-w-0">
              <div className="font-display font-semibold text-sm text-[#161A17] truncate flex items-center gap-2">
                <span>{node.name}</span>
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${node.powerOn ? 'bg-[#16A34A]' : 'bg-[#DC2626]'}`}
                  title={node.powerOn ? 'Power ON' : 'Power OFF'}
                />
              </div>
              <div className="text-xs text-[#5F6862] truncate">
                {spec.displayName} · OSI Layer {spec.osiLayer}
                {node.host?.ip ? ` · ${node.host.ip}` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onSwitchNode && topology.nodes.length > 1 && (
              <select
                aria-label="Switch open device window"
                value={node.id}
                onChange={(e) => onSwitchNode(e.target.value)}
                className="px-2.5 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.14] text-xs font-medium text-[#161A17] max-w-[155px]"
              >
                {topology.nodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    Switch to: {n.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close device window"
              className="p-1.5 rounded-lg text-[#5F6862] hover:text-[#161A17] hover:bg-[#161A17]/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Packet Tracer Window Tabs */}
        <div className="px-5 pt-3 bg-[#EFEFEA]/70 border-b border-[#161A17]/[0.09] flex items-center gap-5 text-xs overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-2.5 border-b-2 shrink-0 transition-colors ${
                tab === t.id
                  ? 'border-[#0C6E52] text-[#084D38] font-semibold'
                  : 'border-transparent text-[#5F6862] hover:text-[#161A17]'
              }`}
            >
              <span className="nav-stable" data-label={t.label}>
                {t.label}
              </span>
            </button>
          ))}
        </div>

        {/* Tab 1: Physical Chassis */}
        {tab === 'physical' && (
          <div className="p-5 space-y-5 max-h-[68vh] overflow-y-auto bg-white">
            <div className="rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-mono text-xs font-semibold text-[#161A17]">{spec.displayName} Chassis</div>
                  <div className="text-xs text-[#5F6862] mt-0.5 max-w-[54ch]">
                    <InlineGlossaryText text={spec.description} />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPowerNotice('');
                    onUpdateNode({ ...node, powerOn: !node.powerOn });
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] text-xs font-semibold border transition-colors ${
                    node.powerOn
                      ? 'bg-[#ECFDF3] border-[#86EFAC] text-[#166534]'
                      : 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  Power: {node.powerOn ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Realistic Brushed-Metal Hardware Front Faceplate */}
              <div className="pt-3 border-t border-[#161A17]/[0.09]">
                <PhysicalChassisFaceplate node={node} topology={topology} />
              </div>
            </div>

            {spec.moduleSlots.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#161A17]">Expansion module slots (power OFF to swap)</div>
                {powerNotice && (
                  <div className="p-3 rounded-[9px] bg-[#FFFBEB] border border-[#FCD34D] border-l-2 border-l-[#D97706] text-xs text-[#92400E]">
                    {powerNotice}
                  </div>
                )}
                <div className="grid sm:grid-cols-2 gap-3">
                  {spec.moduleSlots.map((slot) => (
                    <div key={slot} className="p-3.5 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.09] space-y-2">
                      <div className="text-xs font-medium text-[#161A17]">{slot}</div>
                      <select
                        aria-label={`Module for ${slot}`}
                        value={node.installedModules[slot] ?? ''}
                        onChange={(e) => handleModuleToggle(slot, e.target.value || null)}
                        className="w-full px-3 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.15] text-xs text-[#161A17]"
                      >
                        <option value="">Empty Slot Cover</option>
                        {spec.availableModules.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Config GUI */}
        {tab === 'config' && (
          <div className="p-5 space-y-5 max-h-[68vh] overflow-y-auto bg-white">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pt-dev-name" className="block text-xs font-medium text-[#434B46] mb-1.5">
                  Display Name / Hostname
                </label>
                <input
                  id="pt-dev-name"
                  type="text"
                  value={node.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdateNode({
                      ...node,
                      name: val,
                      cli: node.cli ? { ...node.cli, config: { ...node.cli.config, hostname: val || node.name } } : undefined,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.15] text-xs text-[#161A17]"
                />
              </div>
              {node.host && (
                <div>
                  <label htmlFor="pt-dev-gw" className="block text-xs font-medium text-[#434B46] mb-1.5">
                    Default Gateway
                  </label>
                  <input
                    id="pt-dev-gw"
                    type="text"
                    value={node.host.gateway}
                    onChange={(e) =>
                      onUpdateNode({ ...node, host: { ...node.host!, gateway: e.target.value } })
                    }
                    placeholder="192.168.1.1"
                    className="w-full px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.15] font-mono text-xs text-[#161A17] tabular-data"
                  />
                </div>
              )}
            </div>

            {node.host && (
              <div className="rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.09] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#5F6862]">Hardware MAC Address</span>
                <span className="font-mono font-medium text-[#161A17] tabular-data">{node.host.mac}</span>
              </div>
            )}

            {node.cli && (
              <div className="space-y-2.5 pt-2 border-t border-[#161A17]/[0.09]">
                <div className="text-xs font-semibold text-[#161A17]">Interfaces quick config</div>
                <div className="divide-y divide-[#161A17]/[0.08] border-t border-[#161A17]/[0.08]">
                  {Object.values(node.cli.config.interfaces).map((iface) => (
                    <div key={iface.name} className="py-2.5 grid sm:grid-cols-12 gap-2 items-center text-xs">
                      <span className="sm:col-span-4 font-mono font-medium text-[#161A17]">{iface.name}</span>
                      <input
                        type="text"
                        aria-label={`${iface.name} IP address`}
                        value={iface.ip ?? ''}
                        placeholder="IP address"
                        onChange={(e) => {
                          const nextIfs = {
                            ...node.cli!.config.interfaces,
                            [iface.name]: { ...iface, ip: e.target.value || null, mask: iface.mask ?? '255.255.255.0' },
                          };
                          onUpdateNode({ ...node, cli: { ...node.cli!, config: { ...node.cli!.config, interfaces: nextIfs } } });
                        }}
                        className="sm:col-span-4 px-2.5 py-1.5 rounded-[8px] bg-[#F7F7F3] border border-[#161A17]/[0.14] font-mono text-xs text-[#161A17] tabular-data"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextIfs = {
                            ...node.cli!.config.interfaces,
                            [iface.name]: { ...iface, shutdown: !iface.shutdown },
                          };
                          onUpdateNode({ ...node, cli: { ...node.cli!, config: { ...node.cli!.config, interfaces: nextIfs } } });
                        }}
                        className={`sm:col-span-4 px-2.5 py-1.5 rounded-[8px] font-medium border transition-colors ${
                          iface.shutdown
                            ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                            : 'bg-[#ECFDF3] border-[#86EFAC] text-[#166534]'
                        }`}
                      >
                        Port Status: {iface.shutdown ? 'OFF (shutdown)' : 'ON (up)'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Cisco IOS CLI */}
        {tab === 'cli' && renderCliPane(node, false)}

        {/* Tab 4: End Device Desktop (Authentic 7-App Packet Tracer Launcher) */}
        {tab === 'desktop' && node.host && (
          <div className="p-5 min-h-[410px] max-h-[68vh] overflow-y-auto bg-white">
            {!node.powerOn ? (
              <div className="p-5 rounded-[12px] bg-[#FFFBEB] border border-[#FCD34D] text-xs text-[#92400E]">
                {node.name} is powered OFF. Open the Physical tab and press Power ON to boot the Desktop OS.
              </div>
            ) : desktopApp === 'home' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F6862]">
                  <span>Choose a Packet Tracer Desktop utility on {node.name}</span>
                  <span className="font-mono tabular-data text-[#161A17]">
                    {node.host.ip ? `${node.host.ip} / ${node.host.mask}` : 'No IPv4 configured'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    {
                      id: 'ipconfig' as const,
                      label: 'IP Configuration',
                      desc: 'Static IPv4 or live DHCP lease',
                      icon: Network,
                    },
                    {
                      id: 'cmd' as const,
                      label: 'Command Prompt',
                      desc: 'ipconfig, ping, tracert, arp, ssh',
                      icon: Terminal,
                    },
                    {
                      id: 'terminal' as const,
                      label: 'Terminal (RS-232)',
                      desc: consoleTarget ? `Connected to ${consoleTarget.name}` : 'Serial 9600 Console access',
                      icon: Cable,
                    },
                    {
                      id: 'browser' as const,
                      label: 'Web Browser',
                      desc: 'HTTP and DNS client to Server-PT',
                      icon: Globe,
                    },
                    {
                      id: 'ssh' as const,
                      label: 'Telnet / SSH Client',
                      desc: 'Remote IOS CLI over the LAN/WAN',
                      icon: KeyRound,
                    },
                    {
                      id: 'editor' as const,
                      label: 'Text Editor',
                      desc: 'Draft and save lab notes or configs',
                      icon: FileText,
                    },
                    {
                      id: 'wireless' as const,
                      label: 'PC Wireless',
                      desc: node.host.ssid ? `Joined ${node.host.ssid}` : 'Scan AP-PT & WRT300N Wi-Fi',
                      icon: Wifi,
                    },
                  ].map((app) => {
                    const Icon = app.icon;
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => {
                          setTerminalReady(false);
                          setDesktopApp(app.id);
                        }}
                        className="rounded-[12px] p-4 bg-[#F7F7F3] border border-[#161A17]/[0.1] text-left hover:border-[#0C6E52] hover:bg-[#E7F5EF]/50 transition-colors space-y-2 group"
                      >
                        <div className="w-9 h-9 rounded-[9px] bg-white border border-[#161A17]/[0.1] flex items-center justify-center text-[#0C6E52] group-hover:bg-[#0C6E52] group-hover:text-white transition-colors">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-[#161A17]">{app.label}</div>
                          <div className="text-xs text-[#5F6862] mt-0.5 leading-snug">{app.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#161A17]/[0.08]">
                  <button
                    type="button"
                    onClick={() => {
                      setDesktopApp('home');
                      setSshSessionNodeId(null);
                      setRemoteError('');
                    }}
                    className="link-quiet text-xs font-semibold text-[#0C6E52]"
                  >
                    ← Back to Desktop apps
                  </button>
                  <span className="text-xs font-medium text-[#5F6862] capitalize">{desktopApp}</span>
                </div>

                {/* Desktop App 1: IP Configuration */}
                {desktopApp === 'ipconfig' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDhcpRequest}
                        className={`px-3.5 py-1.5 rounded-[8px] text-xs font-semibold border transition-colors ${
                          node.host.ipMode === 'dhcp'
                            ? 'bg-[#0C6E52] border-[#0C6E52] text-white'
                            : 'bg-[#F7F7F3] border-[#161A17]/[0.15] text-[#161A17] hover:border-[#0C6E52]'
                        }`}
                      >
                        DHCP (Auto Request)
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateNode({ ...node, host: { ...node.host!, ipMode: 'static' } })}
                        className={`px-3.5 py-1.5 rounded-[8px] text-xs font-semibold border transition-colors ${
                          node.host.ipMode === 'static'
                            ? 'bg-[#161A17] border-[#161A17] text-white'
                            : 'bg-[#F7F7F3] border-[#161A17]/[0.15] text-[#161A17]'
                        }`}
                      >
                        Static
                      </button>
                    </div>

                    {dhcpMsg && (
                      <div
                        className={`p-3 rounded-[9px] border text-xs ${
                          dhcpMsg.includes('successful')
                            ? 'bg-[#ECFDF3] border-[#86EFAC] text-[#166534]'
                            : 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                        }`}
                      >
                        {dhcpMsg}
                      </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-3.5">
                      {(
                        [
                          ['IPv4 Address', 'ip', '192.168.1.10'],
                          ['Subnet Mask', 'mask', '255.255.255.0'],
                          ['Default Gateway', 'gateway', '192.168.1.1'],
                          ['DNS Server', 'dns', '192.168.1.10'],
                        ] as const
                      ).map(([lbl, key, ph]) => (
                        <div key={key}>
                          <label className="block text-xs font-medium text-[#434B46] mb-1">{lbl}</label>
                          <input
                            type="text"
                            value={node.host![key]}
                            placeholder={ph}
                            onChange={(e) =>
                              onUpdateNode({
                                ...node,
                                host: { ...node.host!, ipMode: 'static', [key]: e.target.value },
                              })
                            }
                            className="w-full px-3 py-2 rounded-[9px] bg-[#F7F7F3] border border-[#161A17]/[0.15] font-mono text-xs text-[#161A17] tabular-data"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Desktop App 2: Command Prompt */}
                {desktopApp === 'cmd' && (
                  <div className="rounded-[12px] bg-[#161A17] border border-[#161A17]/20 overflow-hidden flex flex-col h-[360px]">
                    <div className="px-3.5 py-2 bg-[#1E231F] border-b border-white/[0.08] flex items-center gap-1.5 overflow-x-auto">
                      <span className="text-[10px] text-[#9BA39D] shrink-0 mr-1">Try:</span>
                      {[
                        'ipconfig /all',
                        `ping ${samplePeerIp}`,
                        `tracert ${samplePeerIp}`,
                        'arp -a',
                        'nslookup corp.local',
                        'ipconfig /renew',
                        'cls',
                      ].map((cmd) => (
                        <button
                          key={cmd}
                          type="button"
                          onClick={() => runHostCmdString(cmd)}
                          className="shrink-0 px-2 py-0.5 rounded bg-white/[0.08] hover:bg-[#0C6E52] font-mono text-[11px] text-[#E7ECE8] transition-colors"
                        >
                          {cmd}
                        </button>
                      ))}
                    </div>

                    <div className="flex-1 p-4 font-mono text-xs overflow-y-auto space-y-2.5">
                      <div className="text-[#9BA39D]">
                        Cisco Packet Tracer PC Command Line 1.0 ({node.name}) — Type help, ipconfig /all, ping, tracert, arp -a, nslookup, or ssh.
                      </div>
                      {node.host.cmdHistory.map((h, i) => (
                        <div key={i} className="space-y-1">
                          <div>
                            <span className="text-[#6EE7B7]">C:\&gt;</span>{' '}
                            <span className="text-[#F3F5F3]">{h.command}</span>
                          </div>
                          <pre className="whitespace-pre-wrap text-[#DCE3DE]">{h.output}</pre>
                        </div>
                      ))}
                      <div ref={cmdEndRef} />
                    </div>

                    <div className="px-4 py-2.5 bg-[#1D221E] border-t border-white/[0.1] flex items-center gap-2 font-mono text-xs focus-within:ring-2 focus-within:ring-[#10B981] focus-within:ring-inset">
                      <span className="text-[#6EE7B7] font-semibold">C:\&gt;</span>
                      <input
                        type="text"
                        aria-label={`Command Prompt on ${node.name}`}
                        value={cmdInput}
                        onChange={(e) => setCmdInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            runHostCmdString(cmdInput);
                          } else if (e.key === 'ArrowUp' && node.host!.cmdHistory.length > 0) {
                            e.preventDefault();
                            const hist = node.host!.cmdHistory;
                            const idx = cmdHistIdx === -1 ? hist.length - 1 : Math.max(0, cmdHistIdx - 1);
                            setCmdHistIdx(idx);
                            setCmdInput(hist[idx].command);
                          } else if (e.key === 'ArrowDown' && cmdHistIdx !== -1) {
                            e.preventDefault();
                            const hist = node.host!.cmdHistory;
                            if (cmdHistIdx >= hist.length - 1) {
                              setCmdHistIdx(-1);
                              setCmdInput('');
                            } else {
                              const idx = cmdHistIdx + 1;
                              setCmdHistIdx(idx);
                              setCmdInput(hist[idx].command);
                            }
                          }
                        }}
                        placeholder={`ping ${samplePeerIp}`}
                        autoFocus
                        spellCheck={false}
                        className="flex-1 bg-transparent text-[#F3F5F3] placeholder:text-[#848E87] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {/* Desktop App 3: RS-232 Console Terminal */}
                {desktopApp === 'terminal' && (
                  <div className="rounded-[12px] border border-[#161A17]/[0.12] overflow-hidden">
                    {!terminalReady ? (
                      <div className="p-5 bg-[#F7F7F3] space-y-4">
                        <div>
                          <div className="font-display font-semibold text-sm text-[#161A17]">
                            Terminal Configuration (RS-232 Serial)
                          </div>
                          <p className="text-xs text-[#5F6862] mt-0.5">
                            Standard Cisco IOS console port defaults are 9600-8-N-1.
                          </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <label className="block text-[#434B46] mb-1">Bits Per Second</label>
                            <select
                              value={baudRate}
                              onChange={(e) => setBaudRate(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.15] font-mono text-[#161A17]"
                            >
                              <option value="9600">9600 (Cisco default)</option>
                              <option value="19200">19200</option>
                              <option value="38400">38400</option>
                              <option value="115200">115200</option>
                            </select>
                          </div>
                          <div>
                            <div className="text-[#434B46] mb-1">Data Bits</div>
                            <div className="px-2.5 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.1] font-mono text-[#161A17]">
                              8
                            </div>
                          </div>
                          <div>
                            <div className="text-[#434B46] mb-1">Parity / Stop / Flow</div>
                            <div className="px-2.5 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.1] font-mono text-[#161A17]">
                              None / 1 / None
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => setTerminalReady(true)}
                            className="cta-primary px-4 py-2 rounded-[9px] text-xs font-semibold"
                          >
                            OK — Open Terminal Session
                          </button>
                          <span className="text-xs text-[#5F6862]">
                            {consoleTarget
                              ? `Console cable detected → ${consoleTarget.name}`
                              : 'No Console cable plugged into RS-232 yet'}
                          </span>
                        </div>
                      </div>
                    ) : consoleTarget ? (
                      <>
                        <div className="px-4 py-2 bg-[#ECFDF3] border-b border-[#86EFAC] text-xs font-medium text-[#166534] flex items-center justify-between">
                          <span>RS-232 Console ({baudRate} 8-N-1) → {consoleTarget.name}</span>
                          <button
                            type="button"
                            onClick={() => setTerminalReady(false)}
                            className="text-[#084D38] hover:underline"
                          >
                            Serial settings
                          </button>
                        </div>
                        {renderCliPane(consoleTarget, true)}
                      </>
                    ) : (
                      <div className="p-6 bg-[#F7F7F3] space-y-4">
                        <div className="space-y-1">
                          <div className="font-semibold text-sm text-[#161A17]">No Console Cable Detected</div>
                          <p className="text-xs text-[#5F6862] max-w-[58ch] leading-relaxed">
                            Select the Console rollover cable from Connections on the workspace and connect {node.name} RS-232
                            to a Router or Switch Console port.
                          </p>
                        </div>

                        {onAttachConsoleCable && cliCandidates.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-[#161A17]/[0.09]">
                            <div className="text-xs font-medium text-[#161A17]">
                              Or plug a Console cable into an available device now:
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {cliCandidates.map((cand) => (
                                <button
                                  key={cand.id}
                                  type="button"
                                  onClick={() => onAttachConsoleCable(node.id, cand.id)}
                                  className="cta-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] text-xs font-semibold"
                                >
                                  <Cable className="w-3.5 h-3.5" />
                                  Connect Console → {cand.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Desktop App 4: Web Browser */}
                {desktopApp === 'browser' && (
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        aria-label="Web Browser URL"
                        value={browserUrl}
                        onChange={(e) => setBrowserUrl(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleBrowserGo();
                        }}
                        className="flex-1 px-3 py-2 rounded-[9px] bg-[#F7F7F3] border border-[#161A17]/[0.15] font-mono text-xs text-[#161A17]"
                      />
                      <button
                        type="button"
                        onClick={handleBrowserGo}
                        className="cta-primary px-4 py-2 rounded-[9px] text-xs font-semibold"
                      >
                        Go
                      </button>
                      <button
                        type="button"
                        onClick={handleBrowserGo}
                        aria-label="Refresh page"
                        className="btn-surface p-2 rounded-[9px]"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] p-5 min-h-[210px] space-y-2">
                      {browserResult ? (
                        <>
                          <div className="font-mono text-[11px] font-semibold text-[#0C6E52]">{browserResult.status}</div>
                          <h3 className="font-display text-lg font-semibold text-[#161A17]">{browserResult.title}</h3>
                          <p className="text-sm text-[#434B46] leading-relaxed max-w-[58ch]">{browserResult.body}</p>
                        </>
                      ) : (
                        <div className="text-xs text-[#5F6862]">
                          Enter a Server-PT IP address or DNS domain (such as <code className="font-mono">http://corp.local</code>) and click Go.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Desktop App 5: Telnet / SSH Client */}
                {desktopApp === 'ssh' && (
                  <div className="space-y-4">
                    {sshTargetNode ? (
                      <div className="rounded-[12px] border border-[#161A17]/[0.12] overflow-hidden">
                        <div className="px-4 py-2 bg-[#ECFDF3] border-b border-[#86EFAC] text-xs font-medium text-[#166534] flex items-center justify-between">
                          <span>
                            {remoteProto} Session ({remoteUser}@{sshTargetNode.name})
                          </span>
                          <button
                            type="button"
                            onClick={() => setSshSessionNodeId(null)}
                            className="text-[#991B1B] hover:underline font-medium"
                          >
                            Disconnect
                          </button>
                        </div>
                        {renderCliPane(sshTargetNode, true)}
                      </div>
                    ) : (
                      <div className="p-5 rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] space-y-4">
                        <div className="flex items-center gap-2">
                          {(['SSH', 'Telnet'] as const).map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setRemoteProto(p)}
                              className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold border ${
                                remoteProto === p
                                  ? 'bg-[#161A17] border-[#161A17] text-white'
                                  : 'bg-white border-[#161A17]/[0.14] text-[#434B46]'
                              }`}
                            >
                              {p}
                            </button>
                          ))}
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="block text-[#434B46] mb-1">Host Name or IP Address</label>
                            <input
                              type="text"
                              value={remoteHost}
                              onChange={(e) => setRemoteHost(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSshConnect();
                              }}
                              placeholder={cliCandidates[0]?.name ?? '192.168.10.1'}
                              className="w-full px-3 py-2 rounded-[8px] bg-white border border-[#161A17]/[0.15] font-mono text-[#161A17]"
                            />
                          </div>
                          <div>
                            <label className="block text-[#434B46] mb-1">Username</label>
                            <input
                              type="text"
                              value={remoteUser}
                              onChange={(e) => setRemoteUser(e.target.value)}
                              className="w-full px-3 py-2 rounded-[8px] bg-white border border-[#161A17]/[0.15] font-mono text-[#161A17]"
                            />
                          </div>
                        </div>

                        {cliCandidates.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="text-[#5F6862]">Detected CLI hosts:</span>
                            {cliCandidates.map((c) => {
                              const ip = Object.values(c.cli!.config.interfaces).find((i) => i.ip && !i.shutdown)?.ip;
                              const val = ip || c.name;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => setRemoteHost(val)}
                                  className="px-2.5 py-1 rounded-[7px] bg-white border border-[#161A17]/[0.14] hover:border-[#0C6E52] font-mono text-[11px] text-[#161A17]"
                                >
                                  {c.name}
                                  {ip ? ` (${ip})` : ''}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {remoteError && (
                          <div className="p-3 rounded-[8px] bg-[#FEF2F2] border border-[#FCA5A5] text-xs text-[#991B1B]">
                            {remoteError}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleSshConnect}
                          className="cta-primary px-4 py-2 rounded-[9px] text-xs font-semibold"
                        >
                          Connect via {remoteProto}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Desktop App 6: Text Editor */}
                {desktopApp === 'editor' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-[#5F6862]">
                      <span className="font-mono text-[#161A17]">startup-notes.txt</span>
                      <span>Saved automatically to {node.name}</span>
                    </div>
                    <textarea
                      aria-label={`${node.name} text editor`}
                      rows={11}
                      value={node.host.notes ?? ''}
                      onChange={(e) =>
                        onUpdateNode({
                          ...node,
                          host: { ...node.host!, notes: e.target.value },
                        })
                      }
                      className="w-full p-3.5 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.15] font-mono text-xs text-[#161A17] leading-relaxed"
                    />
                  </div>
                )}

                {/* Desktop App 7: PC Wireless */}
                {desktopApp === 'wireless' && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Radio className="w-5 h-5 text-[#0C6E52]" />
                        <div>
                          <div className="text-xs font-semibold text-[#161A17]">
                            {node.host.ssid ? `Associated with ${node.host.ssid}` : 'Not associated to an 802.11 WLAN'}
                          </div>
                          <div className="text-[11px] text-[#5F6862]">
                            {node.ports.some((p) => p.media === 'wireless')
                              ? 'Wireless0 802.11n adapter active'
                              : 'Install WMP300N in Physical tab to add a Wi-Fi card'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {wirelessAps.length === 0 ? (
                      <div className="text-xs text-[#5F6862]">
                        No active AP-PT, LAP-PT, or WRT300N found on the canvas. Drop a Wireless device from the bottom tray to broadcast an SSID.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#161A17]/[0.08] border border-[#161A17]/[0.1] rounded-[12px] overflow-hidden">
                        {wirelessAps.map((ap) => {
                          const ssid = ap.wirelessConfig?.ssid ?? 'Campus-WLAN';
                          const joined = node.host?.ssid === ssid;
                          return (
                            <div key={ap.id} className="p-3.5 bg-white flex items-center justify-between gap-3 text-xs">
                              <div>
                                <div className="font-semibold text-[#161A17]">{ssid}</div>
                                <div className="text-[#5F6862]">
                                  {ap.name} · Channel {ap.wirelessConfig?.channel ?? 6} · {ap.wirelessConfig?.security ?? 'WPA2-PSK'}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateNode({
                                    ...node,
                                    host: { ...node.host!, ssid: joined ? undefined : ssid },
                                  })
                                }
                                className={
                                  joined
                                    ? 'btn-surface px-3 py-1.5 rounded-[8px] text-xs font-medium'
                                    : 'cta-primary px-3 py-1.5 rounded-[8px] text-xs font-semibold'
                                }
                              >
                                {joined ? 'Disconnect' : 'Connect'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 5: Wireless Device GUI */}
        {tab === 'gui' && node.wirelessConfig && (
          <div className="p-5 space-y-4 max-h-[68vh] overflow-y-auto bg-white">
            <div className="p-4 rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[#434B46] font-medium mb-1">Network Name (SSID)</label>
                <input
                  type="text"
                  value={node.wirelessConfig.ssid}
                  onChange={(e) =>
                    onUpdateNode({
                      ...node,
                      wirelessConfig: { ...node.wirelessConfig!, ssid: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-[8px] bg-white border border-[#161A17]/[0.15] text-[#161A17]"
                />
              </div>
              <div>
                <label className="block text-[#434B46] font-medium mb-1">Channel (2.4 GHz)</label>
                <select
                  value={node.wirelessConfig.channel}
                  onChange={(e) =>
                    onUpdateNode({
                      ...node,
                      wirelessConfig: { ...node.wirelessConfig!, channel: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3 py-2 rounded-[8px] bg-white border border-[#161A17]/[0.15] text-[#161A17]"
                >
                  {[1, 6, 11].map((ch) => (
                    <option key={ch} value={ch}>
                      Channel {ch} (non-overlapping)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#434B46] font-medium mb-1">Security Mode</label>
                <select
                  value={node.wirelessConfig.security}
                  onChange={(e) =>
                    onUpdateNode({
                      ...node,
                      wirelessConfig: {
                        ...node.wirelessConfig!,
                        security: e.target.value as 'WPA2-PSK' | 'Open',
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-[8px] bg-white border border-[#161A17]/[0.15] text-[#161A17]"
                >
                  <option value="WPA2-PSK">WPA2-Personal (AES)</option>
                  <option value="Open">Open (Unencrypted)</option>
                </select>
              </div>
              <div>
                <label className="block text-[#434B46] font-medium mb-1">WPA2 Passphrase</label>
                <input
                  type="text"
                  value={node.wirelessConfig.passphrase}
                  onChange={(e) =>
                    onUpdateNode({
                      ...node,
                      wirelessConfig: { ...node.wirelessConfig!, passphrase: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-[8px] bg-white border border-[#161A17]/[0.15] font-mono text-[#161A17]"
                />
              </div>
            </div>
          </div>
        )}

        {/* Tab 6: Server Services */}
        {tab === 'services' && node.services && (
          <div className="p-5 space-y-5 max-h-[68vh] overflow-y-auto bg-white">
            {/* DHCP Service */}
            <div className="p-4 rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-[#161A17]">DHCP Server</div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNode({
                      ...node,
                      services: { ...node.services!, dhcpEnabled: !node.services!.dhcpEnabled },
                    })
                  }
                  className={`px-3 py-1 rounded-[8px] text-xs font-semibold border ${
                    node.services.dhcpEnabled
                      ? 'bg-[#ECFDF3] border-[#86EFAC] text-[#166534]'
                      : 'bg-white border-[#161A17]/[0.15] text-[#5F6862]'
                  }`}
                >
                  {node.services.dhcpEnabled ? 'Service: ON' : 'Service: OFF'}
                </button>
              </div>
              <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="block text-[#434B46] mb-1">Start IP</label>
                  <input
                    type="text"
                    value={node.services.dhcpStartIp}
                    onChange={(e) =>
                      onUpdateNode({ ...node, services: { ...node.services!, dhcpStartIp: e.target.value } })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.15] font-mono text-[#161A17]"
                  />
                </div>
                <div>
                  <label className="block text-[#434B46] mb-1">Default Gateway</label>
                  <input
                    type="text"
                    value={node.services.dhcpGateway}
                    onChange={(e) =>
                      onUpdateNode({ ...node, services: { ...node.services!, dhcpGateway: e.target.value } })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.15] font-mono text-[#161A17]"
                  />
                </div>
                <div>
                  <label className="block text-[#434B46] mb-1">DNS Server</label>
                  <input
                    type="text"
                    value={node.services.dhcpDns}
                    onChange={(e) =>
                      onUpdateNode({ ...node, services: { ...node.services!, dhcpDns: e.target.value } })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.15] font-mono text-[#161A17]"
                  />
                </div>
              </div>
            </div>

            {/* HTTP & DNS */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#161A17]">HTTP Web Service</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNode({ ...node, services: { ...node.services!, httpEnabled: !node.services!.httpEnabled } })
                    }
                    className={`px-2.5 py-1 rounded-[7px] text-xs font-semibold border ${
                      node.services.httpEnabled
                        ? 'bg-[#ECFDF3] border-[#86EFAC] text-[#166534]'
                        : 'bg-white border-[#161A17]/[0.15] text-[#5F6862]'
                    }`}
                  >
                    {node.services.httpEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <input
                  type="text"
                  aria-label="HTTP page title"
                  value={node.services.httpTitle}
                  onChange={(e) =>
                    onUpdateNode({ ...node, services: { ...node.services!, httpTitle: e.target.value } })
                  }
                  className="w-full px-2.5 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.15] text-xs text-[#161A17]"
                />
                <textarea
                  rows={2}
                  aria-label="HTTP page body"
                  value={node.services.httpBody}
                  onChange={(e) =>
                    onUpdateNode({ ...node, services: { ...node.services!, httpBody: e.target.value } })
                  }
                  className="w-full px-2.5 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.15] text-xs text-[#161A17]"
                />
              </div>

              <div className="p-4 rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#161A17]">DNS A Records</span>
                  <span className="text-xs font-semibold text-[#166534]">ON</span>
                </div>
                <div className="space-y-1">
                  {node.services.dnsRecords.map((rec, i) => (
                    <div key={i} className="font-mono text-xs text-[#161A17] flex justify-between bg-white px-2.5 py-1.5 rounded-[7px] border border-[#161A17]/[0.08]">
                      <span>{rec.domain}</span>
                      <span className="text-[#0C6E52]">{rec.ip}</span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    placeholder="app.local"
                    value={newDnsDomain}
                    onChange={(e) => setNewDnsDomain(e.target.value)}
                    className="flex-1 min-w-0 px-2 py-1 rounded-[7px] bg-white border border-[#161A17]/[0.14] font-mono text-[11px]"
                  />
                  <input
                    type="text"
                    placeholder="10.0.0.10"
                    value={newDnsIp}
                    onChange={(e) => setNewDnsIp(e.target.value)}
                    className="w-24 px-2 py-1 rounded-[7px] bg-white border border-[#161A17]/[0.14] font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newDnsDomain.trim() || !newDnsIp.trim()) return;
                      onUpdateNode({
                        ...node,
                        services: {
                          ...node.services!,
                          dnsRecords: [
                            ...node.services!.dnsRecords,
                            { domain: newDnsDomain.trim(), ip: newDnsIp.trim() },
                          ],
                        },
                      });
                      setNewDnsDomain('');
                      setNewDnsIp('');
                    }}
                    className="cta-primary px-2.5 py-1 rounded-[7px] text-[11px] font-semibold"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            {/* Syslog */}
            <div className="p-4 rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.1] space-y-2">
              <div className="text-xs font-semibold text-[#161A17]">Syslog Daemon (UDP 514)</div>
              <div className="font-mono text-[11px] text-[#434B46] space-y-1">
                {node.services.syslogEntries.map((entry, idx) => (
                  <div key={idx}>{entry}</div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
