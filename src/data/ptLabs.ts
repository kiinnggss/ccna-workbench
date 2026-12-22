import {
  createPtNode,
  evaluateLinkStatus,
  runIosOnPtNode,
  type LinkEndpointStatus,
} from '../engine/packetTracerEngine';
import type { PtGuidedLab, PtNode, PtTopologyState } from '../engine/packetTracerTypes';

function applyCommands(node: PtNode, commands: string[], allNodes: PtNode[]): PtNode {
  let current = node;
  for (const cmd of commands) {
    current = runIosOnPtNode(current, cmd, allNodes).node;
  }
  return current;
}

function linkIsUp(state: PtTopologyState, predicate: (a: PtNode, b: PtNode, cable: string) => boolean): boolean {
  return state.links.some((l) => {
    const a = state.nodes.find((n) => n.id === l.fromNodeId);
    const b = state.nodes.find((n) => n.id === l.toNodeId);
    if (!a || !b) return false;
    const status = evaluateLinkStatus(l, state.nodes);
    const ok: LinkEndpointStatus = status.fromStatus;
    return ok === 'up' && (predicate(a, b, l.cableType) || predicate(b, a, l.cableType));
  });
}

export const PT_GUIDED_LABS: PtGuidedLab[] = [
  {
    id: 'pt-lab-star-topology',
    lessonId: 'unit1-topologies',
    domainId: 'fundamentals',
    title: 'Lab 01: Build a Star Office LAN',
    difficulty: 'Foundation',
    mode: 'build-from-scratch',
    plainGoal: 'Plug two desk PCs and an office printer into one central switch so they can talk to each other.',
    summary:
      'Build an office Star topology from scratch: place a Catalyst 2960 Switch, two PCs, and a Printer, wire them with Copper Straight-Through cables, set 192.168.1.x addresses, and send a test packet.',
    recommendedDevices: ['cat-2960', 'pc-pt', 'printer-pt'],
    initialTopology: () => ({
      nodes: [],
      links: [],
      zones: [
        {
          id: 'z-office-1',
          label: 'Office Floor LAN',
          sublabel: '192.168.1.0/24',
          x: 12,
          y: 16,
          width: 76,
          height: 70,
          tone: 'sage',
        },
      ],
    }),
    objectives: [
      {
        id: 'pt1-t1',
        title: 'Place a central Switch on the desk',
        why: 'A switch acts like an office reception desk. Every computer plugs into it so they can share one local network.',
        instruction: 'Open Network Devices → Switches in the bottom drawer and click 2960 to place it on the canvas.',
        hint: 'Bottom tray → Network Devices → Switches → 2960',
        focusTool: 'tray',
        xp: 50,
        check: (s) => s.nodes.some((n) => n.modelId === 'cat-2960' || n.modelId === 'cat-3560'),
      },
      {
        id: 'pt1-t2',
        title: 'Add at least two office devices',
        why: 'A network needs endpoints that actually send and receive data, like desktop PCs, laptops, and printers.',
        instruction: 'Switch the bottom drawer to End Devices and click Desktop PC twice, plus Printer if you want one.',
        hint: 'Bottom tray → End Devices → Desktop PC and Printer',
        focusTool: 'tray',
        xp: 50,
        check: (s) => s.nodes.filter((n) => ['pc-pt', 'laptop-pt', 'printer-pt'].includes(n.modelId)).length >= 2,
      },
      {
        id: 'pt1-t3',
        title: 'Plug your devices into the switch with Straight-Through cables',
        why: 'Computers and switches use opposite transmit and receive pins, so a Copper Straight-Through cable connects them cleanly.',
        instruction: 'Click Connections → Straight, click the Switch, pick a port, then click a PC. Repeat for at least 2 cables.',
        hint: 'Connections → Straight → click Switch → click PC',
        focusTool: 'cable',
        xp: 60,
        check: (s) =>
          s.links.filter((l) => l.cableType === 'straight' && evaluateLinkStatus(l, s.nodes).fromStatus === 'up').length >= 2,
      },
      {
        id: 'pt1-t4',
        title: 'Give each PC an address and send a test packet',
        why: 'Devices on the same local street need unique numbers like 192.168.1.10 and 192.168.1.11 before they can reach each other.',
        instruction: 'Click each PC → Desktop → IP Configuration to enter 192.168.1.10 and 192.168.1.11, then click Send Packet on the left rail and click both PCs.',
        hint: 'Click PC0 → Desktop → IP Config → 192.168.1.10 / 255.255.255.0; repeat with 192.168.1.11; use Send Packet.',
        focusTool: 'pdu',
        xp: 80,
        check: (_s, ev) => ev.some((e) => e.protocol === 'ICMP' && e.status === 'delivered'),
      },
    ],
    autoBuild: () => {
      const sw = createPtNode('cat-2960', 50, 32, { id: 'sw0', name: 'Office-SW0' });
      const pc0 = createPtNode('pc-pt', 25, 68, { id: 'pc0', name: 'PC-Sales', ip: '192.168.1.10', mask: '255.255.255.0' });
      const pc1 = createPtNode('pc-pt', 50, 74, { id: 'pc1', name: 'PC-Design', ip: '192.168.1.11', mask: '255.255.255.0' });
      const prn = createPtNode('printer-pt', 75, 68, { id: 'prn0', name: 'Laser-Printer', ip: '192.168.1.20', mask: '255.255.255.0' });
      return {
        topology: {
          nodes: [sw, pc0, pc1, prn],
          links: [
            { id: 'l-1', fromNodeId: 'sw0', fromPort: 'FastEthernet0/1', toNodeId: 'pc0', toPort: 'FastEthernet0', cableType: 'straight' },
            { id: 'l-2', fromNodeId: 'sw0', fromPort: 'FastEthernet0/2', toNodeId: 'pc1', toPort: 'FastEthernet0', cableType: 'straight' },
            { id: 'l-3', fromNodeId: 'sw0', fromPort: 'FastEthernet0/3', toNodeId: 'prn0', toPort: 'FastEthernet0', cableType: 'straight' },
          ],
          zones: [
            {
              id: 'z-office-1',
              label: 'Office Floor LAN',
              sublabel: '192.168.1.0/24',
              x: 12,
              y: 16,
              width: 76,
              height: 70,
              tone: 'sage',
            },
          ],
        },
        sampleTrace: { srcId: 'pc0', dstId: 'prn0', protocol: 'ICMP' },
      };
    },
  },
  {
    id: 'pt-lab-osi-simulation',
    lessonId: 'unit2-osi',
    domainId: 'fundamentals',
    title: 'Lab 02: Watch a Packet Cross Two Networks',
    difficulty: 'Foundation',
    mode: 'configure-and-trace',
    plainGoal: 'Send a message from Laptop0 on the Office network across Router0 to WebServer0 on the Server network, and see every hop clearly.',
    summary:
      'Trace a real packet from Laptop0 through Switch0 and Router0 to WebServer0, then switch to Simulation mode to inspect what happens at every layer.',
    initialTopology: () => {
      const lap = createPtNode('laptop-pt', 16, 54, { id: 'lap0', name: 'Laptop0', ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.1', dns: '10.0.0.10' });
      const sw = createPtNode('cat-2960', 38, 54, { id: 'sw0', name: 'Switch0' });
      let rtr = createPtNode('isr-4331', 62, 54, { id: 'rtr0', name: 'Router0' });
      const srv = createPtNode('server-pt', 84, 54, { id: 'srv0', name: 'WebServer0', ip: '10.0.0.10', mask: '255.255.255.0', gateway: '10.0.0.1', dns: '10.0.0.10' });
      rtr = applyCommands(
        rtr,
        [
          'enable',
          'conf t',
          'int gi0/0/0',
          'ip address 192.168.10.1 255.255.255.0',
          'no shut',
          'int gi0/0/1',
          'ip address 10.0.0.1 255.255.255.0',
          'no shut',
          'end',
        ],
        [rtr],
      );
      return {
        nodes: [lap, sw, rtr, srv],
        links: [
          { id: 'l-osi-1', fromNodeId: 'lap0', fromPort: 'FastEthernet0', toNodeId: 'sw0', toPort: 'FastEthernet0/1', cableType: 'straight' },
          { id: 'l-osi-2', fromNodeId: 'sw0', fromPort: 'GigabitEthernet0/1', toNodeId: 'rtr0', toPort: 'GigabitEthernet0/0/0', cableType: 'straight' },
          { id: 'l-osi-3', fromNodeId: 'rtr0', fromPort: 'GigabitEthernet0/0/1', toNodeId: 'srv0', toPort: 'FastEthernet0', cableType: 'crossover' },
        ],
        zones: [
          {
            id: 'z-lan-office',
            label: 'Office LAN',
            sublabel: '192.168.10.0/24',
            x: 6,
            y: 22,
            width: 44,
            height: 60,
            tone: 'sage',
          },
          {
            id: 'z-dmz-server',
            label: 'Server Network',
            sublabel: '10.0.0.0/24',
            x: 72,
            y: 22,
            width: 22,
            height: 60,
            tone: 'sand',
          },
        ],
      };
    },
    objectives: [
      {
        id: 'pt2-t1',
        title: 'Send a test message from Laptop0 to WebServer0',
        why: 'Laptop0 lives on street 192.168.10.x while WebServer0 lives on street 10.0.0.x. Watching a packet cross Router0 shows how two networks communicate.',
        instruction: 'Click Laptop0 → open Web Browser → click Go to load corp.local, OR click Send Packet on the left rail, then click Laptop0 and WebServer0.',
        hint: 'Click Laptop0 on the canvas → Web Browser → Go (or click Send Packet → Laptop0 → WebServer0).',
        focusNodeId: 'lap0',
        xp: 70,
        check: (_s, ev) => ev.some((e) => (e.protocol === 'ICMP' || e.protocol === 'HTTP') && e.status === 'delivered'),
      },
      {
        id: 'pt2-t2',
        title: 'Confirm Router0 bridges both networks',
        why: 'A router needs one active port facing each network so traffic can pass from the Office LAN to the Server Network.',
        instruction: 'Click Router0 to open its CLI and run show ip interface brief to confirm both GigabitEthernet ports are up.',
        hint: 'Click Router0 → CLI → show ip interface brief',
        focusNodeId: 'rtr0',
        xp: 50,
        check: (s) => {
          const r = s.nodes.find((n) => n.id === 'rtr0');
          return Boolean(
            r?.cli &&
              !r.cli.config.interfaces['GigabitEthernet0/0/0']?.shutdown &&
              !r.cli.config.interfaces['GigabitEthernet0/0/1']?.shutdown,
          );
        },
      },
    ],
    autoBuild: () => ({
      topology: PT_GUIDED_LABS[1].initialTopology(),
      sampleTrace: { srcId: 'lap0', dstId: 'srv0', protocol: 'HTTP' },
    }),
  },
  {
    id: 'pt-lab-console-ssh',
    lessonId: 'unit3-ios',
    domainId: 'foundations',
    title: 'Lab 03: First-Time Router Setup via Console & SSH',
    difficulty: 'Foundation',
    mode: 'configure-and-trace',
    plainGoal: 'Plug a Console cable from Admin-PC into a brand-new Router, open Terminal, name the router HQ-R1, and turn on encrypted SSH login.',
    summary:
      'Connect Admin-PC RS-232 to Router Console using a light-blue Console cable, open Admin-PC Terminal, rename it HQ-R1, disable DNS lookup, and enable SSHv2.',
    initialTopology: () => ({
      nodes: [
        createPtNode('pc-pt', 28, 54, { id: 'admin-pc', name: 'Admin-PC', ip: '192.168.1.50', mask: '255.255.255.0' }),
        createPtNode('isr-4321', 70, 54, { id: 'hq-r1', name: 'Router' }),
      ],
      links: [],
      zones: [
        {
          id: 'z-admin-desk',
          label: 'Engineer Desk',
          sublabel: 'Direct Serial Access',
          x: 14,
          y: 24,
          width: 28,
          height: 56,
          tone: 'sage',
        },
        {
          id: 'z-new-router',
          label: 'Unconfigured Rack',
          sublabel: 'Needs Console Setup',
          x: 56,
          y: 24,
          width: 28,
          height: 56,
          tone: 'sand',
        },
      ],
    }),
    objectives: [
      {
        id: 'pt3-t1',
        title: 'Plug a Console cable between Admin-PC and Router',
        why: 'A brand-new router has no IP address yet, so engineers plug a direct Console serial cable straight from their laptop into the router.',
        instruction: 'Open Connections in the bottom drawer → click Console → click Admin-PC (RS-232) → click Router (Console). Or open Admin-PC → Terminal and use the one-click connect button.',
        hint: 'Bottom tray → Connections → Console → Admin-PC RS-232 → Router Console',
        focusNodeId: 'admin-pc',
        focusTool: 'cable',
        xp: 60,
        check: (s) => linkIsUp(s, (_a, _b, c) => c === 'console'),
      },
      {
        id: 'pt3-t2',
        title: 'Name the router HQ-R1 and stop typo delays',
        why: 'Giving every device a clear name prevents mistakes, and turning off DNS lookup stops the router from freezing when you mistype a command.',
        instruction: 'Open Admin-PC → Desktop → Terminal → OK, then run enable, conf t, hostname HQ-R1, and no ip domain-lookup.',
        hint: 'en -> conf t -> hostname HQ-R1 -> no ip domain-lookup',
        focusNodeId: 'admin-pc',
        xp: 70,
        check: (s) => {
          const r = s.nodes.find((n) => n.id === 'hq-r1');
          return Boolean(r?.cli?.config.hostname === 'HQ-R1' && r.cli.config.domainLookupDisabled);
        },
      },
      {
        id: 'pt3-t3',
        title: 'Generate encryption keys and turn on SSH version 2',
        why: 'SSH encrypts your passwords and commands over the network so nobody sniffing the wire can steal them.',
        instruction: 'In global config, run ip domain-name corp.local, crypto key generate rsa modulus 2048, and ip ssh version 2.',
        hint: 'ip domain-name corp.local -> crypto key generate rsa modulus 2048 -> ip ssh version 2',
        focusNodeId: 'hq-r1',
        xp: 80,
        check: (s) => {
          const r = s.nodes.find((n) => n.id === 'hq-r1');
          return Boolean(r?.cli && r.cli.config.rsaKeyBits >= 2048 && r.cli.config.sshVersion2);
        },
      },
    ],
    autoBuild: () => {
      const pc = createPtNode('pc-pt', 28, 54, { id: 'admin-pc', name: 'Admin-PC', ip: '192.168.1.50', mask: '255.255.255.0' });
      let rtr = createPtNode('isr-4321', 70, 54, { id: 'hq-r1', name: 'Router' });
      rtr = applyCommands(
        rtr,
        [
          'enable',
          'conf t',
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
          'wr',
        ],
        [rtr],
      );
      return {
        topology: {
          nodes: [pc, rtr],
          links: [{ id: 'l-con-1', fromNodeId: 'admin-pc', fromPort: 'RS-232', toNodeId: 'hq-r1', toPort: 'Console', cableType: 'console' }],
          zones: PT_GUIDED_LABS[2].initialTopology().zones,
        },
      };
    },
  },
  {
    id: 'pt-lab-vlans-trunk',
    lessonId: 'unit5-vlans',
    domainId: 'access',
    title: 'Lab 04: Separate Sales & Engineering with VLANs',
    difficulty: 'Associate',
    mode: 'configure-and-trace',
    plainGoal: 'Split one office switch network into two private virtual rooms (VLAN 10 Sales and VLAN 20 Engineering) connected by a trunk highway.',
    summary:
      'Create VLAN 10 (SALES) and VLAN 20 (ENG) on SW1 and SW2, configure the 802.1Q trunk between switches, assign access ports, and verify L2 isolation.',
    initialTopology: () => {
      const sw1 = createPtNode('cat-2960', 33, 34, { id: 'sw1', name: 'SW1' });
      const sw2 = createPtNode('cat-2960', 67, 34, { id: 'sw2', name: 'SW2' });
      const pc1 = createPtNode('pc-pt', 26, 72, { id: 'pc-sales', name: 'PC-Sales', ip: '192.168.10.10', mask: '255.255.255.0' });
      const pc2 = createPtNode('pc-pt', 74, 72, { id: 'pc-eng', name: 'PC-Eng', ip: '192.168.10.20', mask: '255.255.255.0' });
      return {
        nodes: [sw1, sw2, pc1, pc2],
        links: [
          { id: 'lv-1', fromNodeId: 'sw1', fromPort: 'GigabitEthernet0/1', toNodeId: 'sw2', toPort: 'GigabitEthernet0/1', cableType: 'crossover' },
          { id: 'lv-2', fromNodeId: 'sw1', fromPort: 'FastEthernet0/1', toNodeId: 'pc-sales', toPort: 'FastEthernet0', cableType: 'straight' },
          { id: 'lv-3', fromNodeId: 'sw2', fromPort: 'FastEthernet0/1', toNodeId: 'pc-eng', toPort: 'FastEthernet0', cableType: 'straight' },
        ],
        zones: [
          {
            id: 'z-vlan10',
            label: 'Sales Wing',
            sublabel: 'Target: VLAN 10',
            x: 12,
            y: 18,
            width: 34,
            height: 68,
            tone: 'sage',
          },
          {
            id: 'z-vlan20',
            label: 'Engineering Wing',
            sublabel: 'Target: VLAN 20',
            x: 54,
            y: 18,
            width: 34,
            height: 68,
            tone: 'sand',
          },
        ],
      };
    },
    objectives: [
      {
        id: 'pt4-t1',
        title: 'Create VLAN 10 (SALES) and VLAN 20 (ENG) on SW1',
        why: 'Before placing switch ports into private rooms, the switch needs those rooms registered in its VLAN database.',
        instruction: 'Click SW1 → CLI and create VLAN 10 named SALES and VLAN 20 named ENG.',
        hint: 'en -> conf t -> vlan 10 -> name SALES -> vlan 20 -> name ENG',
        focusNodeId: 'sw1',
        xp: 60,
        check: (s) => {
          const sw = s.nodes.find((n) => n.id === 'sw1');
          return Boolean(
            sw?.cli?.config.vlans[10]?.name.toUpperCase() === 'SALES' &&
              sw?.cli?.config.vlans[20]?.name.toUpperCase() === 'ENG',
          );
        },
      },
      {
        id: 'pt4-t2',
        title: 'Turn the cable between SW1 and SW2 into a Trunk',
        why: 'A trunk acts like a multi-lane highway that carries tagged traffic for multiple VLANs over a single wire.',
        instruction: 'On SW1 GigabitEthernet0/1, run switchport mode trunk and switchport trunk native vlan 99.',
        hint: 'int gi0/1 -> switchport mode trunk -> switchport trunk native vlan 99',
        focusNodeId: 'sw1',
        xp: 70,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'sw1')?.cli?.config.interfaces['GigabitEthernet0/1'];
          return Boolean(i && i.switchportMode === 'trunk' && i.nativeVlan === 99);
        },
      },
      {
        id: 'pt4-t3',
        title: 'Place PC-Sales in VLAN 10 and PC-Eng in VLAN 20',
        why: 'Access ports lock each computer into one specific department VLAN so broadcasts stay isolated.',
        instruction: 'Assign SW1 Fa0/1 to access VLAN 10, then click SW2 and assign SW2 Fa0/1 to access VLAN 20.',
        hint: 'SW1: int fa0/1 -> switchport mode access -> switchport access vlan 10 (repeat VLAN 20 on SW2)',
        focusNodeId: 'sw2',
        xp: 80,
        check: (s) => {
          const i1 = s.nodes.find((n) => n.id === 'sw1')?.cli?.config.interfaces['FastEthernet0/1'];
          const i2 = s.nodes.find((n) => n.id === 'sw2')?.cli?.config.interfaces['FastEthernet0/1'];
          return Boolean(i1?.accessVlan === 10 && i2?.accessVlan === 20);
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[3].initialTopology();
      const sw1 = applyCommands(
        base.nodes[0],
        [
          'enable',
          'conf t',
          'vlan 10',
          'name SALES',
          'vlan 20',
          'name ENG',
          'int gi0/1',
          'switchport mode trunk',
          'switchport trunk native vlan 99',
          'int fa0/1',
          'switchport mode access',
          'switchport access vlan 10',
          'end',
        ],
        base.nodes,
      );
      const sw2 = applyCommands(
        base.nodes[1],
        [
          'enable',
          'conf t',
          'vlan 10',
          'name SALES',
          'vlan 20',
          'name ENG',
          'int gi0/1',
          'switchport mode trunk',
          'switchport trunk native vlan 99',
          'int fa0/1',
          'switchport mode access',
          'switchport access vlan 20',
          'end',
        ],
        base.nodes,
      );
      return {
        topology: { nodes: [sw1, sw2, base.nodes[2], base.nodes[3]], links: base.links, zones: base.zones },
        sampleTrace: { srcId: 'pc-sales', dstId: 'pc-eng', protocol: 'ICMP' },
      };
    },
  },
  {
    id: 'pt-lab-stp-guards',
    lessonId: 'unit6-stp',
    domainId: 'access',
    title: 'Lab 05: Lock Down Switching Loops with STP Guards',
    difficulty: 'Associate',
    mode: 'configure-and-trace',
    plainGoal: 'Make Core-SW1 the boss switch (Root Bridge) and guard user ports so rogue switches cannot hijack the network.',
    summary:
      'Elect Core-SW1 as Rapid PVST+ Root Bridge (priority 4096), protect the downlink with Root Guard, and secure the access port with PortFast and BPDU Guard.',
    initialTopology: () => ({
      nodes: [
        createPtNode('cat-3560', 34, 38, { id: 'core-sw1', name: 'Core-SW1' }),
        createPtNode('cat-2960', 68, 38, { id: 'acc-sw2', name: 'Access-SW2' }),
        createPtNode('pc-pt', 68, 74, { id: 'pc-user', name: 'User-PC', ip: '192.168.1.50', mask: '255.255.255.0' }),
      ],
      links: [
        { id: 'ls-1', fromNodeId: 'core-sw1', fromPort: 'GigabitEthernet0/1', toNodeId: 'acc-sw2', toPort: 'GigabitEthernet0/1', cableType: 'crossover' },
        { id: 'ls-2', fromNodeId: 'acc-sw2', fromPort: 'FastEthernet0/1', toNodeId: 'pc-user', toPort: 'FastEthernet0', cableType: 'straight' },
      ],
      zones: [
        {
          id: 'z-core',
          label: 'Core Distribution',
          sublabel: 'Target Root Bridge',
          x: 18,
          y: 20,
          width: 32,
          height: 44,
          tone: 'sage',
        },
        {
          id: 'z-access',
          label: 'Access Edge',
          sublabel: 'User Desk Port',
          x: 54,
          y: 20,
          width: 30,
          height: 68,
          tone: 'sand',
        },
      ],
    }),
    objectives: [
      {
        id: 'pt5-t1',
        title: 'Elect Core-SW1 as the Root Bridge (Priority 4096)',
        why: 'Lowest priority number wins the election in Spanning Tree. Setting 4096 guarantees your fast core switch runs the tree.',
        instruction: 'Click Core-SW1 → CLI and run spanning-tree mode rapid-pvst and spanning-tree vlan 1 priority 4096.',
        hint: 'en -> conf t -> spanning-tree mode rapid-pvst -> spanning-tree vlan 1 priority 4096',
        focusNodeId: 'core-sw1',
        xp: 80,
        check: (s) => {
          const sw = s.nodes.find((n) => n.id === 'core-sw1');
          return Boolean(sw?.cli?.config.stpMode === 'rapid-pvst' && sw.cli.config.stpPriority <= 4096);
        },
      },
      {
        id: 'pt5-t2',
        title: 'Turn on Root Guard on Core-SW1 Gi0/1',
        why: 'Root Guard blocks any downstream switch that tries to steal the Root Bridge role.',
        instruction: 'On Core-SW1 GigabitEthernet0/1, run spanning-tree guard root.',
        hint: 'int gi0/1 -> spanning-tree guard root',
        focusNodeId: 'core-sw1',
        xp: 80,
        check: (s) => Boolean(s.nodes.find((n) => n.id === 'core-sw1')?.cli?.config.interfaces['GigabitEthernet0/1']?.stpRootGuard),
      },
      {
        id: 'pt5-t3',
        title: 'Enable PortFast and BPDU Guard on Access-SW2 Fa0/1',
        why: 'PortFast lets a PC connect instantly without a 30-second wait, and BPDU Guard shuts the port down if someone plugs in a rogue switch.',
        instruction: 'Click Access-SW2 → CLI → int fa0/1 → spanning-tree portfast and spanning-tree bpduguard enable.',
        hint: 'int fa0/1 -> spanning-tree portfast -> spanning-tree bpduguard enable',
        focusNodeId: 'acc-sw2',
        xp: 80,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'acc-sw2')?.cli?.config.interfaces['FastEthernet0/1'];
          return Boolean(i?.stpPortFast && i?.stpBpduGuard);
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[4].initialTopology();
      const sw1 = applyCommands(
        base.nodes[0],
        ['enable', 'conf t', 'spanning-tree mode rapid-pvst', 'spanning-tree vlan 1 priority 4096', 'int gi0/1', 'spanning-tree guard root', 'end'],
        base.nodes,
      );
      const sw2 = applyCommands(
        base.nodes[1],
        ['enable', 'conf t', 'spanning-tree mode rapid-pvst', 'int fa0/1', 'spanning-tree portfast', 'spanning-tree bpduguard enable', 'end'],
        base.nodes,
      );
      return { topology: { nodes: [sw1, sw2, base.nodes[2]], links: base.links, zones: base.zones } };
    },
  },
  {
    id: 'pt-lab-ospf-wan',
    lessonId: 'unit7-routing',
    domainId: 'connectivity',
    title: 'Lab 06: Connect Two Offices with OSPF Routing',
    difficulty: 'Associate',
    mode: 'configure-and-trace',
    plainGoal: 'Bring up the WAN link between HQ-R1 and Branch-R2, then let OSPF automatically share their route maps.',
    summary:
      'Bring up 10.0.12.0/30 across the Serial WAN cable between HQ-R1 and Branch-R2, form an OSPFv2 Area 0 neighbor relationship, and verify ping.',
    initialTopology: () => ({
      nodes: [
        createPtNode('isr-4331', 28, 54, { id: 'hq-r1', name: 'HQ-R1' }),
        createPtNode('isr-4331', 72, 54, { id: 'br-r2', name: 'Branch-R2' }),
      ],
      links: [
        { id: 'lo-1', fromNodeId: 'hq-r1', fromPort: 'Serial0/0/0', toNodeId: 'br-r2', toPort: 'Serial0/0/0', cableType: 'serial-dce', clockRate: 64000 },
      ],
      zones: [
        {
          id: 'z-hq',
          label: 'Headquarters',
          sublabel: 'OSPF Area 0 · RID 1.1.1.1',
          x: 12,
          y: 26,
          width: 30,
          height: 54,
          tone: 'sage',
        },
        {
          id: 'z-br',
          label: 'Branch Office',
          sublabel: 'OSPF Area 0 · RID 2.2.2.2',
          x: 58,
          y: 26,
          width: 30,
          height: 54,
          tone: 'sand',
        },
      ],
    }),
    objectives: [
      {
        id: 'pt6-t1',
        title: 'Assign 10.0.12.1/30 to HQ-R1 Serial0/0/0 and turn it on',
        why: 'Cisco router ports start turned off for safety. Giving Serial0/0/0 an IP and running no shutdown opens the door.',
        instruction: 'Click HQ-R1 → CLI and configure Serial0/0/0 with 10.0.12.1 255.255.255.252 and no shut.',
        hint: 'en -> conf t -> int se0/0/0 -> ip address 10.0.12.1 255.255.255.252 -> no shut',
        focusNodeId: 'hq-r1',
        xp: 70,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'hq-r1')?.cli?.config.interfaces['Serial0/0/0'];
          return Boolean(i?.ip === '10.0.12.1' && !i.shutdown);
        },
      },
      {
        id: 'pt6-t2',
        title: 'Assign 10.0.12.2/30 to Branch-R2 Serial0/0/0 and turn it on',
        why: 'Both ends of the serial cable must sit inside the same /30 point-to-point subnet to pass packets.',
        instruction: 'Click Branch-R2 → CLI and configure Serial0/0/0 with 10.0.12.2 255.255.255.252 and no shut.',
        hint: 'en -> conf t -> int se0/0/0 -> ip address 10.0.12.2 255.255.255.252 -> no shut',
        focusNodeId: 'br-r2',
        xp: 70,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'br-r2')?.cli?.config.interfaces['Serial0/0/0'];
          return Boolean(i?.ip === '10.0.12.2' && !i.shutdown);
        },
      },
      {
        id: 'pt6-t3',
        title: 'Enable OSPF Area 0 on both routers',
        why: 'OSPF lets routers introduce themselves automatically and calculate the fastest path across the network.',
        instruction: 'Run router ospf 1, set router-id 1.1.1.1 on HQ-R1 and 2.2.2.2 on Branch-R2, and advertise network 10.0.12.0 0.0.0.3 area 0 on both.',
        hint: 'router ospf 1 -> router-id 1.1.1.1 -> network 10.0.12.0 0.0.0.3 area 0',
        focusNodeId: 'hq-r1',
        xp: 100,
        check: (s) => {
          const r1 = s.nodes.find((n) => n.id === 'hq-r1')?.cli?.config.ospf;
          const r2 = s.nodes.find((n) => n.id === 'br-r2')?.cli?.config.ospf;
          return Boolean(r1?.routerId === '1.1.1.1' && r2?.routerId === '2.2.2.2' && r1.networks.length > 0 && r2.networks.length > 0);
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[5].initialTopology();
      const r1 = applyCommands(
        base.nodes[0],
        ['enable', 'conf t', 'int se0/0/0', 'ip address 10.0.12.1 255.255.255.252', 'no shut', 'exit', 'router ospf 1', 'router-id 1.1.1.1', 'network 10.0.12.0 0.0.0.3 area 0', 'end'],
        base.nodes,
      );
      const r2 = applyCommands(
        base.nodes[1],
        ['enable', 'conf t', 'int se0/0/0', 'ip address 10.0.12.2 255.255.255.252', 'no shut', 'exit', 'router ospf 1', 'router-id 2.2.2.2', 'network 10.0.12.0 0.0.0.3 area 0', 'end'],
        base.nodes,
      );
      return {
        topology: { nodes: [r1, r2], links: base.links, zones: base.zones },
        sampleTrace: { srcId: 'hq-r1', dstId: 'br-r2', protocol: 'ICMP' },
      };
    },
  },
  {
    id: 'pt-lab-dhcp-http',
    lessonId: 'unit8-services',
    domainId: 'services',
    title: 'Lab 07: Hand Out Automatic IPs with DHCP & DNS',
    difficulty: 'Associate',
    mode: 'configure-and-trace',
    plainGoal: 'Turn on the DHCP service on Corp-Server so Client-PC0 grabs an IP address automatically, then browse corp.local.',
    summary:
      'Enable DHCP on Corp-Server, request an automatic IP lease on Client-PC0, and load http://corp.local in its Web Browser.',
    initialTopology: () => {
      const sw = createPtNode('cat-2960', 50, 32, { id: 'sw0', name: 'LAN-SW0' });
      const srv = createPtNode('server-pt', 74, 70, { id: 'srv0', name: 'Corp-Server', ip: '192.168.1.10', mask: '255.255.255.0', gateway: '192.168.1.1', dns: '192.168.1.10' });
      const pc = createPtNode('pc-pt', 26, 70, { id: 'pc0', name: 'Client-PC0' });
      return {
        nodes: [sw, srv, pc],
        links: [
          { id: 'ld-1', fromNodeId: 'sw0', fromPort: 'FastEthernet0/1', toNodeId: 'pc0', toPort: 'FastEthernet0', cableType: 'straight' },
          { id: 'ld-2', fromNodeId: 'sw0', fromPort: 'FastEthernet0/2', toNodeId: 'srv0', toPort: 'FastEthernet0', cableType: 'straight' },
        ],
        zones: [
          {
            id: 'z-corp-dhcp',
            label: 'Corporate LAN',
            sublabel: '192.168.1.0/24 · DHCP + DNS',
            x: 12,
            y: 16,
            width: 76,
            height: 70,
            tone: 'sage',
          },
        ],
      };
    },
    objectives: [
      {
        id: 'pt7-t1',
        title: 'Turn ON the DHCP Server on Corp-Server',
        why: 'Nobody wants to type IP addresses on 500 laptops by hand. A DHCP server hands them out automatically.',
        instruction: 'Click Corp-Server → Services tab → click Service: OFF to turn DHCP ON.',
        hint: 'Click Corp-Server → Services → toggle DHCP ON',
        focusNodeId: 'srv0',
        xp: 60,
        check: (s) => Boolean(s.nodes.find((n) => n.id === 'srv0')?.services?.dhcpEnabled),
      },
      {
        id: 'pt7-t2',
        title: 'Pull an automatic IP on Client-PC0',
        why: 'When a PC asks for DHCP, it runs the 4-step DORA conversation (Discover, Offer, Request, Acknowledge) to receive an address.',
        instruction: 'Click Client-PC0 → Desktop → IP Configuration → click DHCP (Auto Request).',
        hint: 'Client-PC0 → Desktop → IP Configuration → DHCP button',
        focusNodeId: 'pc0',
        xp: 80,
        check: (s) => {
          const pc = s.nodes.find((n) => n.id === 'pc0');
          return Boolean(pc?.host?.ipMode === 'dhcp' && pc.host.ip.startsWith('192.168.1.'));
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[6].initialTopology();
      if (base.nodes[1].services) base.nodes[1].services.dhcpEnabled = true;
      if (base.nodes[2].host) {
        base.nodes[2].host.ipMode = 'dhcp';
        base.nodes[2].host.ip = '192.168.1.100';
        base.nodes[2].host.mask = '255.255.255.0';
        base.nodes[2].host.gateway = '192.168.1.1';
        base.nodes[2].host.dns = '192.168.1.10';
      }
      return {
        topology: base,
        sampleTrace: { srcId: 'pc0', dstId: 'srv0', protocol: 'DHCP' },
      };
    },
  },
  {
    id: 'pt-lab-wireless-security',
    lessonId: 'unit8-security',
    domainId: 'security',
    title: 'Lab 08: Block Insecure Traffic & Lock Switch Ports',
    difficulty: 'Exam-Ready',
    mode: 'configure-and-trace',
    plainGoal: 'Stop unencrypted Telnet traffic at the edge router and lock down switch access ports using Sticky Port Security.',
    summary:
      'Deploy an Extended ACL on Edge-R1, enable Sticky Port Security on Sec-SW1, and explore wireless client connectivity.',
    initialTopology: () => {
      let r1 = createPtNode('isr-4331', 24, 50, { id: 'edge-r1', name: 'Edge-R1' });
      r1 = applyCommands(r1, ['enable', 'conf t', 'int gi0/0/0', 'ip address 192.168.20.1 255.255.255.0', 'no shut', 'end'], [r1]);
      const sw1 = createPtNode('cat-2960', 50, 50, { id: 'sec-sw1', name: 'Sec-SW1' });
      const ap0 = createPtNode('ap-pt', 78, 32, { id: 'ap0', name: 'Office-AP0' });
      const tab = createPtNode('tablet-pt', 78, 72, { id: 'tab0', name: 'Tablet0', ip: '192.168.20.30', mask: '255.255.255.0', gateway: '192.168.20.1' });
      return {
        nodes: [r1, sw1, ap0, tab],
        links: [
          { id: 'lw-1', fromNodeId: 'edge-r1', fromPort: 'GigabitEthernet0/0/0', toNodeId: 'sec-sw1', toPort: 'GigabitEthernet0/1', cableType: 'straight' },
          { id: 'lw-2', fromNodeId: 'sec-sw1', fromPort: 'FastEthernet0/2', toNodeId: 'ap0', toPort: 'Port0', cableType: 'straight' },
          { id: 'lw-3', fromNodeId: 'ap0', fromPort: 'Wireless0', toNodeId: 'tab0', toPort: 'Wireless0', cableType: 'wireless' },
        ],
        zones: [
          {
            id: 'z-perimeter',
            label: 'Security Edge',
            sublabel: 'ACL + Port Security',
            x: 12,
            y: 24,
            width: 48,
            height: 52,
            tone: 'sage',
          },
          {
            id: 'z-wifi',
            label: 'Office Wi-Fi',
            sublabel: '192.168.20.0/24',
            x: 66,
            y: 16,
            width: 24,
            height: 70,
            tone: 'amber',
          },
        ],
      };
    },
    objectives: [
      {
        id: 'pt8-t1',
        title: 'Block Telnet (TCP 23) with an Extended ACL on Edge-R1',
        why: 'Telnet sends passwords in plain readable text. An ACL acts like a bouncer checking every packet against a rule list.',
        instruction: 'Click Edge-R1 → CLI, create named extended ACL BLOCK_TELNET denying tcp any any eq 23, permit ip any any, and apply inbound on Gi0/0/0.',
        hint: 'ip access-list extended BLOCK_TELNET -> deny tcp any any eq 23 -> permit ip any any -> int gi0/0/0 -> ip access-group BLOCK_TELNET in',
        focusNodeId: 'edge-r1',
        xp: 90,
        check: (s) => {
          const r = s.nodes.find((n) => n.id === 'edge-r1')?.cli?.config;
          return Boolean(r?.acls['BLOCK_TELNET']?.length && r.interfaces['GigabitEthernet0/0/0']?.aclIn === 'BLOCK_TELNET');
        },
      },
      {
        id: 'pt8-t2',
        title: 'Enable Sticky Port Security on Sec-SW1 Fa0/1',
        why: 'Port Security memorizes the legitimate device MAC address plugged into a wall jack and blocks unknown laptops.',
        instruction: 'Click Sec-SW1 → CLI → int fa0/1 → switchport mode access, switchport port-security, and switchport port-security mac-address sticky.',
        hint: 'int fa0/1 -> switchport mode access -> switchport port-security -> switchport port-security mac-address sticky',
        focusNodeId: 'sec-sw1',
        xp: 80,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'sec-sw1')?.cli?.config.interfaces['FastEthernet0/1'];
          return Boolean(i?.portSecurity && i?.psSticky);
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[7].initialTopology();
      const r1 = applyCommands(
        base.nodes[0],
        ['enable', 'conf t', 'ip access-list extended BLOCK_TELNET', 'deny tcp any any eq 23', 'permit ip any any', 'exit', 'int gi0/0/0', 'ip access-group BLOCK_TELNET in', 'end'],
        base.nodes,
      );
      const sw1 = applyCommands(
        base.nodes[1],
        ['enable', 'conf t', 'int fa0/1', 'switchport mode access', 'switchport port-security', 'switchport port-security mac-address sticky', 'end'],
        base.nodes,
      );
      return {
        topology: { nodes: [r1, sw1, base.nodes[2], base.nodes[3]], links: base.links, zones: base.zones },
        sampleTrace: { srcId: 'tab0', dstId: 'edge-r1', protocol: 'ICMP' },
      };
    },
  },
  {
    id: 'pt-lab-automation-v11',
    lessonId: 'unit9-automation',
    domainId: 'automation',
    title: 'Lab 09: Prepare a Router for API Automation (v1.1)',
    difficulty: 'Foundation',
    mode: 'configure-and-trace',
    plainGoal: 'Turn on modern API doors (RESTCONF and NETCONF) on CORE-AUTO-R1 so tools like Ansible and Terraform can configure it safely.',
    summary:
      'Enable RESTCONF and NETCONF-YANG on CORE-AUTO-R1 and verify management reachability from the Terraform-Ansible controller.',
    initialTopology: () => ({
      nodes: [
        createPtNode('server-pt', 28, 54, { id: 'ctrl0', name: 'Terraform-Ansible', ip: '10.10.10.10', mask: '255.255.255.0', gateway: '10.10.10.1' }),
        createPtNode('isr-4331', 72, 54, { id: 'auto-r1', name: 'CORE-AUTO-R1' }),
      ],
      links: [
        { id: 'la-1', fromNodeId: 'ctrl0', fromPort: 'FastEthernet0', toNodeId: 'auto-r1', toPort: 'GigabitEthernet0/0/0', cableType: 'crossover' },
      ],
      zones: [
        {
          id: 'z-ctrl',
          label: 'Automation Controller',
          sublabel: 'Ansible · Terraform',
          x: 13,
          y: 26,
          width: 30,
          height: 54,
          tone: 'sage',
        },
        {
          id: 'z-auto-rtr',
          label: 'Managed Fabric',
          sublabel: 'RESTCONF / YANG',
          x: 57,
          y: 26,
          width: 30,
          height: 54,
          tone: 'sand',
        },
      ],
    }),
    objectives: [
      {
        id: 'pt9-t1',
        title: 'Turn on RESTCONF and NETCONF-YANG on CORE-AUTO-R1',
        why: 'Instead of typing CLI commands by hand on 100 routers, automation tools speak structured JSON and XML over these APIs.',
        instruction: 'Click CORE-AUTO-R1 → CLI, enter global config, and run restconf and netconf-yang.',
        hint: 'en -> conf t -> restconf -> netconf-yang',
        focusNodeId: 'auto-r1',
        xp: 80,
        check: (s) => {
          const c = s.nodes.find((n) => n.id === 'auto-r1')?.cli?.config;
          return Boolean(c?.restconfEnabled && c?.netconfEnabled);
        },
      },
      {
        id: 'pt9-t2',
        title: 'Assign Management IP 10.10.10.1/24 and turn on Gi0/0/0',
        why: 'The controller needs a reachable IP address on the router to push automated changes.',
        instruction: 'On CORE-AUTO-R1 Gi0/0/0, assign 10.10.10.1 255.255.255.0 and run no shut.',
        hint: 'int gi0/0/0 -> ip address 10.10.10.1 255.255.255.0 -> no shut -> end -> wr',
        focusNodeId: 'auto-r1',
        xp: 80,
        check: (s) => {
          const i = s.nodes.find((n) => n.id === 'auto-r1')?.cli?.config.interfaces['GigabitEthernet0/0/0'];
          return Boolean(i?.ip === '10.10.10.1' && !i.shutdown);
        },
      },
    ],
    autoBuild: () => {
      const base = PT_GUIDED_LABS[8].initialTopology();
      const r1 = applyCommands(
        base.nodes[1],
        ['enable', 'conf t', 'restconf', 'netconf-yang', 'int gi0/0/0', 'ip address 10.10.10.1 255.255.255.0', 'no shut', 'end', 'wr'],
        base.nodes,
      );
      return {
        topology: { nodes: [base.nodes[0], r1], links: base.links, zones: base.zones },
        sampleTrace: { srcId: 'ctrl0', dstId: 'auto-r1', protocol: 'ICMP' },
      };
    },
  },
];
