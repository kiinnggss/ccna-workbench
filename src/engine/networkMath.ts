// Pure IPv4 subnetting, Longest Prefix Match (LPM), ACL evaluation, and STP election engines.

export interface SubnetInfo {
  ip: string;
  prefix: number;
  subnetMask: string;
  wildcardMask: string;
  networkAddress: string;
  broadcastAddress: string;
  firstHost: string;
  lastHost: string;
  usableHosts: number;
  totalAddresses: number;
  ipBinary: string;
  maskBinary: string;
  networkBinary: string;
  ipClass: 'A' | 'B' | 'C' | 'D' | 'E';
  isPrivate: boolean;
}

export function isValidIpv4(ip: string): boolean {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return false;
  return parts.every((p) => {
    if (!/^\d{1,3}$/.test(p)) return false;
    const n = Number(p);
    return n >= 0 && n <= 255;
  });
}

export function ipToInt(ip: string): number {
  const parts = ip.trim().split('.').map(Number);
  return (((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + (parts[3] >>> 0)) >>> 0;
}

export function intToIp(num: number): string {
  const u = num >>> 0;
  return [(u >>> 24) & 255, (u >>> 16) & 255, (u >>> 8) & 255, u & 255].join('.');
}

export function intToBinaryOctets(num: number): string {
  const u = num >>> 0;
  return [24, 16, 8, 0].map((shift) => ((u >>> shift) & 255).toString(2).padStart(8, '0')).join('.');
}

export function prefixToMaskInt(prefix: number): number {
  if (prefix <= 0) return 0;
  if (prefix >= 32) return 0xffffffff >>> 0;
  return (0xffffffff << (32 - prefix)) >>> 0;
}

export function maskToPrefix(mask: string): number | null {
  if (!isValidIpv4(mask)) return null;
  const bin = ipToInt(mask).toString(2).padStart(32, '0');
  if (!/^1*0*$/.test(bin)) return null;
  return bin.indexOf('0') === -1 ? 32 : bin.indexOf('0');
}

export function calculateSubnet(ip: string, prefix: number): SubnetInfo | null {
  if (!isValidIpv4(ip) || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    return null;
  }

  const ipInt = ipToInt(ip);
  const maskInt = prefixToMaskInt(prefix);
  const wildcardInt = (~maskInt) >>> 0;
  const netInt = (ipInt & maskInt) >>> 0;
  const bcastInt = (netInt | wildcardInt) >>> 0;
  const totalAddresses = Math.pow(2, 32 - prefix);

  let usableHosts = 0;
  let firstHost = intToIp(netInt);
  let lastHost = intToIp(bcastInt);

  if (prefix === 32) {
    usableHosts = 1;
    firstHost = intToIp(netInt);
    lastHost = intToIp(netInt);
  } else if (prefix === 31) {
    usableHosts = 2; // RFC 3021 point-to-point
    firstHost = intToIp(netInt);
    lastHost = intToIp(bcastInt);
  } else {
    usableHosts = Math.max(0, totalAddresses - 2);
    firstHost = intToIp((netInt + 1) >>> 0);
    lastHost = intToIp((bcastInt - 1) >>> 0);
  }

  const firstOctet = (ipInt >>> 24) & 255;
  const secondOctet = (ipInt >>> 16) & 255;
  const ipClass: SubnetInfo['ipClass'] =
    firstOctet < 128 ? 'A' : firstOctet < 192 ? 'B' : firstOctet < 224 ? 'C' : firstOctet < 240 ? 'D' : 'E';

  const isPrivate =
    firstOctet === 10 ||
    (firstOctet === 172 && secondOctet >= 16 && secondOctet <= 31) ||
    (firstOctet === 192 && secondOctet === 168);

  return {
    ip: intToIp(ipInt),
    prefix,
    subnetMask: intToIp(maskInt),
    wildcardMask: intToIp(wildcardInt),
    networkAddress: intToIp(netInt),
    broadcastAddress: intToIp(bcastInt),
    firstHost,
    lastHost,
    usableHosts,
    totalAddresses,
    ipBinary: intToBinaryOctets(ipInt),
    maskBinary: intToBinaryOctets(maskInt),
    networkBinary: intToBinaryOctets(netInt),
    ipClass,
    isPrivate,
  };
}

export function sameSubnet(ipA: string, maskA: string, ipB: string, maskB: string): boolean {
  if (!isValidIpv4(ipA) || !isValidIpv4(maskA) || !isValidIpv4(ipB) || !isValidIpv4(maskB)) return false;
  const aNet = (ipToInt(ipA) & ipToInt(maskA)) >>> 0;
  const bNet = (ipToInt(ipB) & ipToInt(maskB)) >>> 0;
  return aNet === bNet && ipToInt(maskA) === ipToInt(maskB);
}

// ── Longest Prefix Match (LPM) Simulator ──

export interface RoutingTableEntry {
  id: string;
  code: 'C' | 'S' | 'S*' | 'O' | 'D' | 'B';
  protocol: string;
  network: string;
  prefix: number;
  ad: number;
  metric: number;
  nextHop: string;
  outInterface: string;
}

export interface LpmEvaluation {
  destinationIp: string;
  destinationBinary: string;
  matches: {
    entry: RoutingTableEntry;
    matched: boolean;
    matchedBits: number;
    isWinner: boolean;
  }[];
  winner: RoutingTableEntry | null;
}

export const DEFAULT_ROUTING_TABLE: RoutingTableEntry[] = [
  { id: 'r1', code: 'S*', protocol: 'Static Default', network: '0.0.0.0', prefix: 0, ad: 1, metric: 0, nextHop: '203.0.113.1', outInterface: 'Gig0/0/1' },
  { id: 'r2', code: 'O', protocol: 'OSPF', network: '10.0.0.0', prefix: 8, ad: 110, metric: 20, nextHop: '172.16.0.2', outInterface: 'Gig0/0/0' },
  { id: 'r3', code: 'O', protocol: 'OSPF', network: '10.1.0.0', prefix: 16, ad: 110, metric: 15, nextHop: '172.16.0.6', outInterface: 'Gig0/0/0' },
  { id: 'r4', code: 'S', protocol: 'Static', network: '10.1.5.0', prefix: 24, ad: 1, metric: 0, nextHop: '172.16.0.10', outInterface: 'Gig0/0/2' },
  { id: 'r5', code: 'O', protocol: 'OSPF', network: '10.1.5.0', prefix: 26, ad: 110, metric: 11, nextHop: '172.16.0.14', outInterface: 'Gig0/0/2' },
  { id: 'r6', code: 'C', protocol: 'Connected', network: '192.168.10.0', prefix: 24, ad: 0, metric: 0, nextHop: 'Directly connected', outInterface: 'Gig0/1' },
];

export function evaluateLpm(destinationIp: string, table: RoutingTableEntry[] = DEFAULT_ROUTING_TABLE): LpmEvaluation | null {
  if (!isValidIpv4(destinationIp)) return null;
  const destInt = ipToInt(destinationIp);

  let winner: RoutingTableEntry | null = null;
  const scored = table.map((entry) => {
    const maskInt = prefixToMaskInt(entry.prefix);
    const routeNet = (ipToInt(entry.network) & maskInt) >>> 0;
    const matched = ((destInt & maskInt) >>> 0) === routeNet;
    if (matched) {
      if (
        !winner ||
        entry.prefix > winner.prefix ||
        (entry.prefix === winner.prefix && entry.ad < winner.ad) ||
        (entry.prefix === winner.prefix && entry.ad === winner.ad && entry.metric < winner.metric)
      ) {
        winner = entry;
      }
    }
    return {
      entry,
      matched,
      matchedBits: matched ? entry.prefix : 0,
      isWinner: false,
    };
  });

  for (const item of scored) {
    if (winner && item.entry.id === (winner as RoutingTableEntry).id) {
      item.isWinner = true;
    }
  }

  return {
    destinationIp: intToIp(destInt),
    destinationBinary: intToBinaryOctets(destInt),
    matches: scored,
    winner,
  };
}

// ── Extended ACL Packet Filter Engine ──

export interface SimAclRule {
  seq: number;
  action: 'permit' | 'deny';
  protocol: 'tcp' | 'udp' | 'icmp' | 'ip';
  srcNetwork: string;
  srcPrefix: number;
  dstNetwork: string;
  dstPrefix: number;
  port?: number;
  description: string;
}

export interface AclTestResult {
  verdict: 'PERMIT' | 'DENY';
  matchedSeq: number | null;
  implicitDeny: boolean;
  steps: { rule: SimAclRule; matched: boolean; reason: string }[];
}

export const DEFAULT_ACL_101: SimAclRule[] = [
  { seq: 10, action: 'deny', protocol: 'tcp', srcNetwork: '192.168.10.50', srcPrefix: 32, dstNetwork: '10.20.0.10', dstPrefix: 32, port: 22, description: 'Block compromised host from SSH to DB server' },
  { seq: 20, action: 'permit', protocol: 'tcp', srcNetwork: '192.168.10.0', srcPrefix: 24, dstNetwork: '10.20.0.0', dstPrefix: 24, port: 443, description: 'Allow Sales LAN HTTPS to App subnet' },
  { seq: 30, action: 'permit', protocol: 'tcp', srcNetwork: '192.168.10.0', srcPrefix: 24, dstNetwork: '10.20.0.10', dstPrefix: 32, port: 22, description: 'Allow Sales admins SSH to DB server' },
  { seq: 40, action: 'permit', protocol: 'udp', srcNetwork: '192.168.10.0', srcPrefix: 24, dstNetwork: '0.0.0.0', dstPrefix: 0, port: 53, description: 'Allow DNS queries anywhere' },
  { seq: 50, action: 'permit', protocol: 'icmp', srcNetwork: '192.168.10.0', srcPrefix: 24, dstNetwork: '0.0.0.0', dstPrefix: 0, description: 'Allow ICMP ping diagnostics' },
];

function ipMatchesPrefix(ip: string, network: string, prefix: number): boolean {
  const mask = prefixToMaskInt(prefix);
  return ((ipToInt(ip) & mask) >>> 0) === ((ipToInt(network) & mask) >>> 0);
}

export function evaluateAclPacket(
  packet: { protocol: 'tcp' | 'udp' | 'icmp'; srcIp: string; dstIp: string; port?: number },
  rules: SimAclRule[] = DEFAULT_ACL_101,
): AclTestResult | null {
  if (!isValidIpv4(packet.srcIp) || !isValidIpv4(packet.dstIp)) return null;

  const steps: AclTestResult['steps'] = [];
  for (const rule of rules) {
    const protoMatch = rule.protocol === 'ip' || rule.protocol === packet.protocol;
    const srcMatch = ipMatchesPrefix(packet.srcIp, rule.srcNetwork, rule.srcPrefix);
    const dstMatch = ipMatchesPrefix(packet.dstIp, rule.dstNetwork, rule.dstPrefix);
    const portMatch = rule.port === undefined || packet.port === rule.port;

    const matched = protoMatch && srcMatch && dstMatch && portMatch;
    let reason = 'Matched all fields — evaluation stops here';
    if (!protoMatch) reason = `Protocol mismatch (rule expects ${rule.protocol.toUpperCase()})`;
    else if (!srcMatch) reason = `Source IP outside ${rule.srcNetwork}/${rule.srcPrefix}`;
    else if (!dstMatch) reason = `Destination IP outside ${rule.dstNetwork}/${rule.dstPrefix}`;
    else if (!portMatch) reason = `Port mismatch (rule expects ${rule.port})`;

    steps.push({ rule, matched, reason });

    if (matched) {
      return {
        verdict: rule.action === 'permit' ? 'PERMIT' : 'DENY',
        matchedSeq: rule.seq,
        implicitDeny: false,
        steps,
      };
    }
  }

  return {
    verdict: 'DENY',
    matchedSeq: null,
    implicitDeny: true,
    steps,
  };
}

// ── STP / RSTP Root Bridge & Guard Calculator (v1.1) ──

export interface StpSwitchInput {
  id: 'SW1' | 'SW2' | 'SW3';
  priority: number;
  mac: string;
}

export interface StpLinkInput {
  id: string;
  a: 'SW1' | 'SW2' | 'SW3';
  b: 'SW1' | 'SW2' | 'SW3';
  cost: number;
}

export type StpPortRole = 'Root' | 'Designated' | 'Alternate (Blocking)';

export interface StpTopologyResult {
  rootBridgeId: 'SW1' | 'SW2' | 'SW3';
  rootCosts: Record<'SW1' | 'SW2' | 'SW3', number>;
  linkRoles: Record<string, { roleA: StpPortRole; roleB: StpPortRole }>;
}

function compareBridgeId(a: StpSwitchInput, b: StpSwitchInput): number {
  if (a.priority !== b.priority) return a.priority - b.priority;
  return a.mac.localeCompare(b.mac);
}

export function calculateStpElection(
  switches: StpSwitchInput[],
  links: StpLinkInput[],
): StpTopologyResult {
  const sorted = [...switches].sort(compareBridgeId);
  const root = sorted[0];
  const byId = Object.fromEntries(switches.map((s) => [s.id, s])) as Record<'SW1' | 'SW2' | 'SW3', StpSwitchInput>;

  // Shortest path cost to root using simple relaxation on 3 switches
  const rootCosts: Record<'SW1' | 'SW2' | 'SW3', number> = {
    SW1: Infinity,
    SW2: Infinity,
    SW3: Infinity,
  };
  rootCosts[root.id] = 0;

  for (let i = 0; i < 3; i++) {
    for (const link of links) {
      if (rootCosts[link.a] + link.cost < rootCosts[link.b]) {
        rootCosts[link.b] = rootCosts[link.a] + link.cost;
      }
      if (rootCosts[link.b] + link.cost < rootCosts[link.a]) {
        rootCosts[link.a] = rootCosts[link.b] + link.cost;
      }
    }
  }

  // Pick root port for each non-root switch
  const rootPortLink: Partial<Record<'SW1' | 'SW2' | 'SW3', string>> = {};
  for (const sw of switches) {
    if (sw.id === root.id) continue;
    let bestLink: StpLinkInput | null = null;
    let bestCost = Infinity;
    let bestNeighbor: StpSwitchInput | null = null;

    for (const link of links) {
      if (link.a !== sw.id && link.b !== sw.id) continue;
      const neighborId = link.a === sw.id ? link.b : link.a;
      const neighbor = byId[neighborId];
      const pathCost = rootCosts[neighborId] + link.cost;
      if (
        pathCost < bestCost ||
        (pathCost === bestCost && bestNeighbor && compareBridgeId(neighbor, bestNeighbor) < 0)
      ) {
        bestCost = pathCost;
        bestLink = link;
        bestNeighbor = neighbor;
      }
    }
    if (bestLink) rootPortLink[sw.id] = bestLink.id;
  }

  const linkRoles: StpTopologyResult['linkRoles'] = {};
  for (const link of links) {
    const aIsRoot = link.a === root.id;
    const bIsRoot = link.b === root.id;
    const aRootPort = rootPortLink[link.a] === link.id;
    const bRootPort = rootPortLink[link.b] === link.id;

    if (aIsRoot) {
      linkRoles[link.id] = { roleA: 'Designated', roleB: bRootPort ? 'Root' : 'Alternate (Blocking)' };
    } else if (bIsRoot) {
      linkRoles[link.id] = { roleA: aRootPort ? 'Root' : 'Alternate (Blocking)', roleB: 'Designated' };
    } else if (aRootPort) {
      linkRoles[link.id] = { roleA: 'Root', roleB: 'Designated' };
    } else if (bRootPort) {
      linkRoles[link.id] = { roleA: 'Designated', roleB: 'Root' };
    } else {
      // Non-root segment: lower root path cost wins Designated, tie-break by lower Bridge ID
      const costA = rootCosts[link.a];
      const costB = rootCosts[link.b];
      const aWins =
        costA < costB || (costA === costB && compareBridgeId(byId[link.a], byId[link.b]) < 0);
      linkRoles[link.id] = aWins
        ? { roleA: 'Designated', roleB: 'Alternate (Blocking)' }
        : { roleA: 'Alternate (Blocking)', roleB: 'Designated' };
    }
  }

  return { rootBridgeId: root.id, rootCosts, linkRoles };
}

// ── Random Subnetting Drill Generator ──

export interface SubnetDrillProblem {
  ip: string;
  prefix: number;
  askFor: 'network' | 'broadcast' | 'firstHost' | 'usableHosts' | 'wildcard';
  prompt: string;
  expectedAnswer: string;
  info: SubnetInfo;
}

export function generateSubnetDrill(): SubnetDrillProblem {
  const templates = [
    { base: [10, 12, 48, 0], prefixes: [24, 25, 26, 27, 28, 29, 30] },
    { base: [172, 16, 32, 0], prefixes: [20, 21, 22, 23, 24, 25, 26] },
    { base: [192, 168, 40, 0], prefixes: [25, 26, 27, 28, 29, 30] },
  ];
  const tpl = templates[Math.floor(Math.random() * templates.length)];
  const prefix = tpl.prefixes[Math.floor(Math.random() * tpl.prefixes.length)];
  const o2 = tpl.base[1] + Math.floor(Math.random() * 12);
  const o3 = tpl.base[2] + Math.floor(Math.random() * 80);
  const o4 = 1 + Math.floor(Math.random() * 250);
  const ip = `${tpl.base[0]}.${o2}.${o3}.${o4}`;
  const info = calculateSubnet(ip, prefix)!;

  const modes: SubnetDrillProblem['askFor'][] = ['network', 'broadcast', 'firstHost', 'usableHosts', 'wildcard'];
  const askFor = modes[Math.floor(Math.random() * modes.length)];

  const promptMap: Record<SubnetDrillProblem['askFor'], { q: string; a: string }> = {
    network: { q: `What is the Network ID for ${ip}/${prefix}?`, a: info.networkAddress },
    broadcast: { q: `What is the Broadcast address for ${ip}/${prefix}?`, a: info.broadcastAddress },
    firstHost: { q: `What is the first usable host IP in ${ip}/${prefix}?`, a: info.firstHost },
    usableHosts: { q: `How many usable host addresses are in a /${prefix} subnet?`, a: String(info.usableHosts) },
    wildcard: { q: `What is the OSPF/ACL wildcard mask for /${prefix}?`, a: info.wildcardMask },
  };

  return {
    ip,
    prefix,
    askFor,
    prompt: promptMap[askFor].q,
    expectedAnswer: promptMap[askFor].a,
    info,
  };
}
