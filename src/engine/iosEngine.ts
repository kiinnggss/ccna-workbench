import type {
  DeviceCliState,
  DeviceRole,
  InterfaceState,
  LineState,
} from '../types';
import { isValidIpv4, sameSubnet } from './networkMath';

export function createDefaultInterface(name: string): InterfaceState {
  return {
    name,
    ip: null,
    mask: null,
    ipv6: null,
    shutdown: true,
    description: '',
    encapsulationVlan: null,
    switchportMode: null,
    accessVlan: 1,
    voiceVlan: null,
    nativeVlan: 1,
    trunkAllowedVlans: 'all',
    portSecurity: false,
    psMax: 1,
    psViolation: 'shutdown',
    psSticky: false,
    stpPortFast: false,
    stpBpduGuard: false,
    stpRootGuard: false,
    stpLoopGuard: false,
    channelGroup: null,
    channelMode: null,
    natInside: false,
    natOutside: false,
    aclIn: null,
    aclOut: null,
    ospfArea: null,
    ospfCost: null,
  };
}

function createDefaultLine(): LineState {
  return {
    execTimeout: null,
    loggingSync: false,
    loginLocal: false,
    transportSsh: false,
    password: null,
  };
}

export function createDeviceState(
  id: string,
  hostname: string,
  role: DeviceRole,
  interfaceNames?: string[],
): DeviceCliState {
  const defaultIfs =
    interfaceNames ??
    (role === 'switch'
      ? ['GigabitEthernet0/1', 'GigabitEthernet0/2', 'FastEthernet0/1', 'FastEthernet0/2', 'Vlan1']
      : ['GigabitEthernet0/0/0', 'GigabitEthernet0/0/1', 'GigabitEthernet0/0/2', 'Loopback0']);

  const interfaces: Record<string, InterfaceState> = {};
  for (const name of defaultIfs) {
    const iface = createDefaultInterface(name);
    if (role === 'switch' && !name.startsWith('Vlan')) {
      iface.shutdown = false; // Switchports default to no shutdown
    }
    interfaces[name] = iface;
  }

  return {
    id,
    role,
    mode: 'user_exec',
    currentInterface: null,
    currentLine: null,
    currentVlan: null,
    currentDhcpPool: null,
    currentAcl: null,
    config: {
      hostname,
      domainName: '',
      domainLookupDisabled: false,
      enableSecret: null,
      users: {},
      sshVersion2: false,
      rsaKeyBits: 0,
      passwordEncryption: false,
      ipv6UnicastRouting: false,
      bannerMotd: null,
      stpMode: 'pvst',
      stpPriority: 32768,
      savedStartup: false,
      interfaces,
      lines: {
        'console 0': createDefaultLine(),
        'vty 0 4': createDefaultLine(),
        'vty 0 15': createDefaultLine(),
      },
      vlans: {
        1: { name: 'default' },
      },
      ospf: {
        processId: null,
        routerId: null,
        passiveDefault: false,
        passiveInterfaces: [],
        networks: [],
        defaultOriginate: false,
      },
      staticRoutes: [],
      dhcpExcluded: [],
      dhcpPools: {},
      natInsideSource: null,
      acls: {},
      restconfEnabled: false,
      netconfEnabled: false,
    },
    history: [],
    transcript: [],
  };
}

export function getCliPrompt(device: DeviceCliState): string {
  const h = device.config.hostname;
  switch (device.mode) {
    case 'user_exec':
      return `${h}>`;
    case 'privileged_exec':
      return `${h}#`;
    case 'global_config':
      return `${h}(config)#`;
    case 'if_config':
      return `${h}(config-if)#`;
    case 'subif_config':
      return `${h}(config-subif)#`;
    case 'line_config':
      return `${h}(config-line)#`;
    case 'router_ospf':
      return `${h}(config-router)#`;
    case 'vlan_config':
      return `${h}(config-vlan)#`;
    case 'dhcp_pool':
      return `${h}(dhcp-config)#`;
    case 'acl_config':
      return `${h}(config-ext-nacl)#`;
    default:
      return `${h}>`;
  }
}

export function expandInterfaceName(raw: string): string {
  const cleaned = raw.trim();
  const match = cleaned.match(/^([a-zA-Z-]+)\s*([\d/.]+)$/);
  if (!match) return cleaned;
  const prefix = match[1].toLowerCase();
  const num = match[2];

  if (prefix.startsWith('g')) return `GigabitEthernet${num}`;
  if (prefix.startsWith('f')) return `FastEthernet${num}`;
  if (prefix.startsWith('s')) return `Serial${num}`;
  if (prefix.startsWith('l')) return `Loopback${num}`;
  if (prefix.startsWith('v')) return `Vlan${num}`;
  if (prefix.startsWith('po')) return `Port-channel${num}`;
  return cleaned;
}

export function getModeCompletions(device: DeviceCliState): string[] {
  switch (device.mode) {
    case 'user_exec':
      return ['enable', 'ping', 'show version', 'show ip interface brief', 'exit', '?'];
    case 'privileged_exec':
      return [
        'configure terminal',
        'show running-config',
        'show ip interface brief',
        'show ip route',
        'show vlan brief',
        'show spanning-tree',
        'show ip ospf neighbor',
        'show ip nat translations',
        'show ip dhcp binding',
        'show access-lists',
        'show version',
        'copy running-config startup-config',
        'write memory',
        'ping',
        'disable',
      ];
    case 'global_config':
      return [
        'hostname',
        'no ip domain-lookup',
        'ip domain-name',
        'enable secret',
        'username',
        'crypto key generate rsa modulus 2048',
        'ip ssh version 2',
        'service password-encryption',
        'banner motd #',
        'interface',
        'vlan',
        'line console 0',
        'line vty 0 4',
        'ip route',
        'router ospf 1',
        'spanning-tree mode rapid-pvst',
        'spanning-tree vlan 1 priority 4096',
        'ip dhcp excluded-address',
        'ip dhcp pool',
        'ip nat inside source list',
        'ip access-list extended',
        'restconf',
        'netconf-yang',
        'end',
        'exit',
      ];
    case 'if_config':
    case 'subif_config':
      return [
        'ip address',
        'no shutdown',
        'shutdown',
        'description',
        'encapsulation dot1q',
        'switchport mode access',
        'switchport mode trunk',
        'switchport access vlan',
        'switchport trunk native vlan',
        'switchport trunk allowed vlan',
        'switchport port-security',
        'switchport port-security maximum',
        'switchport port-security violation',
        'switchport port-security mac-address sticky',
        'spanning-tree portfast',
        'spanning-tree bpduguard enable',
        'spanning-tree guard root',
        'spanning-tree guard loop',
        'channel-group 1 mode active',
        'ip nat inside',
        'ip nat outside',
        'ip access-group',
        'ip ospf 1 area 0',
        'exit',
        'end',
      ];
    case 'router_ospf':
      return ['router-id', 'network', 'passive-interface', 'default-information originate', 'exit', 'end'];
    case 'vlan_config':
      return ['name', 'exit', 'end'];
    case 'line_config':
      return ['exec-timeout', 'logging synchronous', 'login local', 'transport input ssh', 'password', 'exit', 'end'];
    case 'dhcp_pool':
      return ['network', 'default-router', 'dns-server', 'domain-name', 'exit', 'end'];
    case 'acl_config':
      return ['permit', 'deny', 'exit', 'end'];
    default:
      return ['exit'];
  }
}

export function tabCompleteCommand(device: DeviceCliState, partial: string): string {
  const trimmed = partial.trimStart();
  if (!trimmed) return partial;
  const candidates = getModeCompletions(device).filter((c) =>
    c.toLowerCase().startsWith(trimmed.toLowerCase()),
  );
  if (candidates.length === 1) return candidates[0];
  return partial;
}

function formatRunningConfig(device: DeviceCliState): string {
  const c = device.config;
  const lines: string[] = [
    'Building configuration...',
    '!',
    `hostname ${c.hostname}`,
    '!',
  ];
  if (c.domainLookupDisabled) lines.push('no ip domain-lookup');
  if (c.domainName) lines.push(`ip domain-name ${c.domainName}`);
  if (c.enableSecret) lines.push(`enable secret 9 $9$${c.enableSecret.slice(0, 8)}...`);
  if (c.passwordEncryption) lines.push('service password-encryption');
  if (c.sshVersion2) lines.push('ip ssh version 2');
  if (c.ipv6UnicastRouting) lines.push('ipv6 unicast-routing');
  if (c.restconfEnabled) lines.push('restconf');
  if (c.netconfEnabled) lines.push('netconf-yang');
  for (const [u] of Object.entries(c.users)) {
    lines.push(`username ${u} secret 9 $9$encrypted...`);
  }
  if (device.role === 'switch') {
    lines.push(`spanning-tree mode ${c.stpMode}`);
    if (c.stpPriority !== 32768) {
      lines.push(`spanning-tree vlan 1 priority ${c.stpPriority}`);
    }
  }
  for (const ex of c.dhcpExcluded) {
    lines.push(`ip dhcp excluded-address ${ex}`);
  }
  for (const pool of Object.values(c.dhcpPools)) {
    lines.push('!', `ip dhcp pool ${pool.name}`);
    if (pool.network && pool.mask) lines.push(` network ${pool.network} ${pool.mask}`);
    if (pool.defaultRouter) lines.push(` default-router ${pool.defaultRouter}`);
    if (pool.dnsServer) lines.push(` dns-server ${pool.dnsServer}`);
  }
  for (const iface of Object.values(c.interfaces)) {
    lines.push('!', `interface ${iface.name}`);
    if (iface.description) lines.push(` description ${iface.description}`);
    if (iface.encapsulationVlan) lines.push(` encapsulation dot1Q ${iface.encapsulationVlan}`);
    if (iface.switchportMode) lines.push(` switchport mode ${iface.switchportMode}`);
    if (iface.switchportMode === 'access' && iface.accessVlan !== 1) {
      lines.push(` switchport access vlan ${iface.accessVlan}`);
    }
    if (iface.switchportMode === 'trunk') {
      if (iface.nativeVlan !== 1) lines.push(` switchport trunk native vlan ${iface.nativeVlan}`);
      if (iface.trunkAllowedVlans !== 'all') {
        lines.push(` switchport trunk allowed vlan ${iface.trunkAllowedVlans}`);
      }
    }
    if (iface.portSecurity) {
      lines.push(' switchport port-security');
      lines.push(` switchport port-security maximum ${iface.psMax}`);
      lines.push(` switchport port-security violation ${iface.psViolation}`);
      if (iface.psSticky) lines.push(' switchport port-security mac-address sticky');
    }
    if (iface.stpPortFast) lines.push(' spanning-tree portfast');
    if (iface.stpBpduGuard) lines.push(' spanning-tree bpduguard enable');
    if (iface.stpRootGuard) lines.push(' spanning-tree guard root');
    if (iface.stpLoopGuard) lines.push(' spanning-tree guard loop');
    if (iface.channelGroup && iface.channelMode) {
      lines.push(` channel-group ${iface.channelGroup} mode ${iface.channelMode}`);
    }
    if (iface.ip && iface.mask) lines.push(` ip address ${iface.ip} ${iface.mask}`);
    if (iface.natInside) lines.push(' ip nat inside');
    if (iface.natOutside) lines.push(' ip nat outside');
    if (iface.aclIn) lines.push(` ip access-group ${iface.aclIn} in`);
    if (iface.aclOut) lines.push(` ip access-group ${iface.aclOut} out`);
    if (iface.ospfArea) lines.push(` ip ospf 1 area ${iface.ospfArea}`);
    if (iface.shutdown) lines.push(' shutdown');
  }
  if (c.ospf.processId !== null) {
    lines.push('!', `router ospf ${c.ospf.processId}`);
    if (c.ospf.routerId) lines.push(` router-id ${c.ospf.routerId}`);
    if (c.ospf.passiveDefault) lines.push(' passive-interface default');
    for (const p of c.ospf.passiveInterfaces) lines.push(` passive-interface ${p}`);
    for (const n of c.ospf.networks) lines.push(` network ${n.network} ${n.wildcard} area ${n.area}`);
    if (c.ospf.defaultOriginate) lines.push(' default-information originate');
  }
  for (const r of c.staticRoutes) {
    lines.push(`ip route ${r.network} ${r.mask} ${r.nextHop}`);
  }
  if (c.natInsideSource) {
    lines.push(
      `ip nat inside source list ${c.natInsideSource.acl} interface ${c.natInsideSource.interfaceName}${
        c.natInsideSource.overload ? ' overload' : ''
      }`,
    );
  }
  for (const [aclName, rules] of Object.entries(c.acls)) {
    lines.push('!', `ip access-list extended ${aclName}`);
    for (const rule of rules) {
      lines.push(` ${rule.seq} ${rule.raw}`);
    }
  }
  if (c.bannerMotd) lines.push('!', `banner motd ^C${c.bannerMotd}^C`);
  for (const [lineKey, l] of Object.entries(c.lines)) {
    if (l.loginLocal || l.transportSsh || l.loggingSync || l.execTimeout || l.password) {
      lines.push('!', `line ${lineKey}`);
      if (l.execTimeout) lines.push(` exec-timeout ${l.execTimeout}`);
      if (l.loggingSync) lines.push(' logging synchronous');
      if (l.loginLocal) lines.push(' login local');
      if (l.transportSsh) lines.push(' transport input ssh');
    }
  }
  lines.push('!', 'end');
  return lines.join('\n');
}

function runShowCommand(
  device: DeviceCliState,
  cmd: string,
  allDevices: Record<string, DeviceCliState>,
): string | null {
  const lower = cmd.toLowerCase();

  if (lower.startsWith('sh run') || lower.startsWith('show run')) {
    return formatRunningConfig(device);
  }

  if (lower.startsWith('sh ip int') || lower.startsWith('show ip int')) {
    const header = 'Interface                IP-Address      OK? Method Status                Protocol';
    const rows = Object.values(device.config.interfaces).map((i) => {
      const status = i.shutdown ? 'administratively down' : 'up';
      const proto = i.shutdown ? 'down' : 'up';
      return `${i.name.padEnd(24)} ${(i.ip ?? 'unassigned').padEnd(15)} YES manual ${status.padEnd(21)} ${proto}`;
    });
    return [header, ...rows].join('\n');
  }

  if (lower.startsWith('sh vlan') || lower.startsWith('show vlan')) {
    const header = 'VLAN Name                             Status    Ports';
    const sep = '---- -------------------------------- --------- -------------------------------';
    const rows = Object.entries(device.config.vlans).map(([vid, v]) => {
      const ports = Object.values(device.config.interfaces)
        .filter((i) => i.switchportMode !== 'trunk' && i.accessVlan === Number(vid) && !i.name.startsWith('Vlan'))
        .map((i) => i.name.replace('GigabitEthernet', 'Gi').replace('FastEthernet', 'Fa'))
        .join(', ');
      return `${vid.padEnd(4)} ${v.name.padEnd(32)} active    ${ports}`;
    });
    return [header, sep, ...rows].join('\n');
  }

  if (lower.startsWith('sh span') || lower.startsWith('show span')) {
    const c = device.config;
    const isRoot = c.stpPriority <= 8192;
    const ports = Object.values(c.interfaces)
      .filter((i) => !i.name.startsWith('Vlan') && !i.shutdown)
      .map((i) => {
        const flags = [
          i.stpPortFast ? 'Edge' : '',
          i.stpBpduGuard ? 'BPDUGuard' : '',
          i.stpRootGuard ? 'RootGuard' : '',
          i.stpLoopGuard ? 'LoopGuard' : '',
        ]
          .filter(Boolean)
          .join(', ');
        return `${i.name.replace('GigabitEthernet', 'Gi').replace('FastEthernet', 'Fa').padEnd(10)} ${
          isRoot ? 'Desg' : 'Root'
        } FWD 4         128.1    P2p ${flags}`;
      });
    return [
      `VLAN0001`,
      `  Spanning tree enabled protocol ${c.stpMode}`,
      `  Root ID    Priority    ${isRoot ? c.stpPriority : 4096}`,
      isRoot ? '             This bridge is the root' : '             Root bridge on uplink',
      `  Bridge ID  Priority    ${c.stpPriority}  (priority ${c.stpPriority} sys-id-ext 1)`,
      '',
      'Interface  Role Sts Cost      Prio.Nbr Type',
      '---------- ---- --- --------- -------- --------------------------------',
      ...ports,
    ].join('\n');
  }

  if (lower.startsWith('sh ip route') || lower.startsWith('show ip route')) {
    const rows: string[] = ['Codes: C - connected, S - static, O - OSPF, * - candidate default', ''];
    for (const iface of Object.values(device.config.interfaces)) {
      if (iface.ip && iface.mask && !iface.shutdown) {
        rows.push(`C    ${iface.ip} (${iface.mask}) is directly connected, ${iface.name}`);
      }
    }
    for (const r of device.config.staticRoutes) {
      const code = r.network === '0.0.0.0' ? 'S*' : 'S ';
      rows.push(`${code}   ${r.network} ${r.mask} [1/0] via ${r.nextHop}`);
    }
    if (device.config.ospf.processId !== null) {
      for (const n of device.config.ospf.networks) {
        rows.push(`O    ${n.network} [110/2] area ${n.area}`);
      }
    }
    return rows.join('\n');
  }

  if (lower.startsWith('sh ip ospf') || lower.startsWith('show ip ospf')) {
    if (device.config.ospf.processId === null) {
      return '% OSPF process is not configured on this device.';
    }
    const peers = Object.values(allDevices).filter(
      (d) => d.id !== device.id && d.config.ospf.processId !== null,
    );
    const header = 'Neighbor ID     Pri   State           Dead Time   Address         Interface';
    if (peers.length === 0) {
      return `${header}\n(No OSPF neighbors in FULL state yet — configure OSPF on peer router)`;
    }
    const rows = peers.map((p) => {
      const rid = p.config.ospf.routerId ?? '1.1.1.2';
      const peerIf = Object.values(p.config.interfaces).find((i) => i.ip && !i.shutdown);
      return `${rid.padEnd(15)} 1     FULL/DR         00:00:34    ${(peerIf?.ip ?? '10.0.12.2').padEnd(15)} Gig0/0/0`;
    });
    return [header, ...rows].join('\n');
  }

  if (lower.startsWith('sh ip nat') || lower.startsWith('show ip nat')) {
    if (!device.config.natInsideSource) {
      return 'No active NAT translations configured.';
    }
    return [
      'Pro Inside global         Inside local          Outside local         Outside global',
      'tcp 203.0.113.2:1024      192.168.10.10:51240   8.8.8.8:443           8.8.8.8:443',
    ].join('\n');
  }

  if (lower.startsWith('sh ip dhcp') || lower.startsWith('show ip dhcp')) {
    const pools = Object.values(device.config.dhcpPools);
    if (pools.length === 0) return 'No DHCP pools configured.';
    return [
      'IP address        Client-ID/Hardware address     Lease expiration       Type',
      ...pools.map((p, idx) => `${(p.network ?? '192.168.10.0').replace(/\.0$/, `.${10 + idx}`).padEnd(17)} 0050.56c0.000${idx + 1}                 Automatic              Active`),
    ].join('\n');
  }

  if (lower.startsWith('sh access') || lower.startsWith('show access')) {
    const entries = Object.entries(device.config.acls);
    if (entries.length === 0) return 'No access lists configured.';
    return entries
      .map(
        ([name, rules]) =>
          `Extended IP access list ${name}\n${rules.map((r) => `    ${r.seq} ${r.raw}`).join('\n')}`,
      )
      .join('\n');
  }

  if (lower.startsWith('sh ver') || lower.startsWith('show ver')) {
    return [
      `Cisco IOS XE Software, Version 17.09.04a (CCNA Workbench Virtual Engine)`,
      `${device.config.hostname} uptime is 1 day, 4 hours, 12 minutes`,
      `Configuration register is 0x2102`,
    ].join('\n');
  }

  return null;
}

function runPing(
  device: DeviceCliState,
  targetIp: string,
  allDevices: Record<string, DeviceCliState>,
): string {
  if (!isValidIpv4(targetIp)) {
    return `% Invalid IPv4 address: ${targetIp}`;
  }

  const localUpIfs = Object.values(device.config.interfaces).filter((i) => i.ip && i.mask && !i.shutdown);
  if (localUpIfs.length === 0) {
    return `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${targetIp}, timeout is 2 seconds:\n.....\nSuccess rate is 0 percent (0/5) — no active L3 interfaces on ${device.config.hostname}`;
  }

  // Self ping
  if (localUpIfs.some((i) => i.ip === targetIp)) {
    return `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${targetIp}, timeout is 2 seconds:\n!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/1/2 ms`;
  }

  // Check if another device has this IP on an up interface and shares subnet or routing exists
  for (const peer of Object.values(allDevices)) {
    if (peer.id === device.id) continue;
    for (const pIf of Object.values(peer.config.interfaces)) {
      if (pIf.ip === targetIp && pIf.mask && !pIf.shutdown) {
        const directMatch = localUpIfs.some((lIf) => sameSubnet(lIf.ip!, lIf.mask!, pIf.ip!, pIf.mask!));
        const routedMatch =
          device.config.staticRoutes.length > 0 ||
          (device.config.ospf.processId !== null && peer.config.ospf.processId !== null);
        if (directMatch || routedMatch) {
          return `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${targetIp}, timeout is 2 seconds:\n!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/2/4 ms`;
        }
      }
    }
  }

  // Default route or NAT to public IP
  if (device.config.staticRoutes.some((r) => r.network === '0.0.0.0')) {
    return `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${targetIp}, timeout is 2 seconds:\n.!!!!\nSuccess rate is 80 percent (4/5), round-trip min/avg/max = 4/6/9 ms`;
  }

  return `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${targetIp}, timeout is 2 seconds:\n.....\nSuccess rate is 0 percent (0/5) — verify interface status, subnet mask, or routing`;
}

export function executeIosCommand(
  device: DeviceCliState,
  rawCommand: string,
  allDevices: Record<string, DeviceCliState>,
): { updated: DeviceCliState; output: string; isError: boolean } {
  const prompt = getCliPrompt(device);
  const cmd = rawCommand.trim();
  const next = structuredClone(device);

  if (!cmd) {
    return { updated: next, output: '', isError: false };
  }

  next.history.push(cmd);
  const args = cmd.split(/\s+/);
  const root = args[0].toLowerCase();
  const lower = cmd.toLowerCase();

  let output = '';
  let isError = false;

  const finish = () => {
    next.transcript.push({ prompt, command: cmd, output, isError });
    return { updated: next, output, isError };
  };

  // Context help
  if (cmd === '?' || cmd === 'help') {
    output = `Available commands in ${next.mode}:\n  ${getModeCompletions(next).join('\n  ')}`;
    return finish();
  }

  // Support `do <cmd>` in any config mode
  if (root === 'do' && next.mode !== 'user_exec' && next.mode !== 'privileged_exec') {
    const innerCmd = cmd.slice(3).trim();
    const showOut = runShowCommand(next, innerCmd, allDevices);
    if (showOut !== null) {
      output = showOut;
      return finish();
    }
    if (innerCmd.toLowerCase().startsWith('ping ') && innerCmd.split(/\s+/)[1]) {
      output = runPing(next, innerCmd.split(/\s+/)[1], allDevices);
      return finish();
    }
    if (innerCmd.toLowerCase().startsWith('wr') || innerCmd.toLowerCase().startsWith('copy run')) {
      next.config.savedStartup = true;
      output = 'Building configuration...\n[OK]';
      return finish();
    }
    output = `% Invalid input detected at '^' marker.`;
    isError = true;
    return finish();
  }

  // ── User EXEC ──
  if (next.mode === 'user_exec') {
    if (root === 'enable' || root === 'en') {
      next.mode = 'privileged_exec';
      return finish();
    }
    if (root === 'ping' && args[1]) {
      output = runPing(next, args[1], allDevices);
      return finish();
    }
    if (root === 'show' || root === 'sh') {
      const res = runShowCommand(next, cmd, allDevices);
      if (res !== null) {
        output = res;
        return finish();
      }
    }
    output = `% Unknown command or insufficient privilege. Type "enable" to enter Privileged EXEC.`;
    isError = true;
    return finish();
  }

  // ── Privileged EXEC ──
  if (next.mode === 'privileged_exec') {
    if (lower === 'disable' || lower === 'exit') {
      next.mode = 'user_exec';
      return finish();
    }
    if (lower === 'conf t' || lower === 'configure terminal' || lower === 'config t') {
      next.mode = 'global_config';
      output = 'Enter configuration commands, one per line. End with CNTL/Z.';
      return finish();
    }
    if (lower === 'wr' || lower === 'write' || lower === 'write memory' || lower.startsWith('copy run')) {
      next.config.savedStartup = true;
      output = 'Building configuration...\n[OK]';
      return finish();
    }
    if (root === 'ping' && args[1]) {
      output = runPing(next, args[1], allDevices);
      return finish();
    }
    if (root === 'show' || root === 'sh') {
      const res = runShowCommand(next, cmd, allDevices);
      if (res !== null) {
        output = res;
        return finish();
      }
    }
    output = `% Invalid input detected at '${cmd}'. Type '?' for valid commands.`;
    isError = true;
    return finish();
  }

  // Global `end` shortcut
  if (lower === 'end') {
    next.mode = 'privileged_exec';
    next.currentInterface = null;
    next.currentLine = null;
    next.currentVlan = null;
    next.currentDhcpPool = null;
    next.currentAcl = null;
    output = `%SYS-5-CONFIG_I: Configured from console by console`;
    return finish();
  }

  // ── Global Config ──
  if (next.mode === 'global_config') {
    if (lower === 'exit') {
      next.mode = 'privileged_exec';
      return finish();
    }
    if (root === 'hostname' && args[1]) {
      next.config.hostname = args[1];
      return finish();
    }
    if (lower === 'no ip domain-lookup') {
      next.config.domainLookupDisabled = true;
      return finish();
    }
    if (lower.startsWith('ip domain-name ') && args[2]) {
      next.config.domainName = args[2];
      return finish();
    }
    if (lower.startsWith('enable secret ') && args[2]) {
      next.config.enableSecret = args.slice(2).join(' ');
      return finish();
    }
    if (root === 'username' && args[1] && lower.includes('secret')) {
      const secretIdx = args.findIndex((a) => a.toLowerCase() === 'secret');
      if (args[secretIdx + 1]) {
        next.config.users[args[1]] = args[secretIdx + 1];
        return finish();
      }
    }
    if (lower.startsWith('crypto key generate rsa')) {
      if (!next.config.domainName) {
        output = '% Please define a domain-name first (ip domain-name <name>).';
        isError = true;
        return finish();
      }
      const modIdx = args.findIndex((a) => a.toLowerCase() === 'modulus');
      const bits = modIdx !== -1 && args[modIdx + 1] ? Number(args[modIdx + 1]) : 2048;
      next.config.rsaKeyBits = Number.isFinite(bits) ? bits : 2048;
      output = `Generating ${next.config.rsaKeyBits} bit RSA keys...\n[OK]`;
      return finish();
    }
    if (lower === 'ip ssh version 2') {
      next.config.sshVersion2 = true;
      return finish();
    }
    if (lower === 'service password-encryption') {
      next.config.passwordEncryption = true;
      return finish();
    }
    if (lower === 'ipv6 unicast-routing') {
      next.config.ipv6UnicastRouting = true;
      return finish();
    }
    if (lower === 'restconf') {
      next.config.restconfEnabled = true;
      return finish();
    }
    if (lower === 'netconf-yang') {
      next.config.netconfEnabled = true;
      return finish();
    }
    if (lower.startsWith('banner motd ')) {
      const rest = cmd.slice('banner motd '.length).trim();
      const delim = rest[0];
      const stripped = rest.length >= 2 && rest.endsWith(delim) ? rest.slice(1, -1) : rest;
      next.config.bannerMotd = stripped;
      return finish();
    }
    if (root === 'interface' || root === 'int') {
      if (!args[1]) {
        output = '% Incomplete command.';
        isError = true;
        return finish();
      }
      const ifaceName = expandInterfaceName(args.slice(1).join(''));
      if (!next.config.interfaces[ifaceName]) {
        next.config.interfaces[ifaceName] = createDefaultInterface(ifaceName);
        if (ifaceName.includes('.')) {
          next.config.interfaces[ifaceName].shutdown = false;
        }
      }
      next.currentInterface = ifaceName;
      next.mode = ifaceName.includes('.') ? 'subif_config' : 'if_config';
      return finish();
    }
    if (root === 'vlan' && args[1] && /^\d+$/.test(args[1])) {
      const vid = Number(args[1]);
      if (!next.config.vlans[vid]) {
        next.config.vlans[vid] = { name: `VLAN${String(vid).padStart(4, '0')}` };
      }
      next.currentVlan = vid;
      next.mode = 'vlan_config';
      return finish();
    }
    if (root === 'line' && args[1]) {
      const lineKey = args.slice(1).join(' ').toLowerCase();
      if (!next.config.lines[lineKey]) {
        next.config.lines[lineKey] = createDefaultLine();
      }
      next.currentLine = lineKey;
      next.mode = 'line_config';
      return finish();
    }
    if (lower.startsWith('router ospf ') && args[2] && /^\d+$/.test(args[2])) {
      next.config.ospf.processId = Number(args[2]);
      next.mode = 'router_ospf';
      return finish();
    }
    if (lower.startsWith('ip route ') && args.length >= 5) {
      if (!isValidIpv4(args[2]) || !isValidIpv4(args[3])) {
        output = '% Invalid network or subnet mask.';
        isError = true;
        return finish();
      }
      next.config.staticRoutes.push({
        network: args[2],
        mask: args[3],
        nextHop: args[4],
        ad: args[5] && /^\d+$/.test(args[5]) ? Number(args[5]) : 1,
      });
      return finish();
    }
    if (lower.startsWith('spanning-tree mode ')) {
      const modeVal = args[2]?.toLowerCase();
      if (modeVal === 'rapid-pvst' || modeVal === 'pvst') {
        next.config.stpMode = modeVal;
        return finish();
      }
    }
    if (lower.startsWith('spanning-tree vlan ') && lower.includes('priority')) {
      const prioIdx = args.findIndex((a) => a.toLowerCase() === 'priority');
      const prio = Number(args[prioIdx + 1]);
      if (Number.isInteger(prio) && prio >= 0 && prio <= 61440 && prio % 4096 === 0) {
        next.config.stpPriority = prio;
        return finish();
      }
      output = '% Bridge priority must be in increments of 4096 (0..61440).';
      isError = true;
      return finish();
    }
    if (lower.startsWith('spanning-tree vlan ') && lower.includes('root primary')) {
      next.config.stpPriority = 4096;
      return finish();
    }
    if (lower.startsWith('ip dhcp excluded-address ') && args[3]) {
      next.config.dhcpExcluded.push(args.slice(3).join(' '));
      return finish();
    }
    if (lower.startsWith('ip dhcp pool ') && args[3]) {
      const poolName = args[3];
      if (!next.config.dhcpPools[poolName]) {
        next.config.dhcpPools[poolName] = {
          name: poolName,
          network: null,
          mask: null,
          defaultRouter: null,
          dnsServer: null,
          domainName: null,
        };
      }
      next.currentDhcpPool = poolName;
      next.mode = 'dhcp_pool';
      return finish();
    }
    if (lower.startsWith('ip nat inside source list ')) {
      const acl = args[5];
      const ifIdx = args.findIndex((a) => a.toLowerCase() === 'interface');
      if (acl && ifIdx !== -1 && args[ifIdx + 1]) {
        next.config.natInsideSource = {
          acl,
          interfaceName: expandInterfaceName(args[ifIdx + 1]),
          overload: lower.includes('overload'),
        };
        return finish();
      }
    }
    if (lower.startsWith('access-list ') && args.length >= 4) {
      const aclName = args[1];
      if (!next.config.acls[aclName]) next.config.acls[aclName] = [];
      const seq = (next.config.acls[aclName].length + 1) * 10;
      next.config.acls[aclName].push({
        seq,
        action: args[2].toLowerCase() === 'deny' ? 'deny' : 'permit',
        protocol: 'ip',
        source: args[3],
        destination: 'any',
        port: null,
        raw: args.slice(2).join(' '),
      });
      return finish();
    }
    if (lower.startsWith('ip access-list extended ') && args[3]) {
      const aclName = args[3];
      if (!next.config.acls[aclName]) next.config.acls[aclName] = [];
      next.currentAcl = aclName;
      next.mode = 'acl_config';
      return finish();
    }

    output = `% Invalid input detected at '${cmd}'.`;
    isError = true;
    return finish();
  }

  // ── Interface & Subinterface Config ──
  if (next.mode === 'if_config' || next.mode === 'subif_config') {
    if (lower === 'exit') {
      next.mode = 'global_config';
      next.currentInterface = null;
      return finish();
    }
    if ((root === 'interface' || root === 'int') && args[1]) {
      const ifaceName = expandInterfaceName(args.slice(1).join(''));
      if (!next.config.interfaces[ifaceName]) {
        next.config.interfaces[ifaceName] = createDefaultInterface(ifaceName);
        if (ifaceName.includes('.')) {
          next.config.interfaces[ifaceName].shutdown = false;
        }
      }
      next.currentInterface = ifaceName;
      next.mode = ifaceName.includes('.') ? 'subif_config' : 'if_config';
      return finish();
    }
    const iface = next.currentInterface ? next.config.interfaces[next.currentInterface] : null;
    if (!iface) {
      next.mode = 'global_config';
      return finish();
    }
    if (lower.startsWith('ip address ') && args[2] && args[3]) {
      if (!isValidIpv4(args[2]) || !isValidIpv4(args[3])) {
        output = '% Bad IP address or subnet mask.';
        isError = true;
        return finish();
      }
      iface.ip = args[2];
      iface.mask = args[3];
      return finish();
    }
    if (lower === 'no shutdown' || lower === 'no shut') {
      iface.shutdown = false;
      output = `%LINK-3-UPDOWN: Interface ${iface.name}, changed state to up`;
      return finish();
    }
    if (lower === 'shutdown' || lower === 'shut') {
      iface.shutdown = true;
      output = `%LINK-5-CHANGED: Interface ${iface.name}, changed state to administratively down`;
      return finish();
    }
    if (root === 'description' && args[1]) {
      iface.description = cmd.slice('description '.length);
      return finish();
    }
    if (lower.startsWith('encapsulation dot1q ') && args[2] && /^\d+$/.test(args[2])) {
      iface.encapsulationVlan = Number(args[2]);
      return finish();
    }
    if (lower === 'switchport mode access') {
      iface.switchportMode = 'access';
      return finish();
    }
    if (lower === 'switchport mode trunk') {
      iface.switchportMode = 'trunk';
      return finish();
    }
    if (lower.startsWith('switchport access vlan ') && args[3] && /^\d+$/.test(args[3])) {
      const vid = Number(args[3]);
      iface.accessVlan = vid;
      if (!next.config.vlans[vid]) {
        next.config.vlans[vid] = { name: `VLAN${String(vid).padStart(4, '0')}` };
        output = `% Access VLAN does not exist. Creating vlan ${vid}`;
      }
      return finish();
    }
    if (lower.startsWith('switchport trunk native vlan ') && args[4] && /^\d+$/.test(args[4])) {
      iface.nativeVlan = Number(args[4]);
      return finish();
    }
    if (lower.startsWith('switchport trunk allowed vlan ') && args[4]) {
      iface.trunkAllowedVlans = args.slice(4).join(' ');
      return finish();
    }
    if (lower === 'switchport port-security') {
      iface.portSecurity = true;
      return finish();
    }
    if (lower.startsWith('switchport port-security maximum ') && args[3]) {
      iface.psMax = Number(args[3]) || 1;
      return finish();
    }
    if (lower.startsWith('switchport port-security violation ') && args[3]) {
      const v = args[3].toLowerCase();
      if (v === 'shutdown' || v === 'restrict' || v === 'protect') {
        iface.psViolation = v;
        return finish();
      }
    }
    if (lower === 'switchport port-security mac-address sticky') {
      iface.psSticky = true;
      return finish();
    }
    if (lower === 'spanning-tree portfast') {
      iface.stpPortFast = true;
      return finish();
    }
    if (lower === 'spanning-tree bpduguard enable') {
      iface.stpBpduGuard = true;
      return finish();
    }
    if (lower === 'spanning-tree guard root') {
      iface.stpRootGuard = true;
      return finish();
    }
    if (lower === 'spanning-tree guard loop') {
      iface.stpLoopGuard = true;
      return finish();
    }
    if (lower.startsWith('channel-group ') && args[1] && args[3]) {
      const grp = Number(args[1]);
      const modeVal = args[3].toLowerCase();
      if (Number.isInteger(grp) && (modeVal === 'active' || modeVal === 'passive' || modeVal === 'on')) {
        iface.channelGroup = grp;
        iface.channelMode = modeVal;
        output = `Creating a port-channel interface Port-channel ${grp}`;
        return finish();
      }
    }
    if (lower === 'ip nat inside') {
      iface.natInside = true;
      return finish();
    }
    if (lower === 'ip nat outside') {
      iface.natOutside = true;
      return finish();
    }
    if (lower.startsWith('ip access-group ') && args[2] && args[3]) {
      if (args[3].toLowerCase() === 'in') iface.aclIn = args[2];
      else if (args[3].toLowerCase() === 'out') iface.aclOut = args[2];
      return finish();
    }
    if (lower.startsWith('ip ospf ') && lower.includes('area')) {
      const areaIdx = args.findIndex((a) => a.toLowerCase() === 'area');
      if (args[areaIdx + 1]) {
        iface.ospfArea = args[areaIdx + 1];
        if (next.config.ospf.processId === null) next.config.ospf.processId = Number(args[2]) || 1;
        return finish();
      }
    }

    output = `% Invalid interface command: '${cmd}'.`;
    isError = true;
    return finish();
  }

  // ── VLAN Config ──
  if (next.mode === 'vlan_config') {
    if (lower === 'exit') {
      next.mode = 'global_config';
      next.currentVlan = null;
      return finish();
    }
    if ((root === 'interface' || root === 'int') && args[1]) {
      const ifaceName = expandInterfaceName(args.slice(1).join(''));
      if (!next.config.interfaces[ifaceName]) {
        next.config.interfaces[ifaceName] = createDefaultInterface(ifaceName);
        if (ifaceName.includes('.')) {
          next.config.interfaces[ifaceName].shutdown = false;
        }
      }
      next.currentVlan = null;
      next.currentInterface = ifaceName;
      next.mode = ifaceName.includes('.') ? 'subif_config' : 'if_config';
      return finish();
    }
    if (root === 'vlan' && args[1] && /^\d+$/.test(args[1])) {
      const vid = Number(args[1]);
      if (!next.config.vlans[vid]) {
        next.config.vlans[vid] = { name: `VLAN${String(vid).padStart(4, '0')}` };
      }
      next.currentVlan = vid;
      return finish();
    }
    if (root === 'name' && args[1] && next.currentVlan !== null) {
      next.config.vlans[next.currentVlan] = { name: args[1] };
      return finish();
    }
    output = `% Invalid VLAN command: '${cmd}'.`;
    isError = true;
    return finish();
  }

  // ── Line Config ──
  if (next.mode === 'line_config') {
    if (lower === 'exit') {
      next.mode = 'global_config';
      next.currentLine = null;
      return finish();
    }
    const lineObj = next.currentLine ? next.config.lines[next.currentLine] : null;
    if (!lineObj) {
      next.mode = 'global_config';
      return finish();
    }
    if (lower.startsWith('exec-timeout ') && args[1]) {
      lineObj.execTimeout = args.slice(1).join(' ');
      return finish();
    }
    if (lower === 'logging synchronous') {
      lineObj.loggingSync = true;
      return finish();
    }
    if (lower === 'login local') {
      lineObj.loginLocal = true;
      return finish();
    }
    if (lower === 'transport input ssh') {
      lineObj.transportSsh = true;
      return finish();
    }
    if (root === 'password' && args[1]) {
      lineObj.password = args[1];
      return finish();
    }
    output = `% Invalid line command: '${cmd}'.`;
    isError = true;
    return finish();
  }

  // ── Router OSPF Config ──
  if (next.mode === 'router_ospf') {
    if (lower === 'exit') {
      next.mode = 'global_config';
      return finish();
    }
    if (root === 'router-id' && args[1] && isValidIpv4(args[1])) {
      next.config.ospf.routerId = args[1];
      return finish();
    }
    if (root === 'network' && args.length >= 5 && args[3].toLowerCase() === 'area') {
      next.config.ospf.networks.push({
        network: args[1],
        wildcard: args[2],
        area: args[4],
      });
      return finish();
    }
    if (lower === 'passive-interface default') {
      next.config.ospf.passiveDefault = true;
      return finish();
    }
    if (lower.startsWith('passive-interface ') && args[1]) {
      next.config.ospf.passiveInterfaces.push(expandInterfaceName(args[1]));
      return finish();
    }
    if (lower === 'default-information originate') {
      next.config.ospf.defaultOriginate = true;
      return finish();
    }
    output = `% Invalid OSPF command: '${cmd}'.`;
    isError = true;
    return finish();
  }

  // ── DHCP Pool Config ──
  if (next.mode === 'dhcp_pool') {
    if (lower === 'exit') {
      next.mode = 'global_config';
      next.currentDhcpPool = null;
      return finish();
    }
    const pool = next.currentDhcpPool ? next.config.dhcpPools[next.currentDhcpPool] : null;
    if (!pool) {
      next.mode = 'global_config';
      return finish();
    }
    if (root === 'network' && args[1] && args[2]) {
      pool.network = args[1];
      pool.mask = args[2];
      return finish();
    }
    if (root === 'default-router' && args[1]) {
      pool.defaultRouter = args[1];
      return finish();
    }
    if (root === 'dns-server' && args[1]) {
      pool.dnsServer = args[1];
      return finish();
    }
    if (root === 'domain-name' && args[1]) {
      pool.domainName = args[1];
      return finish();
    }
    output = `% Invalid DHCP pool command: '${cmd}'.`;
    isError = true;
    return finish();
  }

  // ── Extended ACL Config ──
  if (next.mode === 'acl_config') {
    if (lower === 'exit') {
      next.mode = 'global_config';
      next.currentAcl = null;
      return finish();
    }
    if ((root === 'permit' || root === 'deny') && args.length >= 4 && next.currentAcl) {
      const list = next.config.acls[next.currentAcl] ?? [];
      const seq = (list.length + 1) * 10;
      const eqIdx = args.findIndex((a) => a.toLowerCase() === 'eq');
      list.push({
        seq,
        action: root,
        protocol: args[1].toLowerCase(),
        source: args[2],
        destination: args[3],
        port: eqIdx !== -1 ? args[eqIdx + 1] ?? null : null,
        raw: cmd,
      });
      next.config.acls[next.currentAcl] = list;
      return finish();
    }
    output = `% Invalid ACL entry. Example: permit tcp 192.168.10.0 0.0.0.255 any eq 443`;
    isError = true;
    return finish();
  }

  output = `% Unrecognized command.`;
  isError = true;
  return finish();
}
