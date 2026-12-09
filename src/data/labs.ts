import type { MultiDeviceLab } from '../types';
import { createDeviceState } from '../engine/iosEngine';

export const MULTI_DEVICE_LABS: MultiDeviceLab[] = [
  {
    id: 'lab-ssh-baseline',
    domainId: 'foundations',
    title: 'Lab 01: Multi-Device SSHv2 & Hardening Baseline',
    difficulty: 'Foundation',
    estimatedMinutes: 8,
    summary:
      'Harden HQ-R1 and HQ-SW1 for secure remote management: set hostnames, disable DNS lookup, generate 2048-bit RSA keys, enforce SSHv2 on VTY lines, and save running-config.',
    nodes: [
      { id: 'r1', label: 'HQ-R1', role: 'router', x: 28, y: 45, subtitle: 'ISR 4321 · Core Router', configurable: true },
      { id: 'sw1', label: 'HQ-SW1', role: 'switch', x: 68, y: 45, subtitle: 'Catalyst 2960 · Access', configurable: true },
      { id: 'pc1', label: 'Admin-PC', role: 'pc', x: 68, y: 80, subtitle: '192.168.10.10/24', configurable: false, fixedIp: '192.168.10.10' },
    ],
    links: [
      { id: 'l1', from: 'r1', to: 'sw1', fromIf: 'Gig0/0/0', toIf: 'Gig0/1', kind: 'copper', label: '192.168.10.0/24' },
      { id: 'l2', from: 'sw1', to: 'pc1', fromIf: 'Fa0/1', toIf: 'NIC0', kind: 'copper', label: 'Access' },
    ],
    initialDevices: () => ({
      r1: createDeviceState('r1', 'Router', 'router'),
      sw1: createDeviceState('sw1', 'Switch', 'switch'),
    }),
    tasks: [
      {
        id: 'l1-t1',
        deviceId: 'r1',
        title: 'Rename Router & Disable DNS Lookup',
        instruction: 'On HQ-R1, set hostname to HQ-R1 and run no ip domain-lookup.',
        hint: 'en -> conf t -> hostname HQ-R1 -> no ip domain-lookup',
        xp: 60,
        check: (d) => d.r1.config.hostname === 'HQ-R1' && d.r1.config.domainLookupDisabled,
      },
      {
        id: 'l1-t2',
        deviceId: 'r1',
        title: 'Generate RSA Keys & Enable SSHv2',
        instruction: 'Set ip domain-name corp.local, generate 2048-bit RSA keys, and enable ip ssh version 2 on HQ-R1.',
        hint: 'ip domain-name corp.local -> crypto key generate rsa modulus 2048 -> ip ssh version 2',
        xp: 80,
        check: (d) => d.r1.config.domainName.length > 0 && d.r1.config.rsaKeyBits >= 2048 && d.r1.config.sshVersion2,
      },
      {
        id: 'l1-t3',
        deviceId: 'r1',
        title: 'Lock VTY Lines to Local SSH Only',
        instruction: 'Create a local user (username admin secret ...), enter line vty 0 4, set login local and transport input ssh.',
        hint: 'username admin secret Cisco123! -> line vty 0 4 -> login local -> transport input ssh',
        xp: 80,
        check: (d) =>
          Object.keys(d.r1.config.users).length > 0 &&
          d.r1.config.lines['vty 0 4']?.loginLocal &&
          d.r1.config.lines['vty 0 4']?.transportSsh,
      },
      {
        id: 'l1-t4',
        deviceId: 'sw1',
        title: 'Configure & Save HQ-SW1 Hostname',
        instruction: 'Click HQ-SW1 in the topology, set hostname HQ-SW1, and save with copy running-config startup-config (or wr).',
        hint: 'en -> conf t -> hostname HQ-SW1 -> end -> wr',
        xp: 60,
        check: (d) => d.sw1.config.hostname === 'HQ-SW1' && d.sw1.config.savedStartup,
      },
    ],
    solutionSteps: [
      {
        deviceId: 'r1',
        commands: [
          'enable',
          'configure terminal',
          'hostname HQ-R1',
          'no ip domain-lookup',
          'ip domain-name corp.local',
          'crypto key generate rsa modulus 2048',
          'ip ssh version 2',
          'username admin secret Cisco123!',
          'line vty 0 4',
          'login local',
          'transport input ssh',
          'end',
          'write memory',
        ],
      },
      {
        deviceId: 'sw1',
        commands: ['enable', 'configure terminal', 'hostname HQ-SW1', 'end', 'write memory'],
      },
    ],
  },
  {
    id: 'lab-vlan-stp-v11',
    domainId: 'access',
    title: 'Lab 02: VLAN Trunking, Rapid PVST+ & v1.1 STP Guards',
    difficulty: 'Associate',
    estimatedMinutes: 12,
    summary:
      'Segment SW1 and SW2 into VLAN 10 (SALES) and VLAN 20 (ENG), build an 802.1Q trunk with Native VLAN 99, elect SW1 as Rapid PVST+ Root Bridge, and apply BPDU Guard + Root Guard.',
    nodes: [
      { id: 'sw1', label: 'SW1 (Core)', role: 'switch', x: 30, y: 38, subtitle: 'Intended Root Bridge', configurable: true },
      { id: 'sw2', label: 'SW2 (Access)', role: 'switch', x: 70, y: 38, subtitle: 'Floor 2 Switch', configurable: true },
      { id: 'pc1', label: 'Sales-PC', role: 'pc', x: 30, y: 78, subtitle: 'VLAN 10 · Fa0/1', configurable: false },
      { id: 'pc2', label: 'Eng-PC', role: 'pc', x: 70, y: 78, subtitle: 'VLAN 20 · Fa0/1', configurable: false },
    ],
    links: [
      { id: 'l1', from: 'sw1', to: 'sw2', fromIf: 'Gig0/1', toIf: 'Gig0/1', kind: 'trunk', label: '802.1Q Trunk (Native 99)' },
      { id: 'l2', from: 'sw1', to: 'pc1', fromIf: 'Fa0/1', toIf: 'NIC0', kind: 'copper', label: 'VLAN 10' },
      { id: 'l3', from: 'sw2', to: 'pc2', fromIf: 'Fa0/1', toIf: 'NIC0', kind: 'copper', label: 'VLAN 20' },
    ],
    initialDevices: () => ({
      sw1: createDeviceState('sw1', 'SW1', 'switch'),
      sw2: createDeviceState('sw2', 'SW2', 'switch'),
    }),
    tasks: [
      {
        id: 'l2-t1',
        deviceId: 'sw1',
        title: 'Create VLAN 10 (SALES) & VLAN 20 (ENG) on SW1',
        instruction: 'Create VLAN 10 named SALES and VLAN 20 named ENG on SW1.',
        hint: 'en -> conf t -> vlan 10 -> name SALES -> vlan 20 -> name ENG',
        xp: 60,
        check: (d) =>
          d.sw1.config.vlans[10]?.name.toUpperCase() === 'SALES' &&
          d.sw1.config.vlans[20]?.name.toUpperCase() === 'ENG',
      },
      {
        id: 'l2-t2',
        deviceId: 'sw1',
        title: 'Configure 802.1Q Trunk with Native VLAN 99 on SW1 Gig0/1',
        instruction: 'Set GigabitEthernet0/1 to trunk mode with native vlan 99.',
        hint: 'int gi0/1 -> switchport mode trunk -> switchport trunk native vlan 99',
        xp: 70,
        check: (d) =>
          d.sw1.config.interfaces['GigabitEthernet0/1']?.switchportMode === 'trunk' &&
          d.sw1.config.interfaces['GigabitEthernet0/1']?.nativeVlan === 99,
      },
      {
        id: 'l2-t3',
        deviceId: 'sw1',
        title: 'Elect SW1 as Rapid PVST+ Root & Enable Root Guard',
        instruction: 'Enable spanning-tree mode rapid-pvst, set vlan 1 priority 4096 (or root primary), and enable spanning-tree guard root on Gig0/1.',
        hint: 'spanning-tree mode rapid-pvst -> spanning-tree vlan 1 priority 4096 -> int gi0/1 -> spanning-tree guard root',
        xp: 90,
        check: (d) =>
          d.sw1.config.stpMode === 'rapid-pvst' &&
          d.sw1.config.stpPriority <= 4096 &&
          d.sw1.config.interfaces['GigabitEthernet0/1']?.stpRootGuard === true,
      },
      {
        id: 'l2-t4',
        deviceId: 'sw2',
        title: 'Assign Access Port + PortFast + BPDU Guard on SW2 Fa0/1',
        instruction: 'Switch to SW2, put FastEthernet0/1 into access VLAN 20, and enable PortFast and BPDU Guard.',
        hint: 'int fa0/1 -> switchport mode access -> switchport access vlan 20 -> spanning-tree portfast -> spanning-tree bpduguard enable',
        xp: 90,
        check: (d) => {
          const i = d.sw2.config.interfaces['FastEthernet0/1'];
          return Boolean(i && i.switchportMode === 'access' && i.accessVlan === 20 && i.stpPortFast && i.stpBpduGuard);
        },
      },
    ],
    solutionSteps: [
      {
        deviceId: 'sw1',
        commands: [
          'enable',
          'configure terminal',
          'vlan 10',
          'name SALES',
          'vlan 20',
          'name ENG',
          'exit',
          'spanning-tree mode rapid-pvst',
          'spanning-tree vlan 1 priority 4096',
          'interface GigabitEthernet0/1',
          'switchport mode trunk',
          'switchport trunk native vlan 99',
          'spanning-tree guard root',
          'end',
        ],
      },
      {
        deviceId: 'sw2',
        commands: [
          'enable',
          'configure terminal',
          'interface GigabitEthernet0/1',
          'switchport mode trunk',
          'switchport trunk native vlan 99',
          'interface FastEthernet0/1',
          'switchport mode access',
          'switchport access vlan 20',
          'spanning-tree portfast',
          'spanning-tree bpduguard enable',
          'end',
        ],
      },
    ],
  },
  {
    id: 'lab-ospf-multi-router',
    domainId: 'connectivity',
    title: 'Lab 03: Two-Router Single-Area OSPFv2 Adjacency',
    difficulty: 'Associate',
    estimatedMinutes: 12,
    summary:
      'Configure point-to-point Layer 3 addressing on R1 and R2 (10.0.12.0/30), establish an OSPF Area 0 adjacency with explicit Router IDs, and verify reachability with ping.',
    nodes: [
      { id: 'r1', label: 'HQ-R1', role: 'router', x: 28, y: 50, subtitle: 'RID 1.1.1.1 · 10.0.12.1/30', configurable: true },
      { id: 'r2', label: 'BRANCH-R2', role: 'router', x: 72, y: 50, subtitle: 'RID 2.2.2.2 · 10.0.12.2/30', configurable: true },
    ],
    links: [
      { id: 'l1', from: 'r1', to: 'r2', fromIf: 'Gig0/0/0', toIf: 'Gig0/0/0', kind: 'fiber', label: '10.0.12.0/30 · OSPF Area 0' },
    ],
    initialDevices: () => ({
      r1: createDeviceState('r1', 'HQ-R1', 'router'),
      r2: createDeviceState('r2', 'BRANCH-R2', 'router'),
    }),
    tasks: [
      {
        id: 'l3-t1',
        deviceId: 'r1',
        title: 'Configure R1 Gig0/0/0 (10.0.12.1/30) & Bring Up',
        instruction: 'On HQ-R1, assign 10.0.12.1 255.255.255.252 to GigabitEthernet0/0/0 and run no shutdown.',
        hint: 'en -> conf t -> int gi0/0/0 -> ip address 10.0.12.1 255.255.255.252 -> no shut',
        xp: 70,
        check: (d) => {
          const i = d.r1.config.interfaces['GigabitEthernet0/0/0'];
          return Boolean(i && i.ip === '10.0.12.1' && i.mask === '255.255.255.252' && !i.shutdown);
        },
      },
      {
        id: 'l3-t2',
        deviceId: 'r2',
        title: 'Configure R2 Gig0/0/0 (10.0.12.2/30) & Bring Up',
        instruction: 'Switch to BRANCH-R2, assign 10.0.12.2 255.255.255.252 to GigabitEthernet0/0/0 and run no shutdown.',
        hint: 'en -> conf t -> int gi0/0/0 -> ip address 10.0.12.2 255.255.255.252 -> no shut',
        xp: 70,
        check: (d) => {
          const i = d.r2.config.interfaces['GigabitEthernet0/0/0'];
          return Boolean(i && i.ip === '10.0.12.2' && i.mask === '255.255.255.252' && !i.shutdown);
        },
      },
      {
        id: 'l3-t3',
        deviceId: 'r1',
        title: 'Enable OSPF Area 0 on HQ-R1 (RID 1.1.1.1)',
        instruction: 'Enter router ospf 1, set router-id 1.1.1.1, and advertise 10.0.12.0 0.0.0.3 area 0.',
        hint: 'router ospf 1 -> router-id 1.1.1.1 -> network 10.0.12.0 0.0.0.3 area 0',
        xp: 80,
        check: (d) =>
          d.r1.config.ospf.processId !== null &&
          d.r1.config.ospf.routerId === '1.1.1.1' &&
          d.r1.config.ospf.networks.some((n) => n.area === '0'),
      },
      {
        id: 'l3-t4',
        deviceId: 'r2',
        title: 'Enable OSPF Area 0 on BRANCH-R2 (RID 2.2.2.2)',
        instruction: 'On BRANCH-R2, configure router ospf 1, router-id 2.2.2.2, and advertise 10.0.12.0 0.0.0.3 area 0. Then run show ip ospf neighbor!',
        hint: 'router ospf 1 -> router-id 2.2.2.2 -> network 10.0.12.0 0.0.0.3 area 0',
        xp: 90,
        check: (d) =>
          d.r2.config.ospf.processId !== null &&
          d.r2.config.ospf.routerId === '2.2.2.2' &&
          d.r2.config.ospf.networks.some((n) => n.area === '0'),
      },
    ],
    solutionSteps: [
      {
        deviceId: 'r1',
        commands: [
          'enable',
          'configure terminal',
          'interface GigabitEthernet0/0/0',
          'ip address 10.0.12.1 255.255.255.252',
          'no shutdown',
          'exit',
          'router ospf 1',
          'router-id 1.1.1.1',
          'network 10.0.12.0 0.0.0.3 area 0',
          'end',
        ],
      },
      {
        deviceId: 'r2',
        commands: [
          'enable',
          'configure terminal',
          'interface GigabitEthernet0/0/0',
          'ip address 10.0.12.2 255.255.255.252',
          'no shutdown',
          'exit',
          'router ospf 1',
          'router-id 2.2.2.2',
          'network 10.0.12.0 0.0.0.3 area 0',
          'end',
          'show ip ospf neighbor',
          'ping 10.0.12.1',
        ],
      },
    ],
  },
  {
    id: 'lab-nat-dhcp',
    domainId: 'services',
    title: 'Lab 04: Edge Router DHCP Server & PAT Overload',
    difficulty: 'Associate',
    estimatedMinutes: 10,
    summary:
      'Turn EDGE-R1 into an internal DHCP server for 192.168.10.0/24 and translate outbound LAN traffic to the WAN interface using PAT Overload.',
    nodes: [
      { id: 'edge', label: 'EDGE-R1', role: 'router', x: 50, y: 45, subtitle: 'NAT + DHCP Gateway', configurable: true },
      { id: 'lan', label: 'Office LAN', role: 'pc', x: 20, y: 72, subtitle: '192.168.10.0/24', configurable: false },
      { id: 'isp', label: 'ISP Cloud', role: 'server', x: 80, y: 72, subtitle: '203.0.113.1', configurable: false },
    ],
    links: [
      { id: 'l1', from: 'lan', to: 'edge', fromIf: 'Switch', toIf: 'Gig0/0/0', kind: 'copper', label: 'NAT Inside' },
      { id: 'l2', from: 'edge', to: 'isp', fromIf: 'Gig0/0/1', toIf: 'WAN', kind: 'fiber', label: 'NAT Outside' },
    ],
    initialDevices: () => {
      const edge = createDeviceState('edge', 'EDGE-R1', 'router');
      edge.config.interfaces['GigabitEthernet0/0/0'].ip = '192.168.10.1';
      edge.config.interfaces['GigabitEthernet0/0/0'].mask = '255.255.255.0';
      edge.config.interfaces['GigabitEthernet0/0/0'].shutdown = false;
      edge.config.interfaces['GigabitEthernet0/0/1'].ip = '203.0.113.2';
      edge.config.interfaces['GigabitEthernet0/0/1'].mask = '255.255.255.252';
      edge.config.interfaces['GigabitEthernet0/0/1'].shutdown = false;
      return { edge };
    },
    tasks: [
      {
        id: 'l4-t1',
        deviceId: 'edge',
        title: 'Create DHCP Pool OFFICE for 192.168.10.0/24',
        instruction: 'Configure ip dhcp pool OFFICE with network 192.168.10.0 255.255.255.0 and default-router 192.168.10.1.',
        hint: 'ip dhcp pool OFFICE -> network 192.168.10.0 255.255.255.0 -> default-router 192.168.10.1',
        xp: 80,
        check: (d) =>
          Object.values(d.edge.config.dhcpPools).some(
            (p) => p.network === '192.168.10.0' && p.defaultRouter === '192.168.10.1',
          ),
      },
      {
        id: 'l4-t2',
        deviceId: 'edge',
        title: 'Tag NAT Inside (Gig0/0/0) & Outside (Gig0/0/1)',
        instruction: 'Mark GigabitEthernet0/0/0 as ip nat inside and GigabitEthernet0/0/1 as ip nat outside.',
        hint: 'int gi0/0/0 -> ip nat inside -> int gi0/0/1 -> ip nat outside',
        xp: 70,
        check: (d) =>
          d.edge.config.interfaces['GigabitEthernet0/0/0']?.natInside &&
          d.edge.config.interfaces['GigabitEthernet0/0/1']?.natOutside,
      },
      {
        id: 'l4-t3',
        deviceId: 'edge',
        title: 'Configure PAT Overload Rule',
        instruction: 'Create access-list 1 permit 192.168.10.0 0.0.0.255 and bind ip nat inside source list 1 interface GigabitEthernet0/0/1 overload.',
        hint: 'access-list 1 permit 192.168.10.0 0.0.0.255 -> ip nat inside source list 1 interface gi0/0/1 overload',
        xp: 90,
        check: (d) =>
          Boolean(d.edge.config.natInsideSource?.overload) &&
          Object.keys(d.edge.config.acls).length > 0,
      },
    ],
    solutionSteps: [
      {
        deviceId: 'edge',
        commands: [
          'enable',
          'configure terminal',
          'ip dhcp excluded-address 192.168.10.1 192.168.10.10',
          'ip dhcp pool OFFICE',
          'network 192.168.10.0 255.255.255.0',
          'default-router 192.168.10.1',
          'dns-server 8.8.8.8',
          'exit',
          'interface GigabitEthernet0/0/0',
          'ip nat inside',
          'interface GigabitEthernet0/0/1',
          'ip nat outside',
          'exit',
          'access-list 1 permit 192.168.10.0 0.0.0.255',
          'ip nat inside source list 1 interface GigabitEthernet0/0/1 overload',
          'end',
        ],
      },
    ],
  },
  {
    id: 'lab-acl-portsec',
    domainId: 'security',
    title: 'Lab 05: Extended ACL Filtering & Switch Port Security',
    difficulty: 'Exam-Ready',
    estimatedMinutes: 12,
    summary:
      'Deploy a Named Extended ACL on SEC-R1 to block Telnet while permitting all other traffic, and lock down SEC-SW1 access ports with Sticky Port Security.',
    nodes: [
      { id: 'r1', label: 'SEC-R1', role: 'router', x: 32, y: 48, subtitle: 'Extended ACL Edge', configurable: true },
      { id: 'sw1', label: 'SEC-SW1', role: 'switch', x: 68, y: 48, subtitle: 'Port Security Switch', configurable: true },
    ],
    links: [
      { id: 'l1', from: 'r1', to: 'sw1', fromIf: 'Gig0/0/0', toIf: 'Gig0/1', kind: 'copper', label: 'ACL Inbound' },
    ],
    initialDevices: () => ({
      r1: createDeviceState('r1', 'SEC-R1', 'router'),
      sw1: createDeviceState('sw1', 'SEC-SW1', 'switch'),
    }),
    tasks: [
      {
        id: 'l5-t1',
        deviceId: 'r1',
        title: 'Build Named Extended ACL BLOCK_TELNET',
        instruction: 'On SEC-R1, create ip access-list extended BLOCK_TELNET that denies TCP port 23 and permits ip any any.',
        hint: 'ip access-list extended BLOCK_TELNET -> deny tcp any any eq 23 -> permit ip any any',
        xp: 80,
        check: (d) => {
          const rules = d.r1.config.acls['BLOCK_TELNET'] ?? [];
          return rules.some((r) => r.action === 'deny' && r.port === '23') && rules.some((r) => r.action === 'permit');
        },
      },
      {
        id: 'l5-t2',
        deviceId: 'r1',
        title: 'Apply BLOCK_TELNET Inbound on Gig0/0/0',
        instruction: 'Bind BLOCK_TELNET inbound on GigabitEthernet0/0/0.',
        hint: 'int gi0/0/0 -> ip access-group BLOCK_TELNET in',
        xp: 60,
        check: (d) => d.r1.config.interfaces['GigabitEthernet0/0/0']?.aclIn === 'BLOCK_TELNET',
      },
      {
        id: 'l5-t3',
        deviceId: 'sw1',
        title: 'Enable Sticky Port Security (Max 2, Restrict) on SEC-SW1 Fa0/1',
        instruction: 'On SEC-SW1 FastEthernet0/1, set switchport mode access, enable port-security, max 2, violation restrict, and mac-address sticky.',
        hint: 'int fa0/1 -> switchport mode access -> switchport port-security -> switchport port-security maximum 2 -> switchport port-security violation restrict -> switchport port-security mac-address sticky',
        xp: 100,
        check: (d) => {
          const i = d.sw1.config.interfaces['FastEthernet0/1'];
          return Boolean(i && i.switchportMode === 'access' && i.portSecurity && i.psMax === 2 && i.psViolation === 'restrict' && i.psSticky);
        },
      },
    ],
    solutionSteps: [
      {
        deviceId: 'r1',
        commands: [
          'enable',
          'configure terminal',
          'ip access-list extended BLOCK_TELNET',
          'deny tcp any any eq 23',
          'permit ip any any',
          'exit',
          'interface GigabitEthernet0/0/0',
          'ip access-group BLOCK_TELNET in',
          'end',
        ],
      },
      {
        deviceId: 'sw1',
        commands: [
          'enable',
          'configure terminal',
          'interface FastEthernet0/1',
          'switchport mode access',
          'switchport port-security',
          'switchport port-security maximum 2',
          'switchport port-security violation restrict',
          'switchport port-security mac-address sticky',
          'end',
        ],
      },
    ],
  },
  {
    id: 'lab-programmability',
    domainId: 'automation',
    title: 'Lab 06: Model-Driven Programmability (RESTCONF / NETCONF)',
    difficulty: 'Foundation',
    estimatedMinutes: 6,
    summary:
      'Prepare CORE-AUTO-R1 for Ansible and Terraform automation by enabling RESTCONF, NETCONF-YANG, and SSHv2 management.',
    nodes: [
      { id: 'r1', label: 'CORE-AUTO-R1', role: 'router', x: 64, y: 50, subtitle: 'IOS XE · RESTCONF/YANG', configurable: true },
      { id: 'ctrl', label: 'Automation Host', role: 'server', x: 28, y: 50, subtitle: 'Ansible + Terraform', configurable: false },
    ],
    links: [
      { id: 'l1', from: 'ctrl', to: 'r1', fromIf: 'eth0', toIf: 'Gig0/0/0', kind: 'fiber', label: 'HTTPS 443 / SSH 830' },
    ],
    initialDevices: () => ({
      r1: createDeviceState('r1', 'CORE-AUTO-R1', 'router'),
    }),
    tasks: [
      {
        id: 'l6-t1',
        deviceId: 'r1',
        title: 'Enable RESTCONF & NETCONF-YANG',
        instruction: 'In global config on CORE-AUTO-R1, enable both restconf and netconf-yang.',
        hint: 'en -> conf t -> restconf -> netconf-yang',
        xp: 80,
        check: (d) => d.r1.config.restconfEnabled && d.r1.config.netconfEnabled,
      },
      {
        id: 'l6-t2',
        deviceId: 'r1',
        title: 'Configure Management IP & Save Startup-Config',
        instruction: 'Assign 10.10.10.1 255.255.255.0 to GigabitEthernet0/0/0, run no shutdown, and save config.',
        hint: 'int gi0/0/0 -> ip address 10.10.10.1 255.255.255.0 -> no shut -> end -> wr',
        xp: 70,
        check: (d) => {
          const i = d.r1.config.interfaces['GigabitEthernet0/0/0'];
          return Boolean(i && i.ip === '10.10.10.1' && !i.shutdown && d.r1.config.savedStartup);
        },
      },
    ],
    solutionSteps: [
      {
        deviceId: 'r1',
        commands: [
          'enable',
          'configure terminal',
          'restconf',
          'netconf-yang',
          'interface GigabitEthernet0/0/0',
          'ip address 10.10.10.1 255.255.255.0',
          'no shutdown',
          'end',
          'write memory',
        ],
      },
    ],
  },
];
