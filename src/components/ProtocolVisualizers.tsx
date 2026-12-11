import { useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  GitBranch,
  Layers,
  Play,
  RefreshCw,
  Route,
  ShieldAlert,
} from 'lucide-react';
import {
  calculateStpElection,
  calculateSubnet,
  DEFAULT_ACL_101,
  DEFAULT_ROUTING_TABLE,
  evaluateAclPacket,
  evaluateLpm,
  generateSubnetDrill,
  type StpSwitchInput,
} from '../engine/networkMath';
import type { VisualizerTab } from '../types';

interface ProtocolVisualizersProps {
  subnetSolved: number;
  subnetStreak: number;
  onSubnetAnswer: (correct: boolean) => void;
}

const OSI_LAYERS = [
  { num: 7, name: 'Application', pdu: 'Data', protocols: 'HTTP/S, SSH, DNS, DHCP, RESTCONF', devices: 'End Hosts, L7 Firewalls', analogy: 'The letter you write before putting it in an envelope.' },
  { num: 6, name: 'Presentation', pdu: 'Data', protocols: 'TLS/SSL, JSON, UTF-8, JPEG', devices: 'End Hosts', analogy: 'Translating and encrypting the letter into a shared language.' },
  { num: 5, name: 'Session', pdu: 'Data', protocols: 'RPC, NetBIOS, TLS Sessions', devices: 'End Hosts', analogy: 'Opening and closing the conversation window between sender and receiver.' },
  { num: 4, name: 'Transport', pdu: 'Segment / Datagram', protocols: 'TCP (Reliable), UDP (Fast)', devices: 'Hosts, Stateful Firewalls', analogy: 'Numbering pages and stamping the apartment (Port) number.' },
  { num: 3, name: 'Network', pdu: 'Packet', protocols: 'IPv4, IPv6, ICMP, OSPF', devices: 'Routers, L3 Switches', analogy: 'Writing the destination city and street (IP address) for postal routing.' },
  { num: 2, name: 'Data Link', pdu: 'Frame', protocols: 'Ethernet (802.3), 802.1Q, Wi-Fi (802.11), ARP', devices: 'Switches, NICs, APs', analogy: 'Local delivery truck moving hop-by-hop using physical MAC addresses.' },
  { num: 1, name: 'Physical', pdu: 'Bits', protocols: 'Cat6 UTP, SMF/MMF Fiber, RF Signals', devices: 'Cables, SFPs, Repeaters', analogy: 'The actual asphalt road, copper voltages, or laser pulses.' },
];

const DORA_STEPS = [
  { step: 'D', title: 'DHCP Discover', direction: 'Client → Broadcast (255.255.255.255)', l2: 'Dst MAC: FF:FF:FF:FF:FF:FF', l3: 'Src 0.0.0.0:68 → Dst 255.255.255.255:67', detail: 'Client has no IP yet and broadcasts across the local VLAN asking if any DHCP server is listening.' },
  { step: 'O', title: 'DHCP Offer', direction: 'Server → Client (Unicast/Broadcast)', l2: 'Src MAC: Server → Client MAC', l3: 'Offered IP: 192.168.10.42/24 · GW: 192.168.10.1', detail: 'DHCP server reserves an available IP from the pool and sends a proposed lease with subnet mask, gateway, and DNS.' },
  { step: 'R', title: 'DHCP Request', direction: 'Client → Broadcast (255.255.255.255)', l2: 'Dst MAC: FF:FF:FF:FF:FF:FF', l3: 'Accepting 192.168.10.42 from Server 192.168.10.1', detail: 'Client broadcasts its acceptance so the chosen server finalizes the lease and any other DHCP servers release their offers.' },
  { step: 'A', title: 'DHCP Acknowledge', direction: 'Server → Client', l2: 'Src MAC: Server → Client MAC', l3: 'Lease Active (24h) · Bound in DHCP Snooping DB', detail: 'Server commits the binding and confirms the client may now configure its NIC with 192.168.10.42/24.' },
];

const TABS: { id: VisualizerTab; label: string; icon: typeof Layers }[] = [
  { id: 'osi', label: 'OSI Stack', icon: Layers },
  { id: 'dora', label: 'DHCP DORA', icon: Activity },
  { id: 'lpm', label: 'LPM Routing', icon: Route },
  { id: 'acl', label: 'ACL Filter', icon: ShieldAlert },
  { id: 'stp', label: 'STP Guards (v1.1)', icon: GitBranch },
  { id: 'subnet', label: 'Subnetting', icon: Calculator },
];

export function ProtocolVisualizers({ subnetSolved, subnetStreak, onSubnetAnswer }: ProtocolVisualizersProps) {
  const [tab, setTab] = useState<VisualizerTab>('osi');

  // OSI state
  const [osiLayer, setOsiLayer] = useState(4);

  // DORA state
  const [doraIndex, setDoraIndex] = useState(0);

  // LPM state
  const [lpmIp, setLpmIp] = useState('10.1.5.42');
  const lpmResult = useMemo(() => evaluateLpm(lpmIp, DEFAULT_ROUTING_TABLE), [lpmIp]);

  // ACL state
  const [aclProto, setAclProto] = useState<'tcp' | 'udp' | 'icmp'>('tcp');
  const [aclSrc, setAclSrc] = useState('192.168.10.25');
  const [aclDst, setAclDst] = useState('10.20.0.10');
  const [aclPort, setAclPort] = useState('22');
  const aclResult = useMemo(
    () =>
      evaluateAclPacket(
        {
          protocol: aclProto,
          srcIp: aclSrc,
          dstIp: aclDst,
          port: aclProto === 'icmp' ? undefined : Number(aclPort) || 0,
        },
        DEFAULT_ACL_101,
      ),
    [aclProto, aclSrc, aclDst, aclPort],
  );

  // STP v1.1 state
  const [swPriorities, setSwPriorities] = useState<Record<'SW1' | 'SW2' | 'SW3', number>>({
    SW1: 4096,
    SW2: 32768,
    SW3: 32768,
  });
  const [guardSim, setGuardSim] = useState<'none' | 'bpduguard' | 'rootguard' | 'loopguard'>('none');

  const stpSwitches: StpSwitchInput[] = [
    { id: 'SW1', priority: swPriorities.SW1, mac: '0011.1111.1111' },
    { id: 'SW2', priority: swPriorities.SW2, mac: '0022.2222.2222' },
    { id: 'SW3', priority: swPriorities.SW3, mac: '0033.3333.3333' },
  ];
  const stpLinks = [
    { id: 'SW1-SW2', a: 'SW1' as const, b: 'SW2' as const, cost: 4 },
    { id: 'SW1-SW3', a: 'SW1' as const, b: 'SW3' as const, cost: 4 },
    { id: 'SW2-SW3', a: 'SW2' as const, b: 'SW3' as const, cost: 4 },
  ];
  const stpResult = useMemo(() => calculateStpElection(stpSwitches, stpLinks), [swPriorities]);

  // Subnet calculator + drill state
  const [calcIp, setCalcIp] = useState('192.168.40.130');
  const [calcPrefix, setCalcPrefix] = useState(26);
  const calcInfo = useMemo(() => calculateSubnet(calcIp, calcPrefix), [calcIp, calcPrefix]);
  const [drill, setDrill] = useState(() => generateSubnetDrill());
  const [drillInput, setDrillInput] = useState('');
  const [drillFeedback, setDrillFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const handleCheckDrill = () => {
    const ok = drillInput.trim() === drill.expectedAnswer;
    setDrillFeedback(ok ? 'correct' : 'wrong');
    onSubnetAnswer(ok);
  };

  const handleNextDrill = () => {
    setDrill(generateSubnetDrill());
    setDrillInput('');
    setDrillFeedback('idle');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <div className="font-mono text-xs uppercase tracking-widest text-[#9FB0C3]">
          Interactive Protocol Workbench
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#EDF2F7] mt-1">
          Visualizers & Math Trainers
        </h1>
      </div>

      {/* Tab Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border transition-colors ${
                active
                  ? 'bg-[#EDF2F7] text-[#0B0F14] border-[#EDF2F7] font-semibold'
                  : 'bg-[#121821] text-[#CBD5E1] border-[rgba(148,163,184,0.2)] hover:border-[#38BDF8]/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. OSI Explorer */}
      {tab === 'osi' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-2">
            {OSI_LAYERS.map((layer) => {
              const selected = layer.num === osiLayer;
              return (
                <button
                  key={layer.num}
                  type="button"
                  onClick={() => setOsiLayer(layer.num)}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-lg border text-left transition-colors ${
                    selected
                      ? 'bg-[#18212E] border-[#38BDF8] text-[#EDF2F7]'
                      : 'bg-[#121821] border-[rgba(148,163,184,0.18)] text-[#CBD5E1] hover:border-[rgba(148,163,184,0.36)]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#0B0F14] text-[#BAE6FD]">
                      L{layer.num}
                    </span>
                    <span className="font-display font-medium text-sm">{layer.name}</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#9FB0C3]">{layer.pdu}</span>
                </button>
              );
            })}
          </div>
          <div className="lg:col-span-7 hairline-panel rounded-xl p-6 space-y-5">
            {(() => {
              const active = OSI_LAYERS.find((l) => l.num === osiLayer)!;
              return (
                <>
                  <div className="flex items-center justify-between border-b border-[rgba(148,163,184,0.18)] pb-4">
                    <div>
                      <div className="font-mono text-xs text-[#38BDF8]">Layer {active.num}</div>
                      <h2 className="font-display text-2xl font-semibold text-[#EDF2F7]">{active.name} Layer</h2>
                    </div>
                    <span className="font-mono text-xs px-3 py-1 rounded bg-[#0B0F14] border border-[rgba(148,163,184,0.24)] text-[#BAE6FD]">
                      PDU: {active.pdu}
                    </span>
                  </div>
                  <div className="rounded-lg bg-[#0B0F14] border border-[rgba(148,163,184,0.18)] p-4">
                    <div className="font-mono text-[11px] uppercase text-[#9FB0C3] mb-1">Plain-English Analogy</div>
                    <p className="text-sm text-[#EDF2F7] max-w-[64ch] leading-relaxed">{active.analogy}</p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg bg-[#0B0F14] border border-[rgba(148,163,184,0.16)]">
                      <div className="font-mono text-[11px] uppercase text-[#9FB0C3]">Protocols & Standards</div>
                      <div className="font-mono text-xs text-[#EDF2F7] mt-1.5">{active.protocols}</div>
                    </div>
                    <div className="p-4 rounded-lg bg-[#0B0F14] border border-[rgba(148,163,184,0.16)]">
                      <div className="font-mono text-[11px] uppercase text-[#9FB0C3]">Hardware & Scope</div>
                      <div className="font-mono text-xs text-[#EDF2F7] mt-1.5">{active.devices}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setOsiLayer((prev) => (prev > 1 ? prev - 1 : 7))}
                      className="btn-signal inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Step Encapsulation Down (L{active.num} → L{active.num > 1 ? active.num - 1 : 7})
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* 2. DHCP DORA Visualizer */}
      {tab === 'dora' && (
        <div className="hairline-panel rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#EDF2F7]">DHCPv4 DORA Handshake</h2>
              <p className="text-sm text-[#CBD5E1] mt-1 max-w-[64ch]">
                Step through how a host obtains an IPv4 lease from a DHCP server on UDP ports 68 and 67.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDoraIndex((prev) => (prev + 1) % DORA_STEPS.length)}
              className="btn-signal inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium"
            >
              <Play className="w-3.5 h-3.5" />
              Next Step ({DORA_STEPS[(doraIndex + 1) % DORA_STEPS.length].title})
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {DORA_STEPS.map((s, idx) => {
              const active = idx === doraIndex;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setDoraIndex(idx)}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    active
                      ? 'bg-[#18212E] border-[#38BDF8]'
                      : 'bg-[#0B0F14] border-[rgba(148,163,184,0.18)] hover:border-[rgba(148,163,184,0.36)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-display text-2xl font-bold text-[#38BDF8]">{s.step}</span>
                    <span className="font-mono text-[11px] text-[#9FB0C3]">Step {idx + 1}/4</span>
                  </div>
                  <div className="font-display font-semibold text-sm text-[#EDF2F7]">{s.title}</div>
                  <div className="font-mono text-[11px] text-[#CBD5E1] mt-1">{s.direction}</div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#070A0E] border border-[rgba(148,163,184,0.2)] p-5 space-y-3">
            <div className="font-mono text-xs text-[#38BDF8]">{DORA_STEPS[doraIndex].title}</div>
            <p className="text-sm text-[#EDF2F7] max-w-[64ch] leading-relaxed">{DORA_STEPS[doraIndex].detail}</p>
            <div className="grid sm:grid-cols-2 gap-3 font-mono text-xs pt-2">
              <div className="p-3 rounded bg-[#121821] border border-[rgba(148,163,184,0.18)] text-[#EDF2F7]">
                L2: {DORA_STEPS[doraIndex].l2}
              </div>
              <div className="p-3 rounded bg-[#121821] border border-[rgba(148,163,184,0.18)] text-[#EDF2F7]">
                L3/L4: {DORA_STEPS[doraIndex].l3}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. LPM Routing Simulator */}
      {tab === 'lpm' && (
        <div className="hairline-panel rounded-xl p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#EDF2F7]">
                Longest Prefix Match (LPM) Routing Engine
              </h2>
              <p className="text-sm text-[#CBD5E1] mt-1 max-w-[64ch]">
                Notice how a /26 OSPF route (AD 110) beats a /24 Static route (AD 1) for 10.1.5.42.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                aria-label="Destination IPv4 address"
                value={lpmIp}
                onChange={(e) => setLpmIp(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.3)] font-mono text-xs text-[#EDF2F7] w-40"
                placeholder="10.1.5.42"
              />
              {['10.1.5.42', '10.1.5.120', '192.168.10.5', '8.8.8.8'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setLpmIp(preset)}
                  className="btn-ghost px-2.5 py-1.5 rounded font-mono text-[11px]"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {lpmResult ? (
            <div className="space-y-4">
              <div className="font-mono text-xs text-[#9FB0C3]">
                Destination Binary: <span className="text-[#BAE6FD]">{lpmResult.destinationBinary}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[rgba(148,163,184,0.2)] text-[#9FB0C3]">
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Prefix</th>
                      <th className="py-2 pr-3">AD / Metric</th>
                      <th className="py-2 pr-3">Next Hop</th>
                      <th className="py-2 pr-3">Match</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lpmResult.matches.map((m) => (
                      <tr
                        key={m.entry.id}
                        className={`border-b border-[rgba(148,163,184,0.12)] ${
                          m.isWinner
                            ? 'bg-[#052E16]/60 text-[#86EFAC]'
                            : m.matched
                              ? 'text-[#EDF2F7]'
                              : 'text-[#9FB0C3]'
                        }`}
                      >
                        <td className="py-2.5 pr-3 font-semibold">{m.entry.code}</td>
                        <td className="py-2.5 pr-3">
                          {m.entry.network}/{m.entry.prefix}
                        </td>
                        <td className="py-2.5 pr-3">
                          [{m.entry.ad}/{m.entry.metric}]
                        </td>
                        <td className="py-2.5 pr-3">{m.entry.nextHop}</td>
                        <td className="py-2.5 pr-3">
                          {m.isWinner
                            ? `WINNER (/${m.entry.prefix} longest)`
                            : m.matched
                              ? `Matched (/${m.entry.prefix})`
                              : 'No match'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="font-mono text-xs text-[#FCA5A5]">Enter a valid IPv4 address (e.g. 10.1.5.42).</div>
          )}
        </div>
      )}

      {/* 4. Extended ACL Packet Tester */}
      {tab === 'acl' && (
        <div className="hairline-panel rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#EDF2F7]">
              Extended ACL 101 Top-Down Packet Evaluator
            </h2>
            <p className="text-sm text-[#CBD5E1] mt-1 max-w-[64ch]">
              Test how Cisco IOS evaluates packets against sequence numbers 10 through 50, plus the implicit deny any.
            </p>
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="acl-proto" className="block font-mono text-[11px] text-[#CBD5E1] mb-1">Protocol</label>
              <select
                id="acl-proto"
                value={aclProto}
                onChange={(e) => setAclProto(e.target.value as 'tcp' | 'udp' | 'icmp')}
                className="w-full px-3 py-2 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.3)] font-mono text-xs text-[#EDF2F7]"
              >
                <option value="tcp">TCP</option>
                <option value="udp">UDP</option>
                <option value="icmp">ICMP</option>
              </select>
            </div>
            <div>
              <label htmlFor="acl-src" className="block font-mono text-[11px] text-[#CBD5E1] mb-1">Source IP</label>
              <input
                id="acl-src"
                type="text"
                value={aclSrc}
                onChange={(e) => setAclSrc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.3)] font-mono text-xs text-[#EDF2F7]"
              />
            </div>
            <div>
              <label htmlFor="acl-dst" className="block font-mono text-[11px] text-[#CBD5E1] mb-1">Destination IP</label>
              <input
                id="acl-dst"
                type="text"
                value={aclDst}
                onChange={(e) => setAclDst(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.3)] font-mono text-xs text-[#EDF2F7]"
              />
            </div>
            <div>
              <label htmlFor="acl-port" className="block font-mono text-[11px] text-[#CBD5E1] mb-1">Dest Port</label>
              <input
                id="acl-port"
                type="text"
                disabled={aclProto === 'icmp'}
                value={aclProto === 'icmp' ? 'N/A' : aclPort}
                onChange={(e) => setAclPort(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.3)] font-mono text-xs text-[#EDF2F7] disabled:opacity-60"
              />
            </div>
          </div>

          {aclResult ? (
            <div className="space-y-3">
              <div
                className={`px-4 py-3 rounded-lg border font-mono text-xs flex flex-wrap items-center justify-between gap-2 ${
                  aclResult.verdict === 'PERMIT'
                    ? 'bg-[#052E16]/70 border-[#22C55E]/45 text-[#86EFAC]'
                    : 'bg-[#450A0A]/70 border-[#EF4444]/45 text-[#FCA5A5]'
                }`}
              >
                <span className="font-semibold">VERDICT: {aclResult.verdict}</span>
                <span>
                  {aclResult.implicitDeny
                    ? 'Matched Implicit Deny Any (end of ACL)'
                    : `Matched Sequence ${aclResult.matchedSeq}`}
                </span>
              </div>

              <div className="space-y-2">
                {aclResult.steps.map((s) => (
                  <div
                    key={s.rule.seq}
                    className={`p-3 rounded-lg border font-mono text-xs ${
                      s.matched
                        ? 'bg-[#18212E] border-[#38BDF8] text-[#EDF2F7]'
                        : 'bg-[#0B0F14] border-[rgba(148,163,184,0.16)] text-[#CBD5E1]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        seq {s.rule.seq}: {s.rule.action.toUpperCase()} {s.rule.protocol} {s.rule.srcNetwork}/{s.rule.srcPrefix} →{' '}
                        {s.rule.dstNetwork}/{s.rule.dstPrefix}
                        {s.rule.port ? ` eq ${s.rule.port}` : ''}
                      </span>
                      <span className="text-[11px] text-[#9FB0C3]">{s.reason}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="font-mono text-xs text-[#FCA5A5]">Enter valid IPv4 addresses.</div>
          )}
        </div>
      )}

      {/* 5. STP / RSTP Root Bridge & v1.1 Guards */}
      {tab === 'stp' && (
        <div className="hairline-panel rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="font-mono text-[11px] uppercase text-[#38BDF8]">CCNA 200-301 v1.1 Focus</div>
              <h2 className="font-display text-xl font-semibold text-[#EDF2F7]">
                Rapid PVST+ Root Election & Guard Simulator
              </h2>
            </div>
            <div className="font-mono text-xs px-3 py-1.5 rounded bg-[#0B0F14] border border-[rgba(148,163,184,0.24)] text-[#CBD5E1]">
              Elected Root Bridge: <span className="text-[#86EFAC] font-semibold">{stpResult.rootBridgeId}</span>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {stpSwitches.map((sw) => {
              const isRoot = stpResult.rootBridgeId === sw.id;
              return (
                <div
                  key={sw.id}
                  className={`p-4 rounded-xl border ${
                    isRoot
                      ? 'bg-[#18212E] border-[#38BDF8]'
                      : 'bg-[#0B0F14] border-[rgba(148,163,184,0.18)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-semibold text-base text-[#EDF2F7]">{sw.id}</span>
                    {isRoot && (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0C4A6E]/70 text-[#BAE6FD]">
                        ROOT BRIDGE
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-[#9FB0C3] mt-1">MAC: {sw.mac}</div>
                  <div className="font-mono text-[11px] text-[#CBD5E1] mt-0.5">
                    Cost to Root: {stpResult.rootCosts[sw.id]}
                  </div>
                  <label htmlFor={`prio-${sw.id}`} className="block font-mono text-[11px] text-[#9FB0C3] mt-3 mb-1">
                    Bridge Priority
                  </label>
                  <select
                    id={`prio-${sw.id}`}
                    value={swPriorities[sw.id]}
                    onChange={(e) =>
                      setSwPriorities((prev) => ({ ...prev, [sw.id]: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#070A0E] border border-[rgba(148,163,184,0.28)] font-mono text-xs text-[#EDF2F7]"
                  >
                    {[4096, 8192, 16384, 24576, 32768, 40960].map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          {/* Link Port Roles */}
          <div className="grid md:grid-cols-3 gap-3">
            {stpLinks.map((link) => {
              const roles = stpResult.linkRoles[link.id];
              return (
                <div key={link.id} className="p-3.5 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.18)] font-mono text-xs">
                  <div className="text-[#9FB0C3] mb-1.5">Link {link.id} (Cost {link.cost})</div>
                  <div className="flex justify-between">
                    <span className="text-[#CBD5E1]">{link.a}:</span>
                    <span className={roles.roleA.includes('Blocking') ? 'text-[#FDE68A]' : 'text-[#86EFAC]'}>
                      {roles.roleA}
                    </span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-[#CBD5E1]">{link.b}:</span>
                    <span className={roles.roleB.includes('Blocking') ? 'text-[#FDE68A]' : 'text-[#86EFAC]'}>
                      {roles.roleB}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* v1.1 Guard Event Simulator */}
          <div className="pt-2 border-t border-[rgba(148,163,184,0.16)] space-y-3">
            <div className="font-mono text-xs text-[#BAE6FD]">Simulate v1.1 STP Guard Triggers</div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'bpduguard', label: 'Rogue Switch on PortFast (BPDU Guard)' },
                { id: 'rootguard', label: 'Superior BPDU on Downstream Port (Root Guard)' },
                { id: 'loopguard', label: 'Unidirectional Fiber Break (Loop Guard)' },
              ].map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGuardSim(g.id as typeof guardSim)}
                  className={`px-3 py-1.5 rounded-lg font-mono text-xs border ${
                    guardSim === g.id
                      ? 'bg-[#2563EB] border-[#38BDF8] text-white'
                      : 'bg-[#0B0F14] border-[rgba(148,163,184,0.24)] text-[#CBD5E1]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
            {guardSim !== 'none' && (
              <div className="p-4 rounded-lg bg-[#451A03]/45 border border-[#F59E0B]/40 font-mono text-xs text-[#FEF3C7] leading-relaxed">
                {guardSim === 'bpduguard' &&
                  '%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on PortFast-enabled port Fa0/1. Putting Fa0/1 into err-disabled state (requires manual shut/no shut or errdisable recovery).'}
                {guardSim === 'rootguard' &&
                  '%SPANTREE-2-ROOTGUARD_BLOCK: Root guard blocking port Gi0/2 on VLAN0001 (root-inconsistent). Intended Root Bridge preserved; auto-recovers when superior BPDUs stop.'}
                {guardSim === 'loopguard' &&
                  '%SPANTREE-2-LOOPGUARD_BLOCK: Loop guard blocking Alternate port Gi0/2 on VLAN0001 (loop-inconsistent). Prevented silent transition to Forwarding after BPDUs vanished.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. Subnetting Calculator & Speed Drill */}
      {tab === 'subnet' && (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Calculator */}
          <div className="lg:col-span-6 hairline-panel rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#EDF2F7]">IPv4 CIDR Subnet Calculator</h2>
            <div className="flex gap-3">
              <input
                type="text"
                aria-label="IPv4 address"
                value={calcIp}
                onChange={(e) => setCalcIp(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.3)] font-mono text-xs text-[#EDF2F7]"
              />
              <select
                aria-label="CIDR prefix length"
                value={calcPrefix}
                onChange={(e) => setCalcPrefix(Number(e.target.value))}
                className="px-3 py-2 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.3)] font-mono text-xs text-[#EDF2F7]"
              >
                {Array.from({ length: 25 }, (_, i) => i + 8).map((p) => (
                  <option key={p} value={p}>
                    /{p}
                  </option>
                ))}
              </select>
            </div>
            {calcInfo ? (
              <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
                {[
                  ['Network ID', `${calcInfo.networkAddress}/${calcInfo.prefix}`],
                  ['Broadcast', calcInfo.broadcastAddress],
                  ['Subnet Mask', calcInfo.subnetMask],
                  ['Wildcard Mask', calcInfo.wildcardMask],
                  ['First Usable', calcInfo.firstHost],
                  ['Last Usable', calcInfo.lastHost],
                  ['Usable Hosts', calcInfo.usableHosts.toLocaleString()],
                  ['Scope', calcInfo.isPrivate ? `Class ${calcInfo.ipClass} · RFC 1918` : `Class ${calcInfo.ipClass} · Public`],
                ].map(([label, val]) => (
                  <div key={label} className="p-2.5 rounded bg-[#0B0F14] border border-[rgba(148,163,184,0.16)]">
                    <div className="text-[11px] text-[#9FB0C3]">{label}</div>
                    <div className="text-[#EDF2F7] mt-0.5">{val}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="font-mono text-xs text-[#FCA5A5]">Invalid IPv4 address.</div>
            )}
          </div>

          {/* Speed Drill */}
          <div className="lg:col-span-6 hairline-panel rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#EDF2F7]">Exam Speed Drill</h2>
                <span className="font-mono text-xs text-[#BAE6FD]">
                  Solved: {subnetSolved} · Streak: {subnetStreak}
                </span>
              </div>
              <div className="p-4 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.2)]">
                <div className="font-mono text-sm text-[#EDF2F7]">{drill.prompt}</div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="Subnetting drill answer"
                  value={drillInput}
                  onChange={(e) => setDrillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCheckDrill();
                  }}
                  placeholder="Type answer (e.g. 192.168.40.128)"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#070A0E] border border-[rgba(148,163,184,0.3)] font-mono text-xs text-[#EDF2F7] placeholder:text-[#9FB0C3]"
                />
                <button
                  type="button"
                  onClick={handleCheckDrill}
                  className="btn-signal px-4 py-2 rounded-lg text-xs font-medium"
                >
                  Verify
                </button>
              </div>
              {drillFeedback !== 'idle' && (
                <div
                  className={`p-3 rounded-lg border font-mono text-xs ${
                    drillFeedback === 'correct'
                      ? 'bg-[#052E16]/70 border-[#22C55E]/45 text-[#86EFAC]'
                      : 'bg-[#450A0A]/70 border-[#EF4444]/45 text-[#FCA5A5]'
                  }`}
                >
                  {drillFeedback === 'correct'
                    ? `Correct! ${drill.expectedAnswer}`
                    : `Expected: ${drill.expectedAnswer} (Subnet ${drill.info.networkAddress}/${drill.info.prefix}, Broadcast ${drill.info.broadcastAddress})`}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleNextDrill}
              className="btn-ghost self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-mono text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              New Random Problem
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
