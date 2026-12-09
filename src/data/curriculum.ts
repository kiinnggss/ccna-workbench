import type { CurriculumModule } from '../types';

export const CURRICULUM_MODULES: CurriculumModule[] = [
  {
    id: 'foundations',
    code: '0.0',
    title: 'CLI & Hardware Foundations',
    shortTitle: 'CLI Foundations',
    examWeight: 0,
    summary: 'Cisco IOS hierarchy, memory subsystems, cabling standards, and out-of-band hardening baselines.',
    v11Highlights: ['IOS XE 17.x baseline', 'SSHv2 & Type 9 scrypt secrets'],
    lessons: [
      {
        id: 'fnd-1',
        heading: 'Cisco IOS Modes & Memory Architecture',
        eli5: 'Think of a router like an aircraft cockpit. User EXEC is looking through the window, Privileged EXEC unlocks the switches, and Global Config lets you rewire the avionics.',
        summary:
          'Cisco IOS separates inspection from modification across tiered prompts. Active configurations live in volatile RAM (running-config), while saved configs persist in NVRAM (startup-config) and OS images live in Flash.',
        keyPoints: [
          'RAM holds running-config, routing tables, ARP cache, and MAC tables (erased on reboot).',
          'NVRAM holds startup-config and the 16-bit config-register (0x2102 normal, 0x2142 bypass NVRAM for recovery).',
          'Always disable DNS typos with no ip domain-lookup and prevent console log breaks with logging synchronous.',
        ],
        cliSnippet: {
          title: 'Day-Zero Device Baseline',
          lines: [
            'enable',
            'configure terminal',
            'hostname HQ-R1',
            'no ip domain-lookup',
            'enable secret CiscoAdmin2026!',
            'service password-encryption',
            'end',
            'copy running-config startup-config',
          ],
        },
        examTrap: 'Running copy startup-config running-config merges old NVRAM settings into RAM instead of saving.',
      },
      {
        id: 'fnd-2',
        heading: 'Physical Media, Fiber, and PoE',
        eli5: 'Copper UTP is like shouting down a hallway up to 100 meters; Single-Mode Fiber is a focused laser beam carrying data across cities.',
        summary:
          'Choose cabling by distance, EMI resistance, and power needs. Straight-through connects unlike devices; crossover connects like devices (mitigated by Auto-MDIX on modern switches).',
        keyPoints: [
          'Cat5e/Cat6/Cat6a UTP max segment length is 100 meters (328 feet).',
          'Multi-Mode Fiber (MMF, 50/62.5 um) uses LEDs/VCSELs up to ~550 m; Single-Mode Fiber (SMF, 9 um) uses lasers up to 40+ km.',
          'PoE standards: 802.3af (15.4 W), 802.3at PoE+ (30 W), 802.3bt PoE++ (60-100 W).',
        ],
      },
    ],
    concepts: [
      {
        id: 'c-fnd-1',
        title: 'Config Register',
        highlight: '0x2102 vs 0x2142',
        summary: 'Bit 6 (0x0040) instructs the bootloader to ignore NVRAM during boot for password recovery.',
        formula: '0x2102 = Normal Boot | 0x2142 = Ignore NVRAM',
        examTip: '0x2142 does not erase startup-config; it only skips loading it on boot.',
      },
      {
        id: 'c-fnd-2',
        title: 'SSHv2 Prerequisites',
        highlight: 'Hostname + Domain + RSA + Local User',
        summary: 'IOS refuses to generate RSA keys until both a non-default hostname and ip domain-name are set.',
        formula: 'hostname -> ip domain-name -> crypto key generate rsa modulus 2048 -> ip ssh version 2',
        examTip: 'Forgetting login local on line vty 0 4 blocks SSH authentication even when a username exists.',
      },
    ],
    flashcards: [
      { id: 'fc-fnd-1', domainId: 'foundations', tag: 'IOS CLI', front: 'Which key sequence aborts a hung DNS lookup or traceroute in Cisco IOS?', back: 'Ctrl + Shift + 6 (also written Ctrl + ^).' },
      { id: 'fc-fnd-2', domainId: 'foundations', tag: 'Memory', front: 'Where does Cisco IOS store the startup-config file?', back: 'NVRAM (Non-Volatile RAM).' },
    ],
  },
  {
    id: 'fundamentals',
    code: '1.0',
    title: 'Network Fundamentals',
    shortTitle: 'Fundamentals',
    examWeight: 20,
    summary: 'OSI & TCP/IP models, campus architectures, IPv4/IPv6 addressing, wireless fundamentals, and controllers.',
    v11Highlights: ['Updated Controller terminology (Catalyst Center & WLC)', 'AI/ML operational telemetry context'],
    lessons: [
      {
        id: 'fun-1',
        heading: 'OSI vs TCP/IP Encapsulation & Spine-Leaf',
        eli5: 'Sending a packet is like mailing a letter inside nested envelopes: data gets a TCP port label, an IP address, a local MAC frame, and finally electrical or light pulses.',
        summary:
          'Layer 2 switches forward frames using MAC addresses inside a broadcast domain. Layer 3 routers forward packets between subnets using IP addresses and break up broadcast domains.',
        keyPoints: [
          'PDUs from L4 down to L1: Segment -> Packet -> Frame -> Bits.',
          'Traditional 3-tier campus: Access, Distribution, Core. Modern data center: Spine-Leaf (every leaf connects to every spine for predictable east-west latency).',
          'TCP (reliable, 3-way handshake SYN/SYN-ACK/ACK) vs UDP (connectionless, low overhead for DNS, DHCP, VoIP).',
        ],
      },
      {
        id: 'fun-2',
        heading: 'IPv4 Subnetting, Private Ranges & IPv6',
        eli5: 'A subnet mask is a stencil laid over an IP address: the 1-bits show the street name (network), and the 0-bits show the house number (host).',
        summary:
          'CIDR notation (/prefix) defines network vs host bits. IPv6 expands addresses to 128 bits written in 8 hextets, eliminating NAT and broadcast in favor of multicast and anycast.',
        keyPoints: [
          'RFC 1918 Private IPv4: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16.',
          'IPv6 Unicast types: Global Unicast (2000::/3), Unique Local (FC00::/7, typically FD00::/8), Link-Local (FE80::/10).',
          'IPv6 compression rules: drop leading zeros per hextet, and replace one contiguous run of all-zero hextets with ::.',
        ],
        examTrap: 'You may only use :: once in an IPv6 address; using it twice makes the length ambiguous.',
      },
      {
        id: 'fun-3',
        heading: 'Controllers, Virtualization & Cloud Connectivity',
        eli5: 'Instead of programming 200 traffic lights one by one with a clipboard, a controller sits in a central control room and pushes consistent policies to all of them at once.',
        summary:
          'CCNA 200-301 v1.1 emphasizes centralized network controllers such as Cisco Catalyst Center (formerly DNA Center) and Wireless LAN Controllers (WLC), alongside Type 1/Type 2 hypervisors and cloud architectures.',
        keyPoints: [
          'Controllers separate the control plane from the data plane for centralized policy, assurance, and telemetry.',
          'Type 1 bare-metal hypervisors (ESXi, KVM) run directly on server hardware; Type 2 runs on a host OS.',
          'WAN/Cloud options: MPLS, Internet VPN, SD-WAN, and Direct Cloud Connect.',
        ],
        isV11New: true,
      },
    ],
    concepts: [
      {
        id: 'c-fun-1',
        title: 'Usable Host Formula',
        highlight: '2^h - 2',
        summary: 'Subtract 2 from total addresses for the network ID and broadcast address (except /31 P2P and /32 host routes).',
        formula: 'Usable Hosts = 2^(32 - prefix) - 2',
        examTip: 'Memorize block sizes: /24=256, /25=128, /26=64, /27=32, /28=16, /29=8, /30=4.',
      },
      {
        id: 'c-fun-2',
        title: 'IPv6 Link-Local',
        highlight: 'FE80::/10',
        summary: 'Automatically generated on every IPv6-enabled interface; non-routable off the local link and used by NDP and OSPFv3 next-hops.',
        formula: 'Prefix: FE80::/10 | Multicast All-Routers: FF02::2',
        examTip: 'An interface can hold both a Link-Local (FE80::) and a Global Unicast (2001:db8::) address simultaneously.',
      },
    ],
    flashcards: [
      { id: 'fc-fun-1', domainId: 'fundamentals', tag: 'IPv6', front: 'What is the IPv6 Link-Local address range?', back: 'FE80::/10 (mandatory on every IPv6 interface, local segment only).' },
      { id: 'fc-fun-2', domainId: 'fundamentals', tag: 'Architecture', front: 'Why do data centers prefer Spine-Leaf over 3-tier topologies?', back: 'Every Leaf is exactly two hops from any other Leaf, giving consistent low latency for East-West traffic.' },
      { id: 'fc-fun-3', domainId: 'fundamentals', tag: 'v1.1', front: 'What is the modern name for Cisco DNA Center in the CCNA v1.1 blueprint?', back: 'Cisco Catalyst Center.' },
    ],
  },
  {
    id: 'access',
    code: '2.0',
    title: 'Network Access',
    shortTitle: 'Network Access',
    examWeight: 20,
    summary: 'VLANs, 802.1Q trunking, EtherChannel (LACP), Rapid PVST+, STP Guards (v1.1), and Cisco Wireless.',
    v11Highlights: ['Explicit STP Root Guard, Loop Guard, BPDU Guard & BPDU Filter', 'Modern Wi-Fi 6 / WPA3 concepts'],
    lessons: [
      {
        id: 'acc-1',
        heading: 'VLANs, 802.1Q Trunks & Native VLANs',
        eli5: 'VLANs slice one physical switch into separate virtual switches, and an 802.1Q trunk is a multi-lane highway that stamps a 4-byte color tag on each car so it exits on the right floor.',
        summary:
          'Access ports carry a single data VLAN (plus optional voice VLAN). Trunk ports carry multiple VLANs using IEEE 802.1Q tags; the native VLAN travels untagged and must match on both ends.',
        keyPoints: [
          '802.1Q inserts a 4-byte header (12-bit VLAN ID supporting up to 4094 VLANs).',
          'Mismatched native VLANs cause VLAN hopping security risks and CDP/STP warnings.',
          'Disable DTP negotiation on production ports with switchport nonegotiate.',
        ],
        cliSnippet: {
          title: 'VLAN & 802.1Q Trunk Setup',
          lines: [
            'vlan 10',
            ' name SALES',
            'interface GigabitEthernet0/1',
            ' switchport mode trunk',
            ' switchport trunk native vlan 99',
            ' switchport trunk allowed vlan 10,20,99',
          ],
        },
      },
      {
        id: 'acc-2',
        heading: 'Rapid PVST+ & STP Hardening Guards (v1.1)',
        eli5: 'Spanning Tree elects one boss (Root Bridge) and puts spare bridge roads on standby so traffic never drives in an infinite circle. Guards stop rogue switches from hijacking that election.',
        summary:
          'Rapid PVST+ (802.1w) converges in seconds using Root, Designated, and Alternate ports. CCNA v1.1 explicitly tests Layer 2 STP protection mechanisms.',
        keyPoints: [
          'Root Bridge election: lowest Bridge ID (Priority + Extended System ID + MAC). Default priority is 32768 (increments of 4096).',
          'PortFast skips listening/learning on access ports connected to end hosts.',
          'BPDU Guard puts a PortFast port into err-disabled state if any BPDU arrives.',
          'Root Guard blocks a port (root-inconsistent) if a superior BPDU arrives, preserving your intended Root Bridge.',
          'Loop Guard prevents an Alternate/Root port from erroneously transitioning to Forwarding if BPDUs stop arriving on a unidirectional link.',
        ],
        cliSnippet: {
          title: 'Rapid PVST+ & v1.1 Guard Hardening',
          lines: [
            'spanning-tree mode rapid-pvst',
            'spanning-tree vlan 1 priority 4096',
            'interface FastEthernet0/1',
            ' spanning-tree portfast',
            ' spanning-tree bpduguard enable',
            'interface GigabitEthernet0/2',
            ' spanning-tree guard root',
          ],
        },
        examTrap: 'Never enable PortFast on a switch-to-switch link; pair it with BPDU Guard on host-facing access ports.',
        isV11New: true,
      },
      {
        id: 'acc-3',
        heading: 'EtherChannel (LACP) & Wireless LANs',
        eli5: 'EtherChannel straps multiple cables together into one wider pipe so Spanning Tree treats them as a single link instead of blocking the spares.',
        summary:
          'LACP (802.3ad) uses active/passive modes; Cisco PAgP uses desirable/auto. Both ends must match speed, duplex, VLANs, and trunking settings.',
        keyPoints: [
          'LACP active+active or active+passive forms a bundle; passive+passive never forms.',
          'Split-MAC architecture: Lightweight APs tunnel management and data to a WLC over CAPWAP (UDP 5246 control, UDP 5247 data).',
          'Non-overlapping 2.4 GHz channels: 1, 6, and 11.',
        ],
      },
    ],
    concepts: [
      {
        id: 'c-acc-1',
        title: 'STP Guard Matrix (v1.1)',
        highlight: 'BPDU Guard / Root Guard / Loop Guard',
        summary: 'BPDU Guard protects host ports; Root Guard protects root hierarchy; Loop Guard protects against unidirectional fiber failures.',
        formula: 'Access Port -> PortFast + BPDU Guard | Downstream Switch -> Root Guard',
        examTip: 'BPDU Guard triggers err-disabled; Root Guard triggers root-inconsistent and auto-recovers once superior BPDUs stop.',
        isV11New: true,
      },
      {
        id: 'c-acc-2',
        title: 'LACP Bundle Rules',
        highlight: 'Active + Passive = UP',
        summary: 'IEEE 802.3ad Link Aggregation Control Protocol supports up to 8 active links (plus 8 standby).',
        formula: 'Active+Active = UP | Active+Passive = UP | Passive+Passive = DOWN',
        examTip: 'Speed, duplex, switchport mode, native VLAN, and allowed VLANs must match across all member interfaces.',
      },
    ],
    flashcards: [
      { id: 'fc-acc-1', domainId: 'access', tag: 'STP v1.1', front: 'What state does Root Guard place a port into when it receives a superior BPDU?', back: 'root-inconsistent (blocks traffic, recovers automatically when superior BPDUs cease).' },
      { id: 'fc-acc-2', domainId: 'access', tag: 'STP v1.1', front: 'What failure mode does STP Loop Guard prevent?', back: 'Unidirectional link failures where a non-designated port stops receiving BPDUs and mistakenly transitions to Forwarding.' },
      { id: 'fc-acc-3', domainId: 'access', tag: 'Wireless', front: 'Which UDP ports does CAPWAP use between Lightweight APs and a WLC?', back: 'UDP 5246 (Control) and UDP 5247 (Data).' },
    ],
  },
  {
    id: 'connectivity',
    code: '3.0',
    title: 'IP Connectivity',
    shortTitle: 'IP Connectivity',
    examWeight: 25,
    summary: 'Routing table logic, Longest Prefix Match, static & floating static routes, single-area OSPFv2, and HSRP.',
    v11Highlights: ['Highest-weighted CCNA domain at 25%', 'OSPFv2 DR/BDR election & Router ID precedence'],
    lessons: [
      {
        id: 'con-1',
        heading: 'Routing Table Decisions: LPM, AD & Metric',
        eli5: 'When a router looks up a destination address, it always picks the most specific street address first (Longest Prefix Match), even if a broader shortcut came from a more trusted source.',
        summary:
          'Forwarding always obeys Longest Prefix Match first. Administrative Distance (AD) only breaks ties between different routing protocols advertising the exact same prefix length; Metric breaks ties within the same protocol.',
        keyPoints: [
          'Default AD values: Connected (0), Static (1), eBGP (20), EIGRP (90), OSPF (110), RIP (120).',
          'Floating static route: add a higher AD (e.g., ip route 0.0.0.0 0.0.0.0 203.0.113.5 120) so it only activates if OSPF fails.',
          'Router-on-a-Stick routes between VLANs using 802.1Q subinterfaces (e.g., Gig0/0/0.10).',
        ],
        examTrap: 'A /26 OSPF route (AD 110) ALWAYS beats a /24 Static route (AD 1) for a matching destination IP because LPM comes before AD.',
      },
      {
        id: 'con-2',
        heading: 'Single-Area OSPFv2 & FHRP (HSRP)',
        eli5: 'OSPF routers swap neighborhood maps (LSAs) until every router holds the exact same street map and computes its own shortest path tree with Dijkstra.',
        summary:
          'OSPF uses Area 0 as the backbone, Cost = Reference Bandwidth / Interface Bandwidth, and elects a DR/BDR on broadcast segments to cut adjacency overhead.',
        keyPoints: [
          'Router ID selection order: 1) Manual router-id command, 2) Highest active Loopback IP, 3) Highest active physical interface IP.',
          'OSPF adjacency requires matching Area ID, Hello/Dead timers (10s/40s broadcast), Subnet Mask, and Authentication.',
          'HSRP provides a virtual default gateway (virtual MAC 0000.0c07.acXX); highest priority wins Active (default 100).',
        ],
        cliSnippet: {
          title: 'Single-Area OSPFv2 Configuration',
          lines: [
            'router ospf 1',
            ' router-id 1.1.1.1',
            ' passive-interface GigabitEthernet0/0/1',
            ' network 10.0.12.0 0.0.0.3 area 0',
            ' network 192.168.10.0 0.0.0.255 area 0',
          ],
        },
      },
    ],
    concepts: [
      {
        id: 'c-con-1',
        title: 'Decision Precedence',
        highlight: 'LPM -> AD -> Metric',
        summary: 'Longest Prefix Match selects the route from the RIB; AD decides which protocol installs an identical prefix into the RIB.',
        formula: '1. Most specific /prefix | 2. Lowest AD | 3. Lowest Metric',
        examTip: 'If two routes have different prefix lengths, Administrative Distance is never compared.',
      },
      {
        id: 'c-con-2',
        title: 'OSPF Adjacency Checklist',
        highlight: 'Area + Timers + Subnet + Auth',
        summary: 'Mismatched Hello/Dead timers or Area IDs keep neighbors stuck before FULL state. Process IDs do NOT need to match.',
        formula: 'Broadcast Default: Hello 10s / Dead 40s | Multicast: 224.0.0.5 & 224.0.0.6',
        examTip: 'OSPF Process ID is locally significant only; Area ID must match on both ends.',
      },
    ],
    flashcards: [
      { id: 'fc-con-1', domainId: 'connectivity', tag: 'Routing', front: 'Which route wins for 10.1.5.20: OSPF 10.1.5.0/26 (AD 110) or Static 10.1.5.0/24 (AD 1)?', back: 'OSPF 10.1.5.0/26 wins because Longest Prefix Match (/26 > /24) always takes precedence over Administrative Distance.' },
      { id: 'fc-con-2', domainId: 'connectivity', tag: 'OSPF', front: 'What is the order of OSPF Router ID selection?', back: '1. Manual router-id command, 2. Highest active Loopback IP, 3. Highest active physical interface IP.' },
    ],
  },
  {
    id: 'services',
    code: '4.0',
    title: 'IP Services',
    shortTitle: 'IP Services',
    examWeight: 10,
    summary: 'NAT/PAT, DHCP (DORA & Relay), NTP, DNS, SNMP, Syslog severity levels, and QoS PHB.',
    v11Highlights: ['Syslog severity 0-7 recall', 'DHCP snooping & ip helper-address'],
    lessons: [
      {
        id: 'srv-1',
        heading: 'NAT, PAT (Overload) & DHCP DORA',
        eli5: 'PAT is like an office receptionist sharing one company phone number for 500 employees by tracking each call on a different extension port.',
        summary:
          'PAT maps many private RFC 1918 hosts onto a single public outside interface IP using unique TCP/UDP source ports. DHCP leases IPs via the 4-step DORA exchange; ip helper-address relays broadcasts across routers.',
        keyPoints: [
          'NAT requires ip nat inside on LAN interfaces, ip nat outside on WAN interfaces, and an ACL matching inside traffic.',
          'DHCP DORA: Discover (Broadcast), Offer, Request (Broadcast), Acknowledge.',
          'Configure ip helper-address <dhcp-server-ip> on the router interface facing the DHCP clients.',
        ],
        cliSnippet: {
          title: 'PAT Overload & DHCP Pool',
          lines: [
            'ip dhcp excluded-address 192.168.10.1 192.168.10.10',
            'ip dhcp pool LAN_POOL',
            ' network 192.168.10.0 255.255.255.0',
            ' default-router 192.168.10.1',
            ' dns-server 8.8.8.8',
            'exit',
            'access-list 1 permit 192.168.10.0 0.0.0.255',
            'ip nat inside source list 1 interface GigabitEthernet0/0/1 overload',
          ],
        },
      },
      {
        id: 'srv-2',
        heading: 'NTP, Syslog, SNMP & QoS',
        eli5: 'NTP keeps every router clock synced so Syslog timestamps actually line up during an outage investigation.',
        summary:
          'Network visibility depends on accurate time (NTP stratum 0-15), centralized logging (Syslog UDP 514), polling/traps (SNMPv3 authPriv), and traffic prioritization (QoS DSCP EF for voice).',
        keyPoints: [
          'Syslog levels 0-7: Emergencies (0), Alerts (1), Critical (2), Errors (3), Warnings (4), Notifications (5), Informational (6), Debugging (7).',
          'NTP uses UDP 123; lower stratum number = closer to atomic reference clock (stratum 16 = unsynchronized).',
          'SNMPv3 adds encryption and integrity (authPriv), replacing insecure SNMPv1/v2c community strings.',
        ],
      },
    ],
    concepts: [
      {
        id: 'c-srv-1',
        title: 'Syslog Severity 0-7',
        highlight: 'Every Awesome Cisco Engineer Will Need Icecream Daily',
        summary: 'Setting logging trap 4 logs levels 0 through 4 (Emergencies down to Warnings).',
        formula: '0:Emerg 1:Alert 2:Crit 3:Err 4:Warn 5:Notif 6:Info 7:Debug',
        examTip: 'Lower Syslog numbers mean higher severity.',
      },
    ],
    flashcards: [
      { id: 'fc-srv-1', domainId: 'services', tag: 'DHCP', front: 'Which router interface gets the ip helper-address command for DHCP Relay?', back: 'The router interface connected to the client subnet (facing the hosts sending DHCP Discover broadcasts).' },
      { id: 'fc-srv-2', domainId: 'services', tag: 'Syslog', front: 'What is Syslog severity level 3?', back: 'Errors (0=Emergencies, 1=Alerts, 2=Critical, 3=Errors).' },
    ],
  },
  {
    id: 'security',
    code: '5.0',
    title: 'Security Fundamentals',
    shortTitle: 'Security',
    examWeight: 15,
    summary: 'Threats, AAA, Layer 2 security (Port Security, DHCP Snooping, DAI), Standard/Extended ACLs, and IPsec VPNs.',
    v11Highlights: ['Defense-in-depth Layer 2 triad', 'WPA3 SAE & 802.1X'],
    lessons: [
      {
        id: 'sec-1',
        heading: 'Standard & Extended ACL Placement & Evaluation',
        eli5: 'An ACL is a nightclub bouncer reading a guest list from top to bottom. The first matching line decides your fate, and anyone not on the list is quietly turned away at the bottom.',
        summary:
          'ACLs evaluate rules top-down, stop at the first match, and end with an invisible implicit deny any. Place Extended ACLs close to the source; place Standard ACLs close to the destination.',
        keyPoints: [
          'Standard ACLs (1-99, 1300-1999) filter only by Source IP.',
          'Extended ACLs (100-199, 2000-2699, or Named) filter by Protocol, Source IP, Destination IP, and TCP/UDP Port.',
          'Only one ACL per interface, per protocol, per direction (in or out).',
        ],
        cliSnippet: {
          title: 'Named Extended ACL',
          lines: [
            'ip access-list extended BLOCK_TELNET',
            ' deny tcp any any eq 23',
            ' permit ip any any',
            'exit',
            'interface GigabitEthernet0/0/0',
            ' ip access-group BLOCK_TELNET in',
          ],
        },
        examTrap: 'An ACL with only deny statements blocks ALL traffic because of the implicit deny any at the bottom.',
      },
      {
        id: 'sec-2',
        heading: 'Layer 2 Hardening: Port Security, DHCP Snooping & DAI',
        eli5: 'Port Security locks each wall jack to approved devices, DHCP Snooping blocks fake IP handouts, and DAI checks every ARP claim against that trusted guest book.',
        summary:
          'Securing access switches prevents MAC flooding, rogue DHCP servers, and ARP spoofing (man-in-the-middle) attacks.',
        keyPoints: [
          'Port Security requires switchport mode access first; violation modes are shutdown (default, err-disabled), restrict (drops + logs), and protect (drops silently).',
          'DHCP Snooping marks all ports Untrusted by default; mark uplinks to the legitimate DHCP server as Trusted.',
          'Dynamic ARP Inspection (DAI) validates ARP packets against the DHCP Snooping binding database.',
        ],
      },
    ],
    concepts: [
      {
        id: 'c-sec-1',
        title: 'ACL Placement Rule',
        highlight: 'Extended -> Source | Standard -> Destination',
        summary: 'Extended ACLs drop unwanted traffic early before it crosses the network; Standard ACLs avoid accidentally blocking valid destinations.',
        formula: 'Standard: 1-99 (Src IP) | Extended: 100-199 (5-Tuple)',
        examTip: 'Always verify the direction (in vs out) from the router interface perspective.',
      },
    ],
    flashcards: [
      { id: 'fc-sec-1', domainId: 'security', tag: 'ACLs', front: 'Where should an Extended ACL be placed according to Cisco best practice?', back: 'As close to the source of the traffic as possible.' },
      { id: 'fc-sec-2', domainId: 'security', tag: 'L2 Security', front: 'Which Port Security violation mode drops unauthorized frames AND sends a Syslog/SNMP alert without shutting down the port?', back: 'restrict (protect drops silently; shutdown puts the port into err-disabled).' },
    ],
  },
  {
    id: 'automation',
    code: '6.0',
    title: 'Automation & Programmability',
    shortTitle: 'Automation (v1.1)',
    examWeight: 10,
    summary: 'REST APIs, JSON, SDN controllers, Ansible & Terraform (v1.1), and AI/ML in network operations (v1.1).',
    v11Highlights: ['Terraform IaC added alongside Ansible', 'Generative & Predictive AI/ML in NetOps'],
    lessons: [
      {
        id: 'aut-1',
        heading: 'REST APIs, JSON & SDN Controllers',
        eli5: 'Instead of typing CLI commands into 100 switches by hand, your script sends a structured JSON order form over HTTPS to a controller, and the controller updates all 100 devices.',
        summary:
          'Controller-based networking exposes Northbound REST APIs (HTTP CRUD: GET, POST, PUT/PATCH, DELETE) and communicates with devices over Southbound protocols like NETCONF, RESTCONF, and OpenFlow.',
        keyPoints: [
          'HTTP CRUD mapping: POST (Create), GET (Read), PUT/PATCH (Update), DELETE (Delete).',
          'JSON uses key-value pairs, objects {}, and arrays [].',
          'Cisco Catalyst Center (formerly DNA Center) provides Intent-Based Networking, Assurance, and REST APIs.',
        ],
      },
      {
        id: 'aut-2',
        heading: 'Ansible vs Terraform & AI/ML in NetOps (v1.1)',
        eli5: 'Ansible is a step-by-step chef configuring what goes inside the kitchen; Terraform is the architect who builds the kitchen itself and keeps a blueprint (state file) of every wall.',
        summary:
          'CCNA 200-301 v1.1 retired Puppet and Chef in favor of Terraform alongside Ansible, and added foundational Generative and Predictive AI concepts for modern network operations.',
        keyPoints: [
          'Ansible: agentless (SSH/NETCONF), YAML playbooks, primarily procedural/configuration management.',
          'Terraform: declarative HashiCorp Configuration Language (HCL), tracks infrastructure via a state file, ideal for cloud and multi-domain provisioning.',
          'Predictive AI analyzes telemetry baselines to forecast failures and anomalies; Generative AI assists engineers with config generation, troubleshooting summaries, and natural-language queries.',
        ],
        cliSnippet: {
          title: 'Enable Model-Driven Programmability',
          lines: [
            'configure terminal',
            'restconf',
            'netconf-yang',
            'end',
          ],
        },
        examTrap: 'On CCNA v1.1, Terraform uses HCL and a state file (declarative provisioning); Ansible is agentless over SSH using YAML playbooks.',
        isV11New: true,
      },
    ],
    concepts: [
      {
        id: 'c-aut-1',
        title: 'Ansible vs Terraform (v1.1)',
        highlight: 'YAML Playbooks vs HCL State',
        summary: 'Both are agentless; Ansible excels at day-2 device configuration over SSH, while Terraform manages full declarative infrastructure lifecycle via state files.',
        formula: 'Ansible = YAML + SSH | Terraform = HCL + State File',
        examTip: 'Chef and Puppet were removed in CCNA 200-301 v1.1 and replaced by Terraform.',
        isV11New: true,
      },
      {
        id: 'c-aut-2',
        title: 'AI in Network Operations (v1.1)',
        highlight: 'Predictive vs Generative AI',
        summary: 'Predictive AI forecasts congestion and hardware faults from telemetry; Generative AI drafts configs, explains logs, and accelerates root-cause triage.',
        examTip: 'Always verify AI-generated CLI configs in a lab or staging environment before production rollout.',
        isV11New: true,
      },
    ],
    flashcards: [
      { id: 'fc-aut-1', domainId: 'automation', tag: 'v1.1 IaC', front: 'Which Infrastructure-as-Code tool replaced Puppet and Chef in the CCNA 200-301 v1.1 blueprint?', back: 'Terraform (declarative HCL with a state file).' },
      { id: 'fc-aut-2', domainId: 'automation', tag: 'v1.1 AI', front: 'How does Predictive AI differ from Generative AI in network operations?', back: 'Predictive AI forecasts anomalies and failures from telemetry patterns; Generative AI creates text, configs, or troubleshooting summaries from prompts.' },
      { id: 'fc-aut-3', domainId: 'automation', tag: 'REST', front: 'Which HTTP method retrieves data without modifying server state?', back: 'GET (Read in CRUD).' },
    ],
  },
];
