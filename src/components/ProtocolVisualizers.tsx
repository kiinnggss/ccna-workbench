import { useEffect, useMemo, useState } from 'react';
import { Play, RefreshCw } from 'lucide-react';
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
import { CiscoDeviceArtwork } from './CiscoDeviceArtwork';
import { InlineGlossaryText } from './InlineGlossaryText';
import { VisualSubnetLab } from './VisualSubnetLab';

interface ProtocolVisualizersProps {
  initialTab?: VisualizerTab;
  subnetSolved: number;
  subnetStreak: number;
  onSubnetAnswer: (correct: boolean) => void;
}

const OSI_LAYERS = [
  { num: 7, name: 'Application', pdu: 'Data', protocols: 'HTTP/S, SSH, DNS, DHCP, RESTCONF', devices: 'End Hosts, L7 Firewalls', analogy: 'The letter you write before placing it in an envelope.' },
  { num: 6, name: 'Presentation', pdu: 'Data', protocols: 'TLS/SSL, JSON, UTF-8, JPEG', devices: 'End Hosts', analogy: 'Translating and encrypting the letter into a shared language.' },
  { num: 5, name: 'Session', pdu: 'Data', protocols: 'RPC, NetBIOS, TLS Sessions', devices: 'End Hosts', analogy: 'Opening and closing the conversation window between endpoints.' },
  { num: 4, name: 'Transport', pdu: 'Segment / Datagram', protocols: 'TCP (Reliable), UDP (Low Overhead)', devices: 'Hosts, Stateful Firewalls', analogy: 'Numbering pages and stamping the destination apartment (port).' },
  { num: 3, name: 'Network', pdu: 'Packet', protocols: 'IPv4, IPv6, ICMP, OSPF', devices: 'Routers, L3 Switches', analogy: 'Addressing the city and street (IP) for cross-network routing.' },
  { num: 2, name: 'Data Link', pdu: 'Frame', protocols: 'Ethernet (802.3), 802.1Q, Wi-Fi (802.11), ARP', devices: 'Switches, NICs, APs', analogy: 'Local delivery truck moving hop-by-hop using physical MAC addresses.' },
  { num: 1, name: 'Physical', pdu: 'Bits', protocols: 'Cat6 UTP, SMF/MMF Fiber, RF Signals', devices: 'Cables, SFPs, Repeaters', analogy: 'The copper voltages, laser pulses, or radio waves carrying raw bits.' },
];

const DORA_STEPS = [
  { step: 'D', title: 'Discover', from: 'client', scope: 'Broadcast', l2: 'Dst MAC: FF:FF:FF:FF:FF:FF', l3: '0.0.0.0:68 → 255.255.255.255:67', detail: 'Client boots with no IPv4 address and broadcasts across the VLAN asking for any listening DHCP server.' },
  { step: 'O', title: 'Offer', from: 'server', scope: 'Unicast / Broadcast', l2: 'Server MAC → Client MAC', l3: 'Offer 192.168.10.42/24 · GW 192.168.10.1', detail: 'DHCP server reserves an available pool address and sends a proposed lease with mask, default gateway, and DNS.' },
  { step: 'R', title: 'Request', from: 'client', scope: 'Broadcast', l2: 'Dst MAC: FF:FF:FF:FF:FF:FF', l3: 'Requesting 192.168.10.42 from 192.168.10.1', detail: 'Client broadcasts acceptance so the chosen server commits the lease and other servers release competing offers.' },
  { step: 'A', title: 'Acknowledge', from: 'server', scope: 'Unicast', l2: 'Server MAC → Client MAC', l3: 'Lease 24h Active · Bound in Snooping DB', detail: 'Server finalizes the lease and confirms the host may bind 192.168.10.42/24 to its NIC.' },
];

const TABS: { id: VisualizerTab; label: string }[] = [
  { id: 'osi', label: 'OSI Stack' },
  { id: 'dora', label: 'DHCP DORA' },
  { id: 'lpm', label: 'LPM Routing' },
  { id: 'acl', label: 'ACL Filter' },
  { id: 'stp', label: 'STP Guards' },
  { id: 'subnet', label: 'Subnetting' },
];

export function ProtocolVisualizers({
  initialTab,
  subnetSolved,
  subnetStreak,
  onSubnetAnswer,
}: ProtocolVisualizersProps) {
  const [tab, setTab] = useState<VisualizerTab>(initialTab ?? 'osi');

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  const [osiLayer, setOsiLayer] = useState(4);
  const [doraIndex, setDoraIndex] = useState(0);

  const [lpmIp, setLpmIp] = useState('10.1.5.42');
  const cleanLpmIp = lpmIp.trim().split('/')[0];
  const lpmResult = useMemo(() => evaluateLpm(cleanLpmIp, DEFAULT_ROUTING_TABLE), [cleanLpmIp]);

  const [aclProto, setAclProto] = useState<'tcp' | 'udp' | 'icmp'>('tcp');
  const [aclSrc, setAclSrc] = useState('192.168.10.25');
  const [aclDst, setAclDst] = useState('10.20.0.10');
  const [aclPort, setAclPort] = useState('22');
  const aclResult = useMemo(
    () =>
      evaluateAclPacket(
        {
          protocol: aclProto,
          srcIp: aclSrc.trim().split('/')[0],
          dstIp: aclDst.trim().split('/')[0],
          port: aclProto === 'icmp' ? undefined : Number(aclPort.trim()) || 0,
        },
        DEFAULT_ACL_101,
      ),
    [aclProto, aclSrc, aclDst, aclPort],
  );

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

  const [calcIp, setCalcIp] = useState('192.168.40.130');
  const [calcPrefix, setCalcPrefix] = useState(26);
  const calcInfo = useMemo(() => calculateSubnet(calcIp.trim().split('/')[0], calcPrefix), [calcIp, calcPrefix]);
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <h1 className="section-title text-[#161A17]">Protocol visualizers</h1>
        <div
          role="tablist"
          aria-label="Protocol visualizers"
          className="flex items-center gap-1 overflow-x-auto rounded-[12px] bg-[#EFEFEA] border border-[#161A17]/[0.09] p-1"
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 px-3.5 py-1.5 rounded-[8px] text-xs transition-colors duration-150 ${
                  active
                    ? 'bg-[#161A17] text-white font-semibold shadow-sm'
                    : 'text-[#434B46] hover:text-[#161A17] hover:bg-white/70'
                }`}
              >
                <span className="nav-stable" data-label={t.label}>
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. OSI Explorer */}
      {tab === 'osi' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 studio-panel rounded-[16px] overflow-hidden divide-y divide-[#161A17]/[0.08]">
            {OSI_LAYERS.map((layer) => {
              const selected = layer.num === osiLayer;
              return (
                <button
                  key={layer.num}
                  type="button"
                  onClick={() => setOsiLayer(layer.num)}
                  className={`w-full flex items-center justify-between px-4 py-3.5 text-left transition-colors duration-150 ${
                    selected
                      ? 'bg-[#E7F5EF] border-l-2 border-l-[#0C6E52] text-[#084D38]'
                      : 'text-[#161A17] hover:bg-[#F7F7F3]'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <span className="font-mono text-xs text-[#5F6862] tabular-data w-5">L{layer.num}</span>
                    <span className="font-display font-medium text-sm">{layer.name}</span>
                  </div>
                  <span className="text-xs text-[#5F6862]">{layer.pdu}</span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 studio-panel rounded-[16px] p-6 space-y-6">
            {(() => {
              const active = OSI_LAYERS.find((l) => l.num === osiLayer)!;
              return (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#161A17]/[0.09] pb-4">
                    <div>
                      <div className="text-xs font-semibold text-[#0C6E52]">Layer {active.num}</div>
                      <h2 className="font-display text-2xl font-semibold text-[#161A17] mt-0.5">
                        {active.name}
                      </h2>
                    </div>
                    <span className="text-xs font-medium text-[#434B46]">PDU: {active.pdu}</span>
                  </div>

                  <p className="text-[15px] text-[#161A17] max-w-[62ch] leading-relaxed">
                    <InlineGlossaryText text={active.analogy} />
                  </p>

                  <dl className="grid sm:grid-cols-2 gap-6 pt-2 border-t border-[#161A17]/[0.08]">
                    <div>
                      <dt className="text-xs text-[#5F6862]">Protocols &amp; standards</dt>
                      <dd className="font-mono text-xs text-[#161A17] mt-1.5 leading-relaxed">{active.protocols}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[#5F6862]">Hardware scope</dt>
                      <dd className="text-sm text-[#161A17] mt-1.5">{active.devices}</dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    onClick={() => setOsiLayer((prev) => (prev > 1 ? prev - 1 : 7))}
                    className="cta-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] text-xs font-semibold"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Step encapsulation down (L{active.num} → L{active.num > 1 ? active.num - 1 : 7})
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* 2. DHCP DORA Visualizer */}
      {tab === 'dora' && (
        <div className="studio-panel rounded-[20px] p-2 space-y-2">
          <div className="dot-canvas rounded-[12px] border border-[#161A17]/[0.1] p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#161A17]">DHCPv4 DORA handshake</h2>
                <p className="text-sm text-[#434B46] mt-1 max-w-[60ch]">
                  Step through broadcast and unicast frames exchanged on UDP ports 68 and 67.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDoraIndex((prev) => (prev + 1) % DORA_STEPS.length)}
                className="cta-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5" />
                Advance to {DORA_STEPS[(doraIndex + 1) % DORA_STEPS.length].title}
              </button>
            </div>

            <div className="grid grid-cols-12 items-center gap-4 py-4">
              <div className="col-span-3 sm:col-span-2 text-center">
                <div
                  className={`mx-auto w-12 h-12 rounded-[14px] flex items-center justify-center border font-mono text-xs font-semibold transition-colors ${
                    DORA_STEPS[doraIndex].from === 'client'
                      ? 'bg-[#0C6E52] border-[#084D38] text-white shadow-md'
                      : 'bg-white border-[#161A17]/[0.16] text-[#161A17]'
                  }`}
                >
                  HOST
                </div>
                <div className="text-xs font-semibold text-[#161A17] mt-2">DHCP Client</div>
                <div className="font-mono text-[11px] text-[#5F6862] tabular-data">
                  {doraIndex === 3 ? '192.168.10.42' : '0.0.0.0'}
                </div>
              </div>

              <div className="col-span-6 sm:col-span-8 space-y-2 text-center">
                <div className="text-xs font-semibold text-[#0C6E52]">
                  {DORA_STEPS[doraIndex].title} · {DORA_STEPS[doraIndex].scope}
                </div>
                <div className="relative h-6 flex items-center">
                  <div className="w-full h-[2px] bg-[#161A17]/[0.18]" />
                  <div
                    className={`absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#16A34A] ring-2 ring-white shadow transition-all duration-300 ease-in-out ${
                      DORA_STEPS[doraIndex].from === 'client' ? 'right-1' : 'left-1'
                    }`}
                  />
                </div>
                <div className="font-mono text-[11px] text-[#434B46] tabular-data">
                  {DORA_STEPS[doraIndex].l3}
                </div>
              </div>

              <div className="col-span-3 sm:col-span-2 text-center">
                <div
                  className={`mx-auto w-12 h-12 rounded-[14px] flex items-center justify-center border font-mono text-xs font-semibold transition-colors ${
                    DORA_STEPS[doraIndex].from === 'server'
                      ? 'bg-[#0C6E52] border-[#084D38] text-white shadow-md'
                      : 'bg-white border-[#161A17]/[0.16] text-[#161A17]'
                  }`}
                >
                  SRV
                </div>
                <div className="text-xs font-semibold text-[#161A17] mt-2">DHCP Server</div>
                <div className="font-mono text-[11px] text-[#5F6862] tabular-data">192.168.10.1</div>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              {DORA_STEPS.map((s, idx) => {
                const active = idx === doraIndex;
                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setDoraIndex(idx)}
                    className={`p-3.5 rounded-[10px] border text-left transition-colors ${
                      active
                        ? 'bg-[#E7F5EF] border-[#0C6E52] text-[#084D38]'
                        : 'bg-[#F7F7F3] border-[#161A17]/[0.1] text-[#434B46] hover:border-[#0C6E52]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-lg text-[#161A17]">{s.step}</span>
                      <span className="text-[11px] text-[#5F6862] tabular-data">{idx + 1}/4</span>
                    </div>
                    <div className="text-xs font-semibold mt-1 text-[#161A17]">{s.title}</div>
                    <div className="text-[11px] text-[#5F6862] mt-0.5">{s.scope}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-5 py-4 rounded-[12px] bg-[#F7F7F3] border border-[#161A17]/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#161A17] max-w-[64ch]">{DORA_STEPS[doraIndex].detail}</p>
            <span className="font-mono text-xs text-[#5F6862] shrink-0 tabular-data">
              {DORA_STEPS[doraIndex].l2}
            </span>
          </div>
        </div>
      )}

      {/* 3. LPM Routing Simulator */}
      {tab === 'lpm' && (
        <div className="studio-panel rounded-[16px] p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#161A17]">Longest Prefix Match evaluator</h2>
              <p className="text-sm text-[#434B46] mt-1 max-w-[60ch]">
                Notice how a /26 OSPF route (AD 110) overrides a /24 Static route (AD 1) for 10.1.5.42.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                aria-label="Destination IPv4 address"
                value={lpmIp}
                onChange={(e) => setLpmIp(e.target.value)}
                className="px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.16] font-mono text-xs text-[#161A17] w-40 tabular-data"
                placeholder="10.1.5.42"
              />
              {['10.1.5.42', '10.1.5.120', '192.168.10.5', '8.8.8.8'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setLpmIp(preset)}
                  className="btn-surface px-2.5 py-1.5 rounded-[8px] font-mono text-[11px] tabular-data"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {lpmResult ? (
            <div className="space-y-4">
              <div className="text-xs text-[#5F6862]">
                Destination binary:{' '}
                <span className="font-mono font-medium text-[#0C6E52] tabular-data">{lpmResult.destinationBinary}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse tabular-data">
                  <thead>
                    <tr className="border-b border-[#161A17]/[0.12] text-[#5F6862]">
                      <th className="py-2.5 pr-4 font-medium">Code</th>
                      <th className="py-2.5 pr-4 font-medium">Prefix</th>
                      <th className="py-2.5 pr-4 font-medium">AD / Metric</th>
                      <th className="py-2.5 pr-4 font-medium">Next hop</th>
                      <th className="py-2.5 font-medium">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#161A17]/[0.08]">
                    {lpmResult.matches.map((m) => (
                      <tr
                        key={m.entry.id}
                        className={
                          m.isWinner
                            ? 'bg-[#ECFDF3] text-[#166534] font-medium'
                            : m.matched
                              ? 'text-[#161A17]'
                              : 'text-[#5F6862]'
                        }
                      >
                        <td className={`py-3 pr-4 font-mono font-semibold ${m.isWinner ? 'pl-3 border-l-2 border-[#16A34A]' : ''}`}>
                          {m.entry.code}
                        </td>
                        <td className="py-3 pr-4 font-mono">
                          {m.entry.network}/{m.entry.prefix}
                        </td>
                        <td className="py-3 pr-4 font-mono">
                          [{m.entry.ad}/{m.entry.metric}]
                        </td>
                        <td className="py-3 pr-4 font-mono">{m.entry.nextHop}</td>
                        <td className="py-3 font-medium">
                          {m.isWinner
                            ? `Selected (/${m.entry.prefix} longest)`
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
            <div className="text-xs text-[#991B1B]">
              Enter a valid IPv4 address such as <code className="font-mono">10.1.5.42</code> to inspect matching routes.
            </div>
          )}
        </div>
      )}

      {/* 4. Extended ACL Packet Tester */}
      {tab === 'acl' && (
        <div className="studio-panel rounded-[16px] p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#161A17]">Extended ACL 101 evaluator</h2>
            <p className="text-sm text-[#434B46] mt-1 max-w-[60ch]">
              Packets step through sequence numbers top-down until first match or the implicit deny any.
            </p>
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="acl-proto" className="block text-xs font-medium text-[#434B46] mb-1.5">
                Protocol
              </label>
              <select
                id="acl-proto"
                value={aclProto}
                onChange={(e) => setAclProto(e.target.value as 'tcp' | 'udp' | 'icmp')}
                className="w-full px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.16] font-mono text-xs text-[#161A17]"
              >
                <option value="tcp">TCP</option>
                <option value="udp">UDP</option>
                <option value="icmp">ICMP</option>
              </select>
            </div>
            <div>
              <label htmlFor="acl-src" className="block text-xs font-medium text-[#434B46] mb-1.5">
                Source IP
              </label>
              <input
                id="acl-src"
                type="text"
                value={aclSrc}
                onChange={(e) => setAclSrc(e.target.value)}
                className="w-full px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.16] font-mono text-xs text-[#161A17] tabular-data"
              />
            </div>
            <div>
              <label htmlFor="acl-dst" className="block text-xs font-medium text-[#434B46] mb-1.5">
                Destination IP
              </label>
              <input
                id="acl-dst"
                type="text"
                value={aclDst}
                onChange={(e) => setAclDst(e.target.value)}
                className="w-full px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.16] font-mono text-xs text-[#161A17] tabular-data"
              />
            </div>
            <div>
              <label htmlFor="acl-port" className="block text-xs font-medium text-[#434B46] mb-1.5">
                Destination port
              </label>
              <input
                id="acl-port"
                type="text"
                disabled={aclProto === 'icmp'}
                value={aclProto === 'icmp' ? 'N/A' : aclPort}
                onChange={(e) => setAclPort(e.target.value)}
                className="w-full px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.16] font-mono text-xs text-[#161A17] disabled:opacity-50 tabular-data"
              />
            </div>
          </div>

          {aclResult ? (
            <div className="space-y-3">
              <div
                className={`px-4 py-3 rounded-[10px] border border-l-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
                  aclResult.verdict === 'PERMIT'
                    ? 'bg-[#ECFDF3] border-[#86EFAC] border-l-[#16A34A] text-[#166534]'
                    : 'bg-[#FEF2F2] border-[#FCA5A5] border-l-[#DC2626] text-[#991B1B]'
                }`}
              >
                <span className="font-mono font-semibold">VERDICT: {aclResult.verdict}</span>
                <span>
                  {aclResult.implicitDeny
                    ? 'Reached implicit deny any at end of ACL'
                    : `Matched sequence ${aclResult.matchedSeq}`}
                </span>
              </div>

              <div className="border-t border-[#161A17]/[0.09] divide-y divide-[#161A17]/[0.08]">
                {aclResult.steps.map((s) => (
                  <div
                    key={s.rule.seq}
                    className={`py-3 px-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
                      s.matched
                        ? 'bg-[#E7F5EF] border-l-2 border-l-[#0C6E52] text-[#084D38] font-medium'
                        : 'text-[#434B46]'
                    }`}
                  >
                    <span className="font-mono tabular-data">
                      seq {s.rule.seq}: {s.rule.action.toUpperCase()} {s.rule.protocol} {s.rule.srcNetwork}/{s.rule.srcPrefix} →{' '}
                      {s.rule.dstNetwork}/{s.rule.dstPrefix}
                      {s.rule.port ? ` eq ${s.rule.port}` : ''}
                    </span>
                    <span className="text-[#5F6862]">{s.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#991B1B]">Enter valid IPv4 addresses for both source and destination.</div>
          )}
        </div>
      )}

      {/* 5. STP / RSTP Root Bridge & v1.1 Guards */}
      {tab === 'stp' && (
        <div className="studio-panel rounded-[20px] p-2 space-y-2">
          <div className="grid lg:grid-cols-12 gap-2">
            <div className="lg:col-span-7 dot-canvas rounded-[12px] border border-[#161A17]/[0.1] p-5 flex flex-col justify-between min-h-[340px]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-[#161A17]">Rapid PVST+ topology</h2>
                <span className="text-xs text-[#434B46]">
                  Root bridge: <strong className="text-[#166534]">{stpResult.rootBridgeId}</strong>
                </span>
              </div>

              <div className="relative h-56 w-full select-none my-2">
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <line x1="50" y1="20" x2="22" y2="76" stroke="#1C201E" strokeOpacity="0.65" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  <line x1="50" y1="20" x2="78" y2="76" stroke="#1C201E" strokeOpacity="0.65" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  <line
                    x1="22"
                    y1="76"
                    x2="78"
                    y2="76"
                    stroke={
                      stpResult.linkRoles['SW2-SW3'].roleA.includes('Blocking') ||
                      stpResult.linkRoles['SW2-SW3'].roleB.includes('Blocking')
                        ? '#D97706'
                        : '#1C201E'
                    }
                    strokeWidth="2"
                    strokeDasharray="6 5"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>

                {/* Crisp true-circle HTML LEDs (never stretched!) */}
                <span
                  style={{ left: '36%', top: '48%' }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                    stpResult.linkRoles['SW1-SW2'].roleB.includes('Blocking') ? 'bg-[#D97706]' : 'bg-[#16A34A]'
                  }`}
                />
                <span
                  style={{ left: '64%', top: '48%' }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ring-2 ring-white ${
                    stpResult.linkRoles['SW1-SW3'].roleB.includes('Blocking') ? 'bg-[#D97706]' : 'bg-[#16A34A]'
                  }`}
                />
                <span
                  style={{ left: '50%', top: '76%' }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#D97706] ring-2 ring-white"
                />

                {[
                  { id: 'SW1' as const, x: 50, y: 20 },
                  { id: 'SW2' as const, x: 22, y: 76 },
                  { id: 'SW3' as const, x: 78, y: 76 },
                ].map((pos) => {
                  const isRoot = stpResult.rootBridgeId === pos.id;
                  return (
                    <div
                      key={pos.id}
                      style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5"
                    >
                      <CiscoDeviceArtwork modelId="cat-2960" active={isRoot} size="md" />
                      <span className="bg-white/95 border border-[#161A17]/[0.1] px-2 py-0.5 rounded text-xs font-semibold text-[#161A17] tabular-data shadow-sm">
                        {pos.id} {isRoot ? '· Root' : `· Cost ${stpResult.rootCosts[pos.id]}`}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#161A17]/[0.09] text-[11px] font-mono">
                {stpLinks.map((link) => {
                  const roles = stpResult.linkRoles[link.id];
                  return (
                    <div key={link.id}>
                      <div className="text-[#5F6862]">{link.id}</div>
                      <div className={roles.roleA.includes('Blocking') ? 'text-[#92400E] font-medium' : 'text-[#166534] font-medium'}>
                        {link.a}: {roles.roleA.replace(' (Blocking)', ' BLK')}
                      </div>
                      <div className={roles.roleB.includes('Blocking') ? 'text-[#92400E] font-medium' : 'text-[#166534] font-medium'}>
                        {link.b}: {roles.roleB.replace(' (Blocking)', ' BLK')}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#F7F7F3] rounded-[12px] border border-[#161A17]/[0.1] p-5 space-y-5">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#161A17]">Adjust bridge priorities</div>
                {stpSwitches.map((sw) => (
                  <div key={sw.id} className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#161A17]">{sw.id}</div>
                      <div className="font-mono text-[11px] text-[#5F6862]">{sw.mac}</div>
                    </div>
                    <select
                      aria-label={`${sw.id} bridge priority`}
                      value={swPriorities[sw.id]}
                      onChange={(e) =>
                        setSwPriorities((prev) => ({ ...prev, [sw.id]: Number(e.target.value) }))
                      }
                      className="px-3 py-1.5 rounded-[8px] bg-white border border-[#161A17]/[0.15] font-mono text-xs text-[#161A17] tabular-data"
                    >
                      {[4096, 8192, 16384, 24576, 32768, 40960].map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-[#161A17]/[0.09] space-y-2.5">
                <div className="text-xs font-semibold text-[#161A17]">Trigger v1.1 STP guard events</div>
                <div className="flex flex-col gap-1.5">
                  {[
                    { id: 'bpduguard', label: 'BPDU on PortFast access port (BPDU Guard)' },
                    { id: 'rootguard', label: 'Superior BPDU on downstream link (Root Guard)' },
                    { id: 'loopguard', label: 'Unidirectional link drop (Loop Guard)' },
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGuardSim(g.id as typeof guardSim)}
                      className={`px-3 py-2 rounded-[8px] text-left text-xs border transition-colors ${
                        guardSim === g.id
                          ? 'bg-[#E7F5EF] border-[#0C6E52] text-[#084D38] font-semibold'
                          : 'bg-white border-[#161A17]/[0.11] text-[#161A17] hover:border-[#0C6E52]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                {guardSim !== 'none' && (
                  <div className="p-3 rounded-[8px] bg-[#FFFBEB] border border-[#FCD34D] border-l-2 border-l-[#D97706] font-mono text-[11px] text-[#92400E] leading-relaxed">
                    {guardSim === 'bpduguard' &&
                      '%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on PortFast port Fa0/1. Moving Fa0/1 to err-disabled.'}
                    {guardSim === 'rootguard' &&
                      '%SPANTREE-2-ROOTGUARD_BLOCK: Root guard blocking Gi0/2 (root-inconsistent). Auto-recovers when superior BPDUs stop.'}
                    {guardSim === 'loopguard' &&
                      '%SPANTREE-2-LOOPGUARD_BLOCK: Loop guard blocking Alternate port Gi0/2 (loop-inconsistent). Prevented silent loop.'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Subnetting Visual Playground, Calculator & Speed Drill */}
      {tab === 'subnet' && (
        <div className="space-y-6">
          <div className="studio-panel rounded-[16px] p-5 sm:p-6">
            <VisualSubnetLab />
          </div>
          <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 studio-panel rounded-[16px] p-6 space-y-5">
            <h2 className="font-display text-lg font-semibold text-[#161A17]">IPv4 CIDR calculator</h2>
            <div className="flex gap-2.5">
              <input
                type="text"
                aria-label="IPv4 address"
                value={calcIp}
                onChange={(e) => setCalcIp(e.target.value)}
                className="flex-1 px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.16] font-mono text-xs text-[#161A17] tabular-data"
              />
              <select
                aria-label="CIDR prefix length"
                value={calcPrefix}
                onChange={(e) => setCalcPrefix(Number(e.target.value))}
                className="px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.16] font-mono text-xs text-[#161A17] tabular-data"
              >
                {Array.from({ length: 25 }, (_, i) => i + 8).map((p) => (
                  <option key={p} value={p}>
                    /{p}
                  </option>
                ))}
              </select>
            </div>
            {calcInfo ? (
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 pt-2 border-t border-[#161A17]/[0.09] tabular-data">
                {[
                  ['Network ID', `${calcInfo.networkAddress}/${calcInfo.prefix}`],
                  ['Broadcast', calcInfo.broadcastAddress],
                  ['Subnet mask', calcInfo.subnetMask],
                  ['Wildcard mask', calcInfo.wildcardMask],
                  ['First usable', calcInfo.firstHost],
                  ['Last usable', calcInfo.lastHost],
                  ['Usable hosts', calcInfo.usableHosts.toLocaleString()],
                  ['Scope', calcInfo.isPrivate ? `Class ${calcInfo.ipClass} · RFC 1918` : `Class ${calcInfo.ipClass} · Public`],
                ].map(([label, val]) => (
                  <div key={label}>
                    <dt className="text-xs text-[#5F6862]">{label}</dt>
                    <dd className="font-mono text-xs font-medium text-[#161A17] mt-1">{val}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="text-xs text-[#991B1B]">
                Enter a valid IPv4 address such as <code className="font-mono">192.168.40.130</code>.
              </div>
            )}
          </div>

          <div className="lg:col-span-6 studio-panel rounded-[16px] p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#161A17]">Exam speed drill</h2>
                <span className="text-xs text-[#5F6862] tabular-data">
                  Solved <strong className="text-[#161A17]">{subnetSolved}</strong> · Streak{' '}
                  <strong className="text-[#166534]">{subnetStreak}</strong>
                </span>
              </div>
              <div className="p-4 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.1] font-mono text-sm text-[#161A17] tabular-data">
                {drill.prompt}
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
                  placeholder="Enter answer (e.g. 192.168.40.128)"
                  className="flex-1 px-3 py-2 rounded-[10px] bg-[#F7F7F3] border border-[#161A17]/[0.16] font-mono text-xs text-[#161A17] placeholder:text-[#768079] tabular-data"
                />
                <button
                  type="button"
                  onClick={handleCheckDrill}
                  className="cta-primary px-4 py-2 rounded-[10px] text-xs font-semibold"
                >
                  Verify
                </button>
              </div>
              {drillFeedback !== 'idle' && (
                <div
                  className={`p-3 rounded-[10px] border border-l-2 font-mono text-xs tabular-data ${
                    drillFeedback === 'correct'
                      ? 'bg-[#ECFDF3] border-[#86EFAC] border-l-[#16A34A] text-[#166534]'
                      : 'bg-[#FEF2F2] border-[#FCA5A5] border-l-[#DC2626] text-[#991B1B]'
                  }`}
                >
                  {drillFeedback === 'correct'
                    ? `Correct: ${drill.expectedAnswer}`
                    : `Expected ${drill.expectedAnswer} (Subnet ${drill.info.networkAddress}/${drill.info.prefix}, Broadcast ${drill.info.broadcastAddress})`}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleNextDrill}
              className="btn-surface self-start inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-medium"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Next random problem
            </button>
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
