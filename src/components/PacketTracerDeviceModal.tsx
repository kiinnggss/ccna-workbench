import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Network,
  Power,
  Terminal,
  Wifi,
  X,
} from 'lucide-react';
import { getCliPrompt, tabCompleteCommand } from '../engine/iosEngine';
import {
  executeHostCommand,
  findConsoleTarget,
  getCatalogItem,
  requestDhcpLease,
  runIosOnPtNode,
  simulatePduTrace,
} from '../engine/packetTracerEngine';
import type { PtNode, PtSimEvent, PtTopologyState } from '../engine/packetTracerTypes';

interface PacketTracerDeviceModalProps {
  node: PtNode;
  topology: PtTopologyState;
  onUpdateNode: (updated: PtNode) => void;
  onUpdateOtherNode: (updated: PtNode) => void;
  onEmitEvents: (events: PtSimEvent[], summary: string) => void;
  onClose: () => void;
}

type DeviceTab = 'physical' | 'config' | 'cli' | 'desktop' | 'services';
type DesktopApp = 'home' | 'ipconfig' | 'cmd' | 'terminal' | 'browser' | 'arp';

function highlightIos(cmd: string) {
  return cmd.split(/(\s+)/).map((tok, i) => {
    const l = tok.toLowerCase();
    let cls = 'text-[#F4F4F6]';
    if (['enable', 'en', 'no', 'permit', 'active'].includes(l)) cls = 'text-[#86EFAC]';
    else if (['exit', 'end', 'shutdown', 'shut', 'deny'].includes(l)) cls = 'text-[#FCA5A5]';
    else if (/^\d+(\.\d+){3}$/.test(tok) || /^(gi|fa|se|lo|vl)/i.test(tok)) cls = 'text-[#7DD3FC]';
    return (
      <span key={i} className={cls}>
        {tok}
      </span>
    );
  });
}

export function PacketTracerDeviceModal({
  node,
  topology,
  onUpdateNode,
  onUpdateOtherNode,
  onEmitEvents,
  onClose,
}: PacketTracerDeviceModalProps) {
  const spec = getCatalogItem(node.modelId);
  const defaultTab: DeviceTab = spec.hasCli ? 'cli' : spec.hasDesktop ? 'desktop' : 'physical';
  const [tab, setTab] = useState<DeviceTab>(defaultTab);
  const [desktopApp, setDesktopApp] = useState<DesktopApp>('home');

  // CLI state
  const [cliInput, setCliInput] = useState('');
  const [cliHistIdx, setCliHistIdx] = useState(-1);
  const [copiedCfg, setCopiedCfg] = useState(false);
  const cliEndRef = useRef<HTMLDivElement | null>(null);

  // Desktop CMD & Browser state
  const [cmdInput, setCmdInput] = useState('');
  const [browserUrl, setBrowserUrl] = useState('http://corp.local');
  const [browserResult, setBrowserResult] = useState<{ status: string; title: string; body: string } | null>(null);
  const [dhcpMsg, setDhcpMsg] = useState<string>('');
  const [powerNotice, setPowerNotice] = useState<string>('');

  // Console terminal target (when PC/Laptop has Console cable to Router/Switch)
  const consoleTarget = spec.hasDesktop ? findConsoleTarget(node, topology) : null;

  useEffect(() => {
    cliEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [node.cli?.transcript.length, consoleTarget?.cli?.transcript.length, tab, desktopApp]);

  const tabs: { id: DeviceTab; label: string }[] = [
    { id: 'physical', label: 'Physical' },
    { id: 'config', label: 'Config' },
    ...(spec.hasCli ? [{ id: 'cli' as const, label: 'CLI' }] : []),
    ...(spec.hasDesktop ? [{ id: 'desktop' as const, label: 'Desktop' }] : []),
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

  const handleRunHostCmd = () => {
    const trimmed = cmdInput.trim();
    if (!trimmed || !node.host) return;
    const res = executeHostCommand(node, trimmed, topology);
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
    setCmdInput('');
  };

  const handleBrowserGo = () => {
    const hostPart = browserUrl.replace(/^https?:\/\//i, '').split('/')[0].trim().toLowerCase();
    // Resolve by IP or DNS record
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
      setBrowserResult({ status: '404 Host Name Unresolved', title: 'Server Not Found', body: `Could not reach ${hostPart}. Verify Server-PT IP, HTTP/DNS service, and cables.` });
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
        <div className="p-6 text-xs text-[#FDE68A] font-mono">
          Device {target.name} is powered OFF. Switch to the Physical tab to turn power ON.
        </div>
      );
    }
    if (!target.cli) return null;
    const cli = target.cli;
    return (
      <div className="flex flex-col h-[410px]">
        <div className="flex-1 bg-[#0E0E10] p-4 font-mono text-xs leading-relaxed overflow-y-auto space-y-2">
          <div className="text-[#9A9AA2]">
            Cisco IOS XE Console ({target.name}) — Press Tab to complete, ? for context help.
          </div>
          {cli.transcript.map((line, i) => (
            <div key={i} className="space-y-0.5">
              <div>
                <span className="text-[#9A9AA2]">{line.prompt}</span> {highlightIos(line.command)}
              </div>
              {line.output && (
                <pre className={`whitespace-pre-wrap font-mono text-xs ${line.isError ? 'text-[#FCA5A5]' : 'text-[#C8C8D0]'}`}>
                  {line.output}
                </pre>
              )}
            </div>
          ))}
          <div ref={cliEndRef} />
        </div>
        <div className="px-4 py-2.5 bg-[#151518] border-t border-white/[0.09] flex items-center gap-2 font-mono text-xs focus-within:ring-2 focus-within:ring-[#5B9BFF] focus-within:ring-inset">
          <span className="text-[#5B9BFF] font-semibold shrink-0">{getCliPrompt(cli)}</span>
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
            placeholder="Enter Cisco IOS command..."
            autoComplete="off"
            spellCheck={false}
            className="flex-1 bg-transparent text-[#F4F4F6] placeholder:text-[#8A8A94] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const out = runIosOnPtNode(target, 'show running-config', topology.nodes).output;
              navigator.clipboard?.writeText(out).catch(() => {});
              setCopiedCfg(true);
              setTimeout(() => setCopiedCfg(false), 1400);
            }}
            className="btn-surface inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] text-[11px]"
          >
            {copiedCfg ? <Check className="w-3 h-3 text-[#30D158]" /> : <Copy className="w-3 h-3" />}
            {copiedCfg ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${node.name} device inspector`}
      onClick={onClose}
    >
      <div
        className="studio-panel-elevated rounded-[18px] w-full max-w-3xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Window Header */}
        <div className="px-5 py-3.5 bg-[#1B1B1F] border-b border-white/[0.09] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`w-2.5 h-2.5 rounded-full ${node.powerOn ? 'bg-[#30D158]' : 'bg-[#FF453A]'}`}
              title={node.powerOn ? 'Power ON' : 'Power OFF'}
            />
            <div>
              <div className="font-display font-semibold text-sm text-[#F4F4F6]">{node.name}</div>
              <div className="text-xs text-[#9A9AA2]">
                {spec.displayName} · OSI Layer {spec.osiLayer}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close device window"
            className="p-1.5 rounded-lg text-[#9A9AA2] hover:text-[#F4F4F6] hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Packet Tracer Tabs */}
        <div className="px-5 pt-3 bg-[#161619] border-b border-white/[0.08] flex items-center gap-5 text-xs overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-2.5 border-b-2 shrink-0 transition-colors ${
                tab === t.id
                  ? 'border-[#246BFD] text-[#F4F4F6] font-semibold'
                  : 'border-transparent text-[#9A9AA2] hover:text-[#F4F4F6]'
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
          <div className="p-5 space-y-5 max-h-[65vh] overflow-y-auto">
            <div className="rounded-[12px] bg-[#0E0E10] border border-white/[0.1] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="font-mono text-xs font-semibold text-[#F4F4F6]">{spec.displayName} Chassis</div>
                  <div className="text-xs text-[#9A9AA2] mt-0.5">{spec.description}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPowerNotice('');
                    onUpdateNode({ ...node, powerOn: !node.powerOn });
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] text-xs font-semibold border transition-colors ${
                    node.powerOn
                      ? 'bg-[#30D158]/[0.14] border-[#30D158]/40 text-[#86EFAC]'
                      : 'bg-[#FF453A]/[0.14] border-[#FF453A]/40 text-[#FCA5A5]'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  Power: {node.powerOn ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Port Faceplate */}
              <div className="pt-3 border-t border-white/[0.08]">
                <div className="text-xs text-[#9A9AA2] mb-2.5">Hardware ports</div>
                <div className="flex flex-wrap gap-2">
                  {node.ports.map((p) => (
                    <div
                      key={p.name}
                      className="px-2.5 py-2 rounded-[8px] bg-[#18181C] border border-white/[0.1] text-center min-w-[74px]"
                    >
                      <div className="font-mono text-[11px] text-[#F4F4F6]">{p.shortName}</div>
                      <div className="text-[10px] text-[#9A9AA2] uppercase mt-0.5">{p.media}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {spec.moduleSlots.length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#F4F4F6]">Expansion module slots (power OFF to swap)</div>
                {powerNotice && (
                  <div className="p-3 rounded-[8px] bg-[#FFB340]/[0.1] border border-[#FFB340]/35 text-xs text-[#FDE68A]">
                    {powerNotice}
                  </div>
                )}
                <div className="grid sm:grid-cols-2 gap-3">
                  {spec.moduleSlots.map((slot) => (
                    <div key={slot} className="p-3.5 rounded-[10px] bg-[#141417] border border-white/[0.08] space-y-2">
                      <div className="text-xs font-medium text-[#D4D4D8]">{slot}</div>
                      <select
                        aria-label={`Module for ${slot}`}
                        value={node.installedModules[slot] ?? ''}
                        onChange={(e) => handleModuleToggle(slot, e.target.value || null)}
                        className="w-full px-3 py-1.5 rounded-[8px] bg-[#0E0E10] border border-white/[0.14] text-xs text-[#F4F4F6]"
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
          <div className="p-5 space-y-5 max-h-[65vh] overflow-y-auto">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pt-dev-name" className="block text-xs text-[#B4B4BC] mb-1.5">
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
                  className="w-full px-3 py-2 rounded-[10px] bg-[#111113] border border-white/[0.14] text-xs text-[#F4F4F6]"
                />
              </div>
              {node.host && (
                <div>
                  <label htmlFor="pt-dev-gw" className="block text-xs text-[#B4B4BC] mb-1.5">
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
                    className="w-full px-3 py-2 rounded-[10px] bg-[#111113] border border-white/[0.14] font-mono text-xs text-[#F4F4F6] tabular-data"
                  />
                </div>
              )}
            </div>

            {node.cli && (
              <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
                <div className="text-xs font-semibold text-[#F4F4F6]">Interfaces quick config</div>
                <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                  {Object.values(node.cli.config.interfaces).map((iface) => (
                    <div key={iface.name} className="py-2.5 grid sm:grid-cols-12 gap-2 items-center text-xs">
                      <span className="sm:col-span-4 font-mono text-[#F4F4F6]">{iface.name}</span>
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
                        className="sm:col-span-4 px-2.5 py-1.5 rounded-[7px] bg-[#111113] border border-white/[0.12] font-mono text-xs text-[#F4F4F6] tabular-data"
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
                        className={`sm:col-span-4 px-2.5 py-1.5 rounded-[7px] font-medium border ${
                          iface.shutdown
                            ? 'bg-[#FFB340]/[0.1] border-[#FFB340]/35 text-[#FDE68A]'
                            : 'bg-[#30D158]/[0.1] border-[#30D158]/35 text-[#86EFAC]'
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

        {/* Tab 4: End Device Desktop */}
        {tab === 'desktop' && node.host && (
          <div className="p-5 min-h-[380px] max-h-[65vh] overflow-y-auto">
            {desktopApp === 'home' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { id: 'ipconfig' as const, label: 'IP Configuration', desc: 'Static IPv4 or DHCP lease', icon: Network },
                  { id: 'cmd' as const, label: 'Command Prompt', desc: 'ipconfig, ping, tracert, arp', icon: Terminal },
                  { id: 'terminal' as const, label: 'Terminal (Console)', desc: consoleTarget ? `Connected to ${consoleTarget.name}` : 'Connect RS-232 Console cable', icon: Wifi },
                  { id: 'browser' as const, label: 'Web Browser', desc: 'HTTP/DNS client to Server-PT', icon: Globe },
                ].map((app) => {
                  const Icon = app.icon;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => setDesktopApp(app.id)}
                      className="studio-panel rounded-[12px] p-4 text-left hover:border-[#246BFD] transition-colors space-y-2"
                    >
                      <Icon className="w-5 h-5 text-[#5B9BFF]" />
                      <div className="text-sm font-semibold text-[#F4F4F6]">{app.label}</div>
                      <div className="text-xs text-[#9A9AA2]">{app.desc}</div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => setDesktopApp('home')}
                  className="link-quiet text-xs font-medium"
                >
                  ← Back to Desktop apps
                </button>

                {desktopApp === 'ipconfig' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDhcpRequest}
                        className={`px-3.5 py-1.5 rounded-[8px] text-xs font-semibold border ${
                          node.host.ipMode === 'dhcp'
                            ? 'bg-[#246BFD] border-[#246BFD] text-white'
                            : 'bg-[#141417] border-white/[0.14] text-[#D4D4D8]'
                        }`}
                      >
                        DHCP (Auto Request)
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateNode({ ...node, host: { ...node.host!, ipMode: 'static' } })}
                        className={`px-3.5 py-1.5 rounded-[8px] text-xs font-semibold border ${
                          node.host.ipMode === 'static'
                            ? 'bg-[#F4F4F6] border-[#F4F4F6] text-[#111113]'
                            : 'bg-[#141417] border-white/[0.14] text-[#D4D4D8]'
                        }`}
                      >
                        Static
                      </button>
                    </div>
                    {dhcpMsg && (
                      <div className="p-3 rounded-[8px] bg-[#141417] border border-white/[0.1] text-xs text-[#86EFAC]">
                        {dhcpMsg}
                      </div>
                    )}
                    <div className="grid sm:grid-cols-2 gap-3">
                      {(
                        [
                          ['IPv4 Address', 'ip', '192.168.1.10'],
                          ['Subnet Mask', 'mask', '255.255.255.0'],
                          ['Default Gateway', 'gateway', '192.168.1.1'],
                          ['DNS Server', 'dns', '192.168.1.10'],
                        ] as const
                      ).map(([lbl, key, ph]) => (
                        <div key={key}>
                          <label className="block text-xs text-[#B4B4BC] mb-1">{lbl}</label>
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
                            className="w-full px-3 py-2 rounded-[8px] bg-[#111113] border border-white/[0.14] font-mono text-xs text-[#F4F4F6] tabular-data"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {desktopApp === 'cmd' && (
                  <div className="rounded-[12px] bg-[#0E0E10] border border-white/[0.09] overflow-hidden flex flex-col h-[320px]">
                    <div className="flex-1 p-4 font-mono text-xs overflow-y-auto space-y-2.5">
                      <div className="text-[#9A9AA2]">
                        Cisco Packet Tracer PC Command Line 1.0 — Type help, ipconfig, ping &lt;ip&gt;, tracert &lt;ip&gt;, or arp -a.
                      </div>
                      {node.host.cmdHistory.map((h, i) => (
                        <div key={i} className="space-y-1">
                          <div>
                            <span className="text-[#9A9AA2]">C:\&gt;</span>{' '}
                            <span className="text-[#F4F4F6]">{h.command}</span>
                          </div>
                          <pre className="whitespace-pre-wrap text-[#C8C8D0]">{h.output}</pre>
                        </div>
                      ))}
                    </div>
                    <div className="px-4 py-2.5 bg-[#151518] border-t border-white/[0.08] flex items-center gap-2 font-mono text-xs">
                      <span className="text-[#5B9BFF]">C:\&gt;</span>
                      <input
                        type="text"
                        value={cmdInput}
                        onChange={(e) => setCmdInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRunHostCmd();
                        }}
                        placeholder="ping 192.168.1.1"
                        className="flex-1 bg-transparent text-[#F4F4F6] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {desktopApp === 'terminal' && (
                  <div className="rounded-[12px] border border-white/[0.09] overflow-hidden">
                    {consoleTarget ? (
                      <>
                        <div className="px-4 py-2 bg-[#161619] border-b border-white/[0.07] text-xs text-[#86EFAC]">
                          RS-232 Console Session (9600 8-N-1) → {consoleTarget.name}
                        </div>
                        {renderCliPane(consoleTarget, true)}
                      </>
                    ) : (
                      <div className="p-6 text-sm text-[#B4B4BC] space-y-2">
                        <div className="font-semibold text-[#F4F4F6]">No Console Cable Detected</div>
                        <p className="text-xs text-[#9A9AA2] max-w-[54ch]">
                          Select the light-blue Console cable from Connections, wire {node.name} RS-232 to a Router or
                          Switch Console port, and reopen Terminal to access its Cisco IOS CLI.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {desktopApp === 'browser' && (
                  <div className="space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={browserUrl}
                        onChange={(e) => setBrowserUrl(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleBrowserGo();
                        }}
                        className="flex-1 px-3 py-2 rounded-[8px] bg-[#111113] border border-white/[0.14] font-mono text-xs text-[#F4F4F6]"
                      />
                      <button
                        type="button"
                        onClick={handleBrowserGo}
                        className="cta-primary px-4 py-2 rounded-[8px] text-xs font-semibold"
                      >
                        Go
                      </button>
                    </div>
                    <div className="rounded-[10px] bg-[#111113] border border-white/[0.09] p-5 min-h-[180px] space-y-2">
                      {browserResult ? (
                        <>
                          <div className="font-mono text-[11px] text-[#5B9BFF]">{browserResult.status}</div>
                          <h3 className="font-display text-lg font-semibold text-[#F4F4F6]">{browserResult.title}</h3>
                          <p className="text-sm text-[#C8C8D0]">{browserResult.body}</p>
                        </>
                      ) : (
                        <div className="text-xs text-[#9A9AA2]">
                          Enter a Server-PT IP address or DNS domain (like http://corp.local) and click Go.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 5: Server Services */}
        {tab === 'services' && node.services && (
          <div className="p-5 space-y-5 max-h-[65vh] overflow-y-auto">
            {/* DHCP Service */}
            <div className="p-4 rounded-[12px] bg-[#141417] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-[#F4F4F6]">DHCP Server</div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNode({
                      ...node,
                      services: { ...node.services!, dhcpEnabled: !node.services!.dhcpEnabled },
                    })
                  }
                  className={`px-3 py-1 rounded-[7px] text-xs font-semibold border ${
                    node.services.dhcpEnabled
                      ? 'bg-[#30D158]/[0.14] border-[#30D158]/40 text-[#86EFAC]'
                      : 'bg-[#1C1C20] border-white/[0.14] text-[#9A9AA2]'
                  }`}
                >
                  {node.services.dhcpEnabled ? 'Service: ON' : 'Service: OFF'}
                </button>
              </div>
              <div className="grid sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="block text-[#9A9AA2] mb-1">Start IP</label>
                  <input
                    type="text"
                    value={node.services.dhcpStartIp}
                    onChange={(e) =>
                      onUpdateNode({ ...node, services: { ...node.services!, dhcpStartIp: e.target.value } })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[7px] bg-[#0E0E10] border border-white/[0.12] font-mono text-[#F4F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-[#9A9AA2] mb-1">Default Gateway</label>
                  <input
                    type="text"
                    value={node.services.dhcpGateway}
                    onChange={(e) =>
                      onUpdateNode({ ...node, services: { ...node.services!, dhcpGateway: e.target.value } })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[7px] bg-[#0E0E10] border border-white/[0.12] font-mono text-[#F4F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-[#9A9AA2] mb-1">DNS Server</label>
                  <input
                    type="text"
                    value={node.services.dhcpDns}
                    onChange={(e) =>
                      onUpdateNode({ ...node, services: { ...node.services!, dhcpDns: e.target.value } })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[7px] bg-[#0E0E10] border border-white/[0.12] font-mono text-[#F4F4F6]"
                  />
                </div>
              </div>
            </div>

            {/* HTTP & DNS */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-[12px] bg-[#141417] border border-white/[0.08] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#F4F4F6]">HTTP Web Service</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNode({ ...node, services: { ...node.services!, httpEnabled: !node.services!.httpEnabled } })
                    }
                    className={`px-2.5 py-1 rounded text-xs font-medium ${
                      node.services.httpEnabled ? 'bg-[#30D158]/20 text-[#86EFAC]' : 'bg-white/[0.06] text-[#9A9AA2]'
                    }`}
                  >
                    {node.services.httpEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
                <input
                  type="text"
                  value={node.services.httpTitle}
                  onChange={(e) =>
                    onUpdateNode({ ...node, services: { ...node.services!, httpTitle: e.target.value } })
                  }
                  className="w-full px-2.5 py-1.5 rounded-[7px] bg-[#0E0E10] border border-white/[0.12] text-xs text-[#F4F4F6]"
                />
              </div>

              <div className="p-4 rounded-[12px] bg-[#141417] border border-white/[0.08] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#F4F4F6]">DNS Records</span>
                  <span className="text-xs text-[#86EFAC]">ON</span>
                </div>
                {node.services.dnsRecords.map((rec, i) => (
                  <div key={i} className="font-mono text-xs text-[#D4D4D8] flex justify-between">
                    <span>{rec.domain}</span>
                    <span className="text-[#7DD3FC]">{rec.ip}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
