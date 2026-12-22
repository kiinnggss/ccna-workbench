import type { CurriculumModule } from '../types';

export const CURRICULUM_MODULES: CurriculumModule[] = [
  {
    id: 'fundamentals',
    code: '1.0',
    title: 'Network Fundamentals, Topologies & OSI',
    shortTitle: 'Topologies & OSI',
    examWeight: 20,
    summary: 'Physical/logical topologies, cabling rules, the 7-layer OSI & TCP/IP models, IPv4/IPv6 addressing, and controllers.',
    v11Highlights: ['Topologies & Cabling Lab', '7-Layer OSI PDU Trace', 'Catalyst Center Controllers'],
    lessons: [
      {
        id: 'unit1-topologies',
        heading: 'Network Topologies & Choosing the Right Cable',
        eli5: 'A Star network works like a neighborhood roundabout. Every desk computer and office printer connects directly to one central switch, so one unplugged cable only affects that one desk instead of taking down the whole office.',
        summary:
          'Networking starts with how devices physically connect and which cable carries the signal between them. Offices rely on Star layouts, large campuses stack three switch layers, and modern data centers use Spine-Leaf designs for steady speed. Picking the right copper, fiber, or console cable brings those physical links online.',
        keyPoints: [
          'Use a Copper Straight-Through cable to link devices that play different roles, such as a computer, printer, wireless access point, or router plugged into a switch.',
          'Use a Copper Cross-Over cable to link matching roles such as switch to switch, router to router, or PC to PC. Modern switches detect wiring automatically through Auto-MDIX, while older Catalyst 2950 and 2811 gear still need the exact cable.',
          'Copper Ethernet cables top out at 100 meters. For longer runs, Multi-Mode Fiber reaches around 550 meters across a campus, and Single-Mode Fiber uses a laser beam to reach 10 to 40 kilometers or more.',
          'A light-blue Console rollover cable links your laptop serial port directly to a router or switch Console port so you can configure the device before it even has an IP address.',
        ],
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Wiring rooms so one mistake never blacks out the building',
            body: 'Picture stringing holiday lights where one loose bulb kills the entire strand. Now compare that to household outlets wired back to a central breaker panel. If you unplug your toaster, the refrigerator and lamps keep running without a hiccup.',
            analogy: 'A central electrical panel isolates every wall outlet so one broken cord stays a local problem.',
            takeaway: 'Good physical layouts keep a single cut wire from stopping everyone else.',
          },
          {
            tag: 'Meet the networking term',
            title: 'Star LANs, 3-Tier Campuses, and Spine-Leaf Data Centers',
            body: 'In office networking, that central-hub layout is called a Star topology, with a switch sitting in the middle of the floor. Big campuses stack switches into Access, Distribution, and Core layers, while cloud data centers use Spine-Leaf grids so any server talks to any other server in exactly two hops.',
            analogy: 'Think of Star as one cul-de-sac, 3-Tier as neighborhood streets feeding into a highway, and Spine-Leaf as a uniform city grid.',
            takeaway: 'Match the layout to where traffic flows: desks to the internet in offices, or server to server in data centers.',
          },
          {
            tag: 'How it actually works',
            title: 'Matching transmit and receive wires on the cable',
            body: 'Inside a copper network cable, one pair of wires speaks while another pair listens. When a PC plugs into a switch, the PC speaks on the exact wires the switch listens on, so a Straight-Through cable lines up neatly. When two identical devices plug together, both try to speak on the same pair unless a Cross-Over cable swaps transmit to receive.',
            takeaway: 'Different device roles use Straight-Through; identical roles need Cross-Over unless Auto-MDIX is active.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'Wrong cables, dead links, and the 100-meter copper wall',
            body: 'If you wire two legacy switches without Auto-MDIX using a Straight-Through cable, the link lights stay red and zero frames cross. Stretching copper Ethernet past 100 meters weakens the electrical signal and causes drops, which is why engineers switch to fiber optic glass between buildings.',
            takeaway: 'On the CCNA exam, watch for legacy 2950 switches without Auto-MDIX, 100-meter copper limits, and Single-Mode versus Multi-Mode fiber distances.',
          },
        ],
        checkpoint: {
          question: 'You are wiring a legacy Catalyst 2950 switch (no Auto-MDIX) to another Catalyst 2950 switch. Which cable must you choose in Packet Tracer?',
          options: ['Copper Straight-Through', 'Copper Cross-Over', 'Console (Rollover)', 'Coaxial'],
          correctIndex: 1,
          explanation: 'Two switches operate at the same OSI layer (like devices) and use identical Tx/Rx pins, so they require a Copper Cross-Over cable when Auto-MDIX is absent.',
        },
        ptLabId: 'pt-lab-star-topology',
        ptLabAction: 'Build a Star LAN with a 2960 Switch, PCs & Printer in Packet Tracer',
      },
      {
        id: 'unit2-osi',
        heading: 'The 7-Layer OSI Model & Encapsulation',
        eli5: 'Opening a website wraps your request inside nested shipping layers. Layer 4 labels the app port, Layer 3 writes the start and end IP addresses, Layer 2 stamps the next-hop hardware MAC addresses, and Layer 1 turns everything into electrical or light pulses on the wire.',
        summary:
          'When a computer sends data, it packs headers layer by layer from Layer 7 down to Layer 1 in a process called encapsulation. The receiving device unpacks those headers from Layer 1 back up to Layer 7 through decapsulation. Along the journey, every router peels off the Layer 2 frame, checks the Layer 3 IP address, and builds a fresh Layer 2 frame for the next hop.',
        keyPoints: [
          'Data changes its name at each lower layer: Segment at Layer 4, Packet at Layer 3, Frame at Layer 2, and raw Bits at Layer 1.',
          'Before sending an IPv4 packet locally, a device runs Address Resolution Protocol, or ARP, broadcasting a local question to learn the matching Layer 2 MAC address.',
          'Transmission Control Protocol, or TCP, uses a three-way handshake to guarantee complete delivery for web pages and SSH logins. User Datagram Protocol, or UDP, skips retries for faster voice calls, DHCP requests, and quick DNS lookups.',
          'IP addresses stay the same from sender to final receiver, while MAC addresses get rewritten on every hop across a router.',
        ],
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Nested envelopes for cross-country mail',
            body: 'Suppose you write a letter to a friend in another city. You put the letter inside an envelope with your friend’s home address, drop it in a mail bin, and a local driver carries it to the airport in a cargo crate labeled for the next hub. The letter inside never changes, even though the outer shipping crates get swapped at every transfer.',
            analogy: 'Your friend’s home address stays on the envelope all trip, while each delivery truck puts its own local transfer tag on the outside crate.',
            takeaway: 'Separating end-to-end delivery from hop-by-hop transport lets each stage do one simple job.',
          },
          {
            tag: 'Meet the networking term',
            title: 'The 7-Layer OSI Model and Protocol Data Units',
            body: 'Engineers map those shipping steps onto the seven-layer Open Systems Interconnection, or OSI, model. Layer 7 is the user app, Layer 4 picks TCP or UDP ports, Layer 3 handles IP addresses, Layer 2 handles local Ethernet MAC addresses, and Layer 1 is the physical wire. Wrapping headers on the way out is encapsulation; unwrapping them on arrival is decapsulation.',
            takeaway: 'Memorize the lower four Protocol Data Unit names in order: Segment at Layer 4, Packet at Layer 3, Frame at Layer 2, Bits at Layer 1.',
          },
          {
            tag: 'How it actually works',
            title: 'Tracing one web click from laptop to server',
            body: 'Your browser creates an HTTP request at Layer 7 and hands it to TCP at Layer 4 with destination port 80. Layer 3 stamps your IP and the server’s IP. Before Layer 2 can finish the Ethernet frame, your laptop uses ARP to find its router’s MAC address. When the frame hits the router, the router strips the old MAC header, checks its routing table, and wraps the exact same IP packet in a brand-new MAC header for the next link.',
            takeaway: 'Source and destination IP stay constant end to end; source and destination MAC change at every router hop.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'Mixing up TCP versus UDP and MAC versus IP behavior',
            body: 'Beginners often expect a router to change the IP address at each hop, or expect ARP to cross into another subnet. ARP broadcasts stop at the router boundary, so your PC always runs ARP for its default gateway whenever the destination lives on another network.',
            takeaway: 'When a CCNA question traces a packet through a router, only the Layer 2 MAC header changes between hops unless NAT is configured.',
          },
        ],
        checkpoint: {
          question: 'When a frame travels from Laptop0 through Router0 to WebServer0 on another subnet, which addresses change as it crosses Router0?',
          options: [
            'Source and Destination IPv4 addresses',
            'Source and Destination MAC addresses (Layer 2 header)',
            'TCP destination port number',
            'Neither MAC nor IP addresses change',
          ],
          correctIndex: 1,
          explanation: 'Routers strip the incoming Layer 2 Ethernet frame, inspect the Layer 3 IP header (which stays end-to-end), and re-encapsulate with a new Layer 2 MAC header for the next hop.',
        },
        ptLabId: 'pt-lab-osi-simulation',
        ptLabAction: 'Open Simulation Mode & inspect all 7 OSI layers on a live PDU',
      },
      {
        id: 'fun-2',
        heading: 'IPv4 Subnetting, RFC 1918 & IPv6 Addressing',
        eli5: 'A subnet mask works like a cardboard stencil held over an IP address. The binary ones uncover the street name, which is the network ID, and the binary zeros leave the house numbers open for individual devices.',
        summary:
          'IPv4 addresses are 32 bits long and use compact slash notation like /24 or /26 to slice big blocks into right-sized subnets without waste. Private indoor networks reuse RFC 1918 ranges, while modern IPv6 expands to 128 bits written in hexadecimal, removes broadcasts, and gives every interface an automatic Link-Local address.',
        keyPoints: [
          'To find usable host count in any IPv4 subnet, count the leftover host bits by taking 32 minus the slash number, calculate 2 to that power, and subtract 2 for the network ID and broadcast address.',
          'Private IPv4 ranges reserved by RFC 1918 for indoor LANs are 10.0.0.0/8, 172.16.0.0/12, and 192.168.0.0/16.',
          'IPv6 uses three core unicast types: Global Unicast starting with 2000::/3 for the public internet, Unique Local in FC00::/7 for private networks, and Link-Local in FE80::/10 for automatic local-link communication.',
          'Shorten any IPv6 address by dropping leading zeros inside each four-character group and replacing one continuous block of all-zero groups with a double colon ::.',
        ],
        showVisualSubnetLab: true,
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Why one giant building needs numbered floors and wings',
            body: 'Imagine delivering packages to a warehouse with 250 employees where every desk has a random sticker and no department aisles. Finding anyone takes forever, and every announcement over the speaker interrupts everyone. Splitting the floor into neat wings of 30 or 60 desks makes delivery fast and keeps each team quiet.',
            analogy: 'Carving an IP block into subnets is just like laying out distinct wings in a building so each team gets only the space it needs.',
            takeaway: 'Subnetting organizes devices into clean groups and stops networks from wasting limited IPv4 addresses.',
          },
          {
            tag: 'Meet the networking term',
            title: 'CIDR Slash Prefixes and the Subnet Mask',
            body: 'An IPv4 address always holds 32 binary bits split into four 8-bit octets. Classless Inter-Domain Routing, or CIDR, writes a slash number like /26 to show that the first 26 bits name the network and the last 6 bits number the hosts inside it. Because 2 to the 6th power equals 64, a /26 block has 64 total addresses and 62 usable host addresses.',
            takeaway: 'Every time you move the slash prefix up by 1 bit, you cut the subnet size in half and double the number of subnets.',
          },
          {
            tag: 'How it actually works',
            title: 'Finding network ID, broadcast, and IPv6 shorthand',
            body: 'In every normal IPv4 subnet, the very first address is reserved as the network ID and the very last address is the broadcast address, leaving everything in between for devices. For example, 192.168.10.64/26 covers .64 through .127, so devices use .65 through .126. In IPv6, addresses grow to 128 bits split into eight hex groups, and every enabled port automatically builds an FE80:: Link-Local address to talk to its direct neighbors.',
            takeaway: 'Practice block sizes until they feel automatic: /24 is 256, /25 is 128, /26 is 64, /27 is 32, /28 is 16, /29 is 8, and /30 is 4.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'Assigning a network ID or using :: twice in IPv6',
            body: 'Two classic mistakes break labs and cost exam points. First, trying to assign the network address or broadcast address to a PC fails because those two addresses cannot belong to hosts. Second, writing :: twice inside one IPv6 address makes it impossible to tell how many zero groups each :: replaced.',
            takeaway: 'Always subtract 2 for usable IPv4 hosts, and never use :: more than once in an IPv6 address.',
          },
        ],
        examTrap: 'You may only use :: once inside an IPv6 address; using it twice makes the expanded length ambiguous.',
        checkpoint: {
          question: 'How many usable host IPv4 addresses exist inside a 192.168.10.64/26 subnet?',
          options: ['30', '62', '64', '126'],
          correctIndex: 1,
          explanation: 'A /26 leaves 6 host bits (32 - 26 = 6). 2^6 - 2 = 62 usable host addresses.',
        },
        ptLabId: 'pt-lab-star-topology',
        ptLabAction: 'Assign IPv4 subnets on Desktop PCs in Packet Tracer',
      },
      {
        id: 'fun-3',
        heading: 'Controllers, Virtualization & Cloud Connectivity (v1.1)',
        eli5: 'Instead of driving to 200 street intersections to reprogram every traffic light by hand, a software controller sits in one central room and pushes safe, matching timing rules to every light at once.',
        summary:
          'Modern networks rely on central software controllers, virtual servers, and flexible cloud links rather than isolated boxes configured one by one. CCNA 200-301 v1.1 highlights Cisco Catalyst Center for campus networks, Wireless LAN Controllers for Wi-Fi fleets, Type 1 and Type 2 hypervisors, and business WAN options that link offices to the cloud.',
        keyPoints: [
          'Software-defined controllers separate the thinking brain, called the control plane, from the packet-moving muscle, called the data plane, so engineers set policy once and push it everywhere.',
          'Cisco Catalyst Center, formerly called Cisco DNA Center, manages enterprise switches and routers from one dashboard, while a Wireless LAN Controller, or WLC, coordinates dozens of lightweight Wi-Fi access points.',
          'A Type 1 bare-metal hypervisor such as VMware ESXi or Linux KVM runs straight on physical server hardware for production speed. A Type 2 hypervisor runs as an app inside Windows or macOS for home labs.',
          'Branches connect to headquarters and cloud providers over private MPLS telecom circuits, encrypted internet VPN tunnels, Software-Defined WAN overlays, or dedicated Direct Cloud Connect links.',
        ],
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Why managing 200 buildings one thermostat at a time fails',
            body: 'If you own one coffee shop, walking over to turn the thermostat dial takes five seconds. If you run 200 shops across the country, editing each wall unit by hand causes typos, wasted energy, and inconsistent settings. A central cloud thermostat lets you update every store schedule accurately from one screen.',
            analogy: 'Central controllers do for network switches and Wi-Fi access points what smart building software does for hundreds of thermostats.',
            takeaway: 'Manual box-by-box changes do not scale once a company grows past a handful of devices.',
          },
          {
            tag: 'Meet the networking term',
            title: 'Control Plane, Data Plane, Catalyst Center, and WLC',
            body: 'Inside any switch or router, the data plane rapidly moves packets from port to port, while the control plane decides where traffic should go. Controllers like Cisco Catalyst Center and the Wireless LAN Controller pull that decision-making into one shared dashboard so every switch and access point enforces the exact same intent.',
            takeaway: 'Remember the CCNA v1.1 rename: Cisco DNA Center is now Cisco Catalyst Center.',
          },
          {
            tag: 'How it actually works',
            title: 'Virtualizing servers and connecting branches to cloud apps',
            body: 'Instead of buying ten physical servers that sit mostly idle, data centers install a Type 1 hypervisor directly onto bare-metal hardware and run many isolated Virtual Machines on one box. Offices then link to those cloud apps using private leased circuits, encrypted internet VPNs, or Software-Defined WAN, which automatically steers video calls onto the cleanest available line.',
            takeaway: 'Type 1 hypervisors run directly on hardware for data centers; Type 2 hypervisors run on top of a desktop operating system.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'Confusing controller roles and hypervisor types',
            body: 'Exam questions love to swap Type 1 and Type 2 hypervisors or test whether a Wireless LAN Controller handles local packet forwarding by itself. Lightweight access points still forward radio frames at the edge, yet they depend on their WLC tunnel for configuration, radio tuning, and security policies.',
            takeaway: 'Know the plane split, the Catalyst Center rename, Type 1 versus Type 2 hypervisors, and core WAN cloud links.',
          },
        ],
        isV11New: true,
        ptLabId: 'pt-lab-automation-v11',
        ptLabAction: 'Explore a Controller-to-Router fabric in Packet Tracer',
      },
    ],
    concepts: [
      {
        id: 'c-fun-1',
        title: 'Usable Host Formula',
        highlight: '2^h - 2',
        summary: 'Subtract 2 from total addresses for network ID and broadcast (except /31 P2P and /32 host routes).',
        formula: 'Usable Hosts = 2^(32 - prefix) - 2',
        examTip: 'Block sizes: /24=256, /25=128, /26=64, /27=32, /28=16, /29=8, /30=4.',
      },
      {
        id: 'c-fun-2',
        title: 'IPv6 Link-Local',
        highlight: 'FE80::/10',
        summary: 'Mandatory on every IPv6-enabled interface; non-routable off-link and used by NDP and OSPFv3.',
        formula: 'Link-Local: FE80::/10 | All-Routers Multicast: FF02::2',
        examTip: 'An interface holds both a Link-Local (FE80::) and Global Unicast address simultaneously.',
      },
    ],
    flashcards: [
      { id: 'fc-fun-1', domainId: 'fundamentals', tag: 'IPv6', front: 'What is the IPv6 Link-Local address range?', back: 'FE80::/10 (mandatory on every IPv6 interface, local segment only).' },
      { id: 'fc-fun-2', domainId: 'fundamentals', tag: 'Topology', front: 'Why do data centers prefer Spine-Leaf over 3-tier topologies?', back: 'Every Leaf is exactly two hops from any other Leaf, giving consistent low latency for East-West traffic.' },
      { id: 'fc-fun-3', domainId: 'fundamentals', tag: 'v1.1', front: 'What is the modern name for Cisco DNA Center in CCNA v1.1?', back: 'Cisco Catalyst Center.' },
    ],
  },
  {
    id: 'foundations',
    code: '0.0',
    title: 'Cisco IOS CLI & Console Management',
    shortTitle: 'IOS CLI & Console',
    examWeight: 0,
    summary: 'Out-of-band Console cabling, Cisco IOS modes, RAM/NVRAM/Flash memory, configuration register, and SSHv2 hardening.',
    v11Highlights: ['RS-232 Console Terminal Lab', 'SSHv2 & Type 9 scrypt secrets'],
    lessons: [
      {
        id: 'unit3-ios',
        heading: 'Console Access, IOS Modes & Memory Architecture',
        eli5: 'Plugging a light-blue Console cable from your laptop into a router Console port is like connecting a mechanic’s diagnostic screen straight to a car engine. It works immediately, even before the router has an IP address or any live network links.',
        summary:
          'Cisco IOS guards devices with step-by-step command modes so casual viewing stays separate from configuration edits. Live settings sit in temporary RAM memory and disappear on reboot until you save them into permanent NVRAM. For everyday remote work, engineers lock down Secure Shell version 2, or SSHv2, so logins stay encrypted.',
        keyPoints: [
          'Cisco IOS climbs through clear prompt levels: User EXEC shown as Router> for basic checks, Privileged EXEC shown as Router# for full inspection and saving, and Global Config shown as Router(config)# for editing settings.',
          'RAM holds the active running-config, routing table, and MAC table, and wipes clean if power drops. NVRAM stores the saved startup-config and the configuration register.',
          'Normal boot uses configuration register 0x2102 to load NVRAM. Password recovery switches it to 0x2142 so the router boots clean without deleting the saved file.',
          'Turning on encrypted SSHv2 requires four items first: a custom hostname, an ip domain-name, 2048-bit RSA encryption keys, and a local username paired with login local on the virtual terminal lines.',
        ],
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Drafting on a whiteboard versus saving in a locked binder',
            body: 'Imagine updating house rules on a dry-erase whiteboard while keeping the official copy inside a fireproof binder. Any edits you write on the whiteboard take effect right away, yet if someone wipes the board overnight, everything snaps back to the binder unless you copied your updates down first.',
            analogy: 'RAM running-config is the live whiteboard; NVRAM startup-config is the saved binder that survives a power outage.',
            takeaway: 'Every Cisco change works live right away, yet disappears after a reboot until you save it.',
          },
          {
            tag: 'Meet the networking term',
            title: 'Console Port, IOS Modes, and SSHv2',
            body: 'On day one, a brand-new router has no IP address, so you plug a light-blue rollover Console cable from your PC serial port into the router Console port. You step from User EXEC into Privileged EXEC with enable, then enter Global Config with configure terminal. Once configured, you switch to encrypted SSH version 2 so you can manage the router safely over the network.',
            takeaway: 'Use Console for first-time setup and emergency recovery, and use SSHv2 for daily remote management.',
          },
          {
            tag: 'How it actually works',
            title: 'Turning on SSHv2 in the right order',
            body: 'Cisco IOS refuses to create RSA encryption keys while the router still has its default name "Router" or no domain name. You first set a custom hostname and ip domain-name so IOS can tag the keys, generate a 2048-bit RSA key pair, require SSH version 2, add a local encrypted admin account, and tell the virtual terminal lines to accept only SSH.',
            takeaway: 'Always set hostname and ip domain-name before running crypto key generate rsa.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'Reversing copy commands and losing unsaved work',
            body: 'Typing copy startup-config running-config backward loads old saved settings on top of your live work instead of saving it. Another common surprise is forgetting transport input ssh on virtual terminal lines, which leaves unencrypted Telnet open or blocks remote logins completely.',
            takeaway: 'Save with copy running-config startup-config, and check that hostname, domain name, RSA keys, and VTY login local are all present for SSH.',
          },
        ],
        cliSnippet: {
          title: 'Day-Zero SSHv2 Hardening Template',
          lines: [
            'enable',
            'configure terminal',
            'hostname HQ-R1',
            'no ip domain-lookup',
            'ip domain-name corp.local',
            'crypto key generate rsa modulus 2048',
            'ip ssh version 2',
            'username admin secret Cisco123!',
            'line vty 0 4',
            ' login local',
            ' transport input ssh',
            'end',
            'copy running-config startup-config',
          ],
        },
        decodedCli: [
          {
            command: 'enable',
            plain: 'Step up from basic User EXEC mode with the > prompt into Privileged EXEC mode with the # prompt so you can view full settings and make changes.',
          },
          {
            command: 'configure terminal',
            plain: 'Enter Global Configuration mode so your typed commands actively edit the router settings in RAM.',
          },
          {
            command: 'hostname HQ-R1',
            plain: 'Rename the router from default Router to HQ-R1. A custom name is required before generating SSH keys.',
          },
          {
            command: 'no ip domain-lookup',
            plain: 'Stop the router from freezing for 30 seconds to search DNS whenever you accidentally mistype a command.',
          },
          {
            command: 'ip domain-name corp.local',
            plain: 'Assign a domain suffix so the router can pair it with the hostname to identify its RSA encryption keys.',
          },
          {
            command: 'crypto key generate rsa modulus 2048',
            plain: 'Create a strong 2048-bit RSA public and private key pair used to encrypt SSH connections.',
          },
          {
            command: 'ip ssh version 2',
            plain: 'Force the router to accept only modern SSH version 2 and reject weaker legacy SSH version 1.',
          },
          {
            command: 'username admin secret Cisco123!',
            plain: 'Create a local user named admin with a strongly hashed password stored safely in the config.',
          },
          {
            command: 'line vty 0 4',
            plain: 'Select the first five virtual terminal slots, lines 0 through 4, used for remote network logins.',
          },
          {
            command: 'login local',
            plain: 'Require remote callers on these virtual lines to sign in using the local username database you created.',
          },
          {
            command: 'transport input ssh',
            plain: 'Allow encrypted SSH connections only and completely block plain-text Telnet on these lines.',
          },
          {
            command: 'end',
            plain: 'Exit configuration mode straight back to the Privileged EXEC # prompt.',
          },
          {
            command: 'copy running-config startup-config',
            plain: 'Save the live configuration from temporary RAM into permanent NVRAM so your settings survive a reboot.',
          },
        ],
        examTrap: 'Running copy startup-config running-config merges old NVRAM settings into RAM instead of saving.',
        checkpoint: {
          question: 'Before generating RSA keys for SSHv2 on a factory-default Cisco router, which two commands must be configured first?',
          options: [
            'ip route and router ospf',
            'hostname (non-default) and ip domain-name',
            'spanning-tree mode rapid-pvst and vlan 10',
            'ip dhcp pool and ip nat inside',
          ],
          correctIndex: 1,
          explanation: 'IOS uses the device hostname and domain name to construct the FQDN identifier for the RSA key pair.',
        },
        ptLabId: 'pt-lab-console-ssh',
        ptLabAction: 'Wire a Console cable & harden HQ-R1 via PC Terminal in Packet Tracer',
      },
    ],
    concepts: [
      {
        id: 'c-fnd-1',
        title: 'Config Register',
        highlight: '0x2102 vs 0x2142',
        summary: 'Bit 6 (0x0040) instructs the bootloader to skip startup-config in NVRAM for password recovery.',
        formula: '0x2102 = Normal Boot | 0x2142 = Ignore NVRAM',
        examTip: '0x2142 never erases NVRAM; it only skips loading it during boot.',
      },
    ],
    flashcards: [
      { id: 'fc-fnd-1', domainId: 'foundations', tag: 'IOS CLI', front: 'Which key sequence aborts a hung DNS lookup or traceroute in Cisco IOS?', back: 'Ctrl + Shift + 6 (also written Ctrl + ^).' },
      { id: 'fc-fnd-2', domainId: 'foundations', tag: 'Memory', front: 'Where does Cisco IOS store the startup-config file?', back: 'NVRAM (Non-Volatile RAM).' },
    ],
  },
  {
    id: 'access',
    code: '2.0',
    title: 'Network Access: VLANs, Trunks & Rapid PVST+',
    shortTitle: 'VLANs & STP (v1.1)',
    examWeight: 20,
    summary: 'VLAN segmentation, 802.1Q trunking, EtherChannel (LACP), Rapid PVST+, v1.1 STP Guards, and Cisco Wireless.',
    v11Highlights: ['VLAN & Trunk Lab', 'STP Root Guard, Loop Guard & BPDU Guard (v1.1)'],
    lessons: [
      {
        id: 'unit5-vlans',
        heading: 'VLANs, 802.1Q Trunking & Broadcast Domains',
        eli5: 'Virtual LANs slice one physical switch into separate mini-switches using software, and an 802.1Q trunk is a shared expressway between switches that clips a color-coded tag onto every frame so Sales traffic never mixes with Engineering traffic.',
        summary:
          'Instead of buying separate switches for every department, engineers assign desk ports as Access ports inside individual VLANs. When two switches need to carry multiple departments across a single uplink cable, they run an IEEE 802.1Q trunk that tags frames by VLAN number. One special Native VLAN crosses untagged and must match on both ends.',
        keyPoints: [
          'Every VLAN forms its own isolated Layer 2 broadcast domain. Computers in different VLANs cannot talk to each other even on the same switch unless a Layer 3 router or multilayer switch routes between them.',
          'Access ports face end devices like desktops or printers, carry one data VLAN, and send ordinary untagged Ethernet frames.',
          'IEEE 802.1Q trunk links insert a tiny 4-byte tag containing the 12-bit VLAN number so a single cable can carry up to 4094 VLANs between switches or up to a router.',
          'Move the untagged Native VLAN away from factory default VLAN 1, such as setting it to VLAN 99, and make sure both ends of the trunk match to prevent security flaws and traffic leaks.',
        ],
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Sharing one office building without sharing private rooms',
            body: 'Suppose Sales and Engineering move onto the same floor. You do not need to construct two separate buildings just to keep payroll calls and engineering whiteboards separate. You put up locked glass partitions for each department, then use one main elevator shaft with color-coded floor badges to move people between wings.',
            analogy: 'VLANs are the glass department walls inside one switch, and a trunk cable is the shared elevator carrying badge-tagged visitors between floors.',
            takeaway: 'Logical separation saves hardware cost while keeping department chatter contained.',
          },
          {
            tag: 'Meet the networking term',
            title: 'Access Ports, VLANs, and 802.1Q Trunks',
            body: 'A Virtual Local Area Network, or VLAN, groups switch ports into isolated Layer 2 networks. Ports facing user laptops are set as Access ports belonging to one VLAN. The cable linking two switches is set as an 802.1Q Trunk so frames from Sales VLAN 10 and Engineering VLAN 20 ride side by side without getting mixed up.',
            takeaway: 'Use Access ports for end devices and 802.1Q Trunk ports for switch-to-switch or switch-to-router links.',
          },
          {
            tag: 'How it actually works',
            title: 'Tagging on entry, stripping on exit',
            body: 'When a Sales PC plugged into FastEthernet0/1 sends an untagged frame, Switch 1 looks up that port’s VLAN number, 10. Before sending the frame across the trunk to Switch 2, Switch 1 slides a 4-byte 802.1Q tag marked VLAN 10 into the frame header. Switch 2 reads tag 10, removes the tag, and delivers a clean untagged frame only to ports in VLAN 10.',
            takeaway: 'End computers never see 802.1Q tags; switches add them entering a trunk and strip them leaving an access port.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'Native VLAN mismatches and expecting switches to route',
            body: 'If Switch 1 sends Native VLAN 99 untagged while Switch 2 expects Native VLAN 1 untagged, frames silently jump into the wrong department and trigger mismatch warnings. Also remember that a pure Layer 2 switch never forwards frames from VLAN 10 to VLAN 20 on its own; inter-VLAN pings always require a Layer 3 gateway.',
            takeaway: 'Match Native VLANs on both ends of every trunk, and route between different VLANs with a Layer 3 device.',
          },
        ],
        cliSnippet: {
          title: 'VLAN & 802.1Q Trunk Configuration',
          lines: [
            'vlan 10',
            ' name SALES',
            'vlan 20',
            ' name ENG',
            'interface GigabitEthernet0/1',
            ' switchport mode trunk',
            ' switchport trunk native vlan 99',
            'interface FastEthernet0/1',
            ' switchport mode access',
            ' switchport access vlan 10',
          ],
        },
        decodedCli: [
          {
            command: 'vlan 10',
            plain: 'Create Virtual LAN number 10 in the switch VLAN database and enter VLAN configuration mode.',
          },
          {
            command: 'name SALES',
            plain: 'Give VLAN 10 a clear human-readable label called SALES so troubleshooting output makes instant sense.',
          },
          {
            command: 'vlan 20',
            plain: 'Create Virtual LAN number 20 as a second isolated network on the same physical switch.',
          },
          {
            command: 'name ENG',
            plain: 'Label VLAN 20 as ENG for the Engineering team.',
          },
          {
            command: 'interface GigabitEthernet0/1',
            plain: 'Select the high-speed uplink port GigabitEthernet0/1 that connects to the neighboring switch.',
          },
          {
            command: 'switchport mode trunk',
            plain: 'Lock this port into 802.1Q trunk mode so it carries tagged frames for multiple VLANs over one wire.',
          },
          {
            command: 'switchport trunk native vlan 99',
            plain: 'Change the untagged Native VLAN on this trunk away from default VLAN 1 to dedicated VLAN 99.',
          },
          {
            command: 'interface FastEthernet0/1',
            plain: 'Select desk-facing switch port FastEthernet0/1 where a Sales computer plugs in.',
          },
          {
            command: 'switchport mode access',
            plain: 'Force this port into Access mode for a single end device so it never tries to negotiate a trunk.',
          },
          {
            command: 'switchport access vlan 10',
            plain: 'Assign this desk port to VLAN 10 so the connected computer joins the SALES network.',
          },
        ],
        checkpoint: {
          question: 'PC-Sales is on SW1 Fa0/1 (VLAN 10) and PC-Eng is on SW2 Fa0/1 (VLAN 20) connected by an 802.1Q trunk with no router. What happens when PC-Sales pings PC-Eng?',
          options: [
            'Ping succeeds because both PCs are on switches',
            'Switch drops the frame because VLAN 10 and VLAN 20 are separate Layer 2 broadcast domains',
            'Trunk automatically converts VLAN 10 to VLAN 20',
            'STP blocks the PC ports',
          ],
          correctIndex: 1,
          explanation: 'VLANs isolate Layer 2 broadcast domains. Routing between VLAN 10 and VLAN 20 requires a Layer 3 device (Router-on-a-Stick or Multilayer Switch SVI).',
        },
        ptLabId: 'pt-lab-vlans-trunk',
        ptLabAction: 'Configure VLAN 10/20, wire an 802.1Q trunk & test isolation in Packet Tracer',
      },
      {
        id: 'unit6-stp',
        heading: 'Rapid PVST+, v1.1 STP Guards & EtherChannel',
        eli5: 'Spanning Tree elects one boss switch called the Root Bridge and puts spare loop cables on standby so traffic never spins in endless circles. Modern STP Guards lock that layout down so a rogue switch or one-way broken wire cannot hijack the network.',
        summary:
          'Backup cables between switches protect against hardware failure, yet physical loops cause broadcast storms that crash a LAN in seconds. Rapid PVST+ converges in seconds by keeping loop links blocked until needed. CCNA 200-301 v1.1 places extra focus on three protective guards, BPDU Guard, Root Guard, and Loop Guard, alongside LACP EtherChannel link bundling.',
        keyPoints: [
          'Switches elect the Root Bridge by choosing the lowest Bridge ID, which combines priority plus VLAN ID plus MAC address. You tune priority in steps of 4096 so your core switch always wins.',
          'Enable PortFast plus BPDU Guard together on user-facing access ports. PortFast skips the 30-second startup wait, and BPDU Guard instantly shuts the port into err-disabled if someone plugs in an unauthorized switch.',
          'Enable Root Guard on ports facing downstream switches. If a downstream switch advertises a better priority, Root Guard blocks that port in root-inconsistent mode and automatically recovers once those messages stop.',
          'Enable Loop Guard on standby links so a silent one-way fiber break never tricks a blocked port into turning on and creating a loop.',
        ],
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Keeping a spare bridge closed until the main bridge breaks',
            body: 'Think of two islands joined by a ring road with two bridges. Having a second bridge is wonderful in case storms close the first one, yet if clueless delivery robots keep looping around both bridges forever, traffic locks solid. Placing temporary gates across one bridge keeps traffic smooth while standing ready to open in seconds if the main bridge fails.',
            analogy: 'Spanning Tree is the automated gatekeeper that blocks one backup link in every loop and opens it only when a primary link goes down.',
            takeaway: 'Redundant switch cables need automatic loop prevention so broadcasts cannot spin forever.',
          },
          {
            tag: 'Meet the networking term',
            title: 'Rapid PVST+, Root Bridge, and BPDUs',
            body: 'Switches run Rapid Per-VLAN Spanning Tree Plus, or Rapid PVST+, and trade tiny status messages called Bridge Protocol Data Units, or BPDUs, every two seconds. They elect one Root Bridge with the lowest Bridge ID, pick one fastest Root Port per non-root switch, and put extra loop links into an Alternate blocking role.',
            takeaway: 'Lower Bridge ID wins Root Bridge; every other switch aligns its shortest path back to that single leader.',
          },
          {
            tag: 'How it actually works',
            title: 'Securing the tree with v1.1 STP Guards',
            body: 'On a desk port, you enable PortFast so laptops get online immediately, then pair it with BPDU Guard so any plugged-in rogue switch gets shut down on the spot. On ports facing building closets, Root Guard blocks any downstream switch trying to steal the Root Bridge crown. On blocked redundant uplinks, Loop Guard watches for missing BPDUs caused by one-way cable failures and refuses to unblock blindly.',
            takeaway: 'Access port gets PortFast + BPDU Guard; downstream switch link gets Root Guard; redundant uplink gets Loop Guard.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'Err-disabled versus root-inconsistent recovery',
            body: 'CCNA v1.1 loves contrasting how the guards recover. BPDU Guard puts an offending port into err-disabled, which stays completely dead until an engineer runs shutdown then no shutdown or configures automatic recovery. Root Guard places the port into root-inconsistent and automatically restores forwarding as soon as superior BPDUs stop arriving.',
            takeaway: 'Never put PortFast on a switch-to-switch trunk, and remember BPDU Guard uses err-disabled while Root Guard uses root-inconsistent.',
          },
        ],
        cliSnippet: {
          title: 'Rapid PVST+ & v1.1 Guard Hardening',
          lines: [
            'spanning-tree mode rapid-pvst',
            'spanning-tree vlan 1 priority 4096',
            'interface GigabitEthernet0/1',
            ' spanning-tree guard root',
            'interface FastEthernet0/1',
            ' spanning-tree portfast',
            ' spanning-tree bpduguard enable',
          ],
        },
        decodedCli: [
          {
            command: 'spanning-tree mode rapid-pvst',
            plain: 'Turn on modern Rapid PVST+ across the switch so link failures recover in seconds instead of 30 to 50 seconds.',
          },
          {
            command: 'spanning-tree vlan 1 priority 4096',
            plain: 'Lower this switch priority for VLAN 1 to 4096, well below the 32768 default, so it wins election as Root Bridge.',
          },
          {
            command: 'interface GigabitEthernet0/1',
            plain: 'Select uplink port GigabitEthernet0/1 that connects to a downstream closet switch.',
          },
          {
            command: 'spanning-tree guard root',
            plain: 'Protect your Root Bridge role by blocking this port in root-inconsistent mode if a downstream switch sends a superior BPDU.',
          },
          {
            command: 'interface FastEthernet0/1',
            plain: 'Select host-facing desk port FastEthernet0/1 connected to a regular computer.',
          },
          {
            command: 'spanning-tree portfast',
            plain: 'Let this host port start forwarding immediately on plug-in without waiting for switch loop checks.',
          },
          {
            command: 'spanning-tree bpduguard enable',
            plain: 'Shut this desk port down into err-disabled immediately if any unauthorized switch sends a BPDU on it.',
          },
        ],
        examTrap: 'BPDU Guard puts a port into err-disabled; Root Guard uses root-inconsistent and auto-recovers once superior BPDUs stop.',
        isV11New: true,
        checkpoint: {
          question: 'Which STP enhancement protects your core switch from losing Root Bridge status if an unauthorized switch with priority 0 connects downstream?',
          options: ['PortFast', 'Root Guard', 'Loop Guard', 'EtherChannel LACP'],
          correctIndex: 1,
          explanation: 'Root Guard monitors downstream ports and transitions them to root-inconsistent if any superior BPDU arrives.',
        },
        ptLabId: 'pt-lab-stp-guards',
        ptLabAction: 'Elect Core-SW1 Root & configure v1.1 Root/BPDU Guard in Packet Tracer',
      },
    ],
    concepts: [
      {
        id: 'c-acc-1',
        title: 'STP Guard Matrix (v1.1)',
        highlight: 'BPDU Guard / Root Guard / Loop Guard',
        summary: 'BPDU Guard secures access ports; Root Guard protects root hierarchy; Loop Guard stops unidirectional loops.',
        formula: 'Host Port -> PortFast + BPDU Guard | Downstream Switch -> Root Guard',
        examTip: 'Never enable PortFast on inter-switch trunks.',
        isV11New: true,
      },
    ],
    flashcards: [
      { id: 'fc-acc-1', domainId: 'access', tag: 'STP v1.1', front: 'What state does Root Guard place a port into when a superior BPDU arrives?', back: 'root-inconsistent (blocks traffic, auto-recovers once superior BPDUs cease).' },
      { id: 'fc-acc-2', domainId: 'access', tag: 'Wireless', front: 'Which UDP ports does CAPWAP use between Lightweight APs and a WLC?', back: 'UDP 5246 (Control) and UDP 5247 (Data).' },
    ],
  },
  {
    id: 'connectivity',
    code: '3.0',
    title: 'IP Connectivity: Routing & Single-Area OSPFv2',
    shortTitle: 'Routing & OSPF',
    examWeight: 25,
    summary: 'Longest Prefix Match, Administrative Distance, static & floating static routes, Serial WAN links, OSPFv2 Area 0, and HSRP.',
    v11Highlights: ['Highest-weighted CCNA domain (25%)', 'Serial DCE/DTE + OSPF Area 0 Lab'],
    lessons: [
      {
        id: 'unit7-routing',
        heading: 'Longest Prefix Match, Static Routes & Single-Area OSPFv2',
        eli5: 'A router always picks the most specific street address in its directory first, called Longest Prefix Match. With OSPF turned on, neighboring routers trade live maps of every connected road so each router automatically finds the quickest route.',
        summary:
          'IP Connectivity carries the largest weight on the CCNA exam at 25 percent. Routers choose forwarding paths by checking Longest Prefix Match first, using Administrative Distance only to break ties between identical prefixes from different routing sources. Single-Area OSPFv2 builds a shared link-state map inside Area 0 so routers route dynamically across LAN and Serial WAN links.',
        keyPoints: [
          'Longest Prefix Match always wins first. A /26 route learned from OSPF with Administrative Distance 110 beats a /24 static route with Administrative Distance 1 whenever both match the destination IP.',
          'When two different sources advertise the exact same prefix and mask, lower Administrative Distance wins: Connected is 0, Static is 1, external BGP is 20, EIGRP is 90, and OSPF is 110.',
          'To become OSPF neighbors, two routers must match on Area ID, subnet mask, Hello and Dead timers of 10 and 40 seconds, and authentication. Local Process IDs do not need to match.',
          'OSPF selects a Router ID in strict order: manually configured router-id first, highest active Loopback IP second, and highest active physical interface IP third.',
        ],
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Why an exact house rule beats a whole-city rule',
            body: 'Suppose a courier sees two signs on the wall. Sign A says "Send all Maple Street mail to Depot 1." Sign B says "Send 100 to 160 Maple Street straight to Van 4." When a package for 124 Maple Street arrives, the courier follows Sign B without hesitation because the narrower instruction is far more specific.',
            analogy: 'Longest Prefix Match is that courier rule: the most specific address range always wins over a broader range.',
            takeaway: 'Specificity beats source preference every single time a router looks up a packet.',
          },
          {
            tag: 'Meet the networking term',
            title: 'Longest Prefix Match, Administrative Distance, and OSPFv2',
            body: 'A router checks its routing table using Longest Prefix Match first, favoring a /26 over a /24. Only when two protocols advertise the exact same prefix length does it compare Administrative Distance, trusting Static at 1 over OSPF at 110. Open Shortest Path First, or OSPF, lets routers inside Area 0 exchange link maps automatically instead of typing static routes by hand.',
            takeaway: 'Remember the exact tie-breaking order: Longest Prefix Match first, Administrative Distance second, lowest Metric third.',
          },
          {
            tag: 'How it actually works',
            title: 'Bringing up a Serial WAN link and forming an OSPF neighbor',
            body: 'Router ports ship administratively shut down by default, so you assign a /30 point-to-point IP and type no shutdown to light the link up. Next, you start router ospf 1, set a clean manual router-id like 1.1.1.1, and match the interface with a network command and wildcard mask in area 0. Both routers exchange Hello packets every 10 seconds, sync their maps, and install the lowest-cost paths.',
            takeaway: 'A /30 subnet mask of 255.255.255.252 uses wildcard mask 0.0.0.3 in OSPF network statements.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'Process ID myth and forgotten no shutdown',
            body: 'Two classic exam traps show up constantly. First, OSPF Process IDs like router ospf 1 and router ospf 10 are purely local labels and never stop neighbors from forming, whereas mismatched Area IDs or timers do. Second, forgetting no shutdown leaves router interfaces down with red link lights even when every IP address is right.',
            takeaway: 'Check Area ID, timers, subnet mask, and no shutdown first when OSPF neighbors will not form.',
          },
        ],
        cliSnippet: {
          title: 'Serial WAN & Single-Area OSPFv2',
          lines: [
            'interface Serial0/0/0',
            ' ip address 10.0.12.1 255.255.255.252',
            ' no shutdown',
            'exit',
            'router ospf 1',
            ' router-id 1.1.1.1',
            ' network 10.0.12.0 0.0.0.3 area 0',
          ],
        },
        decodedCli: [
          {
            command: 'interface Serial0/0/0',
            plain: 'Enter configuration mode for Serial WAN interface 0/0/0 connecting to the remote branch router.',
          },
          {
            command: 'ip address 10.0.12.1 255.255.255.252',
            plain: 'Assign IP address 10.0.12.1 with a /30 point-to-point subnet mask leaving room for exactly two routers.',
          },
          {
            command: 'no shutdown',
            plain: 'Administratively turn the router interface on, since Cisco router ports start shut down by default.',
          },
          {
            command: 'exit',
            plain: 'Leave interface mode and step back out to Global Configuration mode.',
          },
          {
            command: 'router ospf 1',
            plain: 'Start the OSPFv2 routing process on this router using local Process ID 1.',
          },
          {
            command: 'router-id 1.1.1.1',
            plain: 'Assign a permanent, clean OSPF Router ID of 1.1.1.1 so this router identity stays stable across reboots.',
          },
          {
            command: 'network 10.0.12.0 0.0.0.3 area 0',
            plain: 'Enable OSPF in backbone Area 0 on any interface whose IP matches the 10.0.12.0/30 subnet.',
          },
        ],
        examTrap: 'Forgetting "no shutdown" leaves every router interface administratively down (red link dots in Packet Tracer).',
        checkpoint: {
          question: 'Two routers fail to form an OSPF adjacency over Serial0/0/0. Which mismatch is NOT the cause?',
          options: ['Different OSPF Area IDs', 'Different OSPF Process IDs (1 vs 10)', 'Different subnet masks', 'Mismatched Hello/Dead timers'],
          correctIndex: 1,
          explanation: 'OSPF Process IDs are locally significant only and do not have to match between neighboring routers.',
        },
        ptLabId: 'pt-lab-ospf-wan',
        ptLabAction: 'Configure Serial WAN & OSPFv2 Area 0 between HQ-R1 & Branch-R2 in Packet Tracer',
      },
    ],
    concepts: [
      {
        id: 'c-con-1',
        title: 'Routing Precedence',
        highlight: 'LPM → AD → Metric',
        summary: 'Longest Prefix Match chooses the forwarding entry; AD resolves identical prefixes from different protocols.',
        formula: 'Connected (0) < Static (1) < eBGP (20) < EIGRP (90) < OSPF (110)',
        examTip: 'AD is never compared when two routes have different prefix lengths.',
      },
    ],
    flashcards: [
      { id: 'fc-con-1', domainId: 'connectivity', tag: 'Routing', front: 'Which route wins for 10.1.5.42: OSPF 10.1.5.0/26 (AD 110) or Static 10.1.5.0/24 (AD 1)?', back: 'OSPF 10.1.5.0/26 because Longest Prefix Match (/26 > /24) always overrides AD.' },
      { id: 'fc-con-2', domainId: 'connectivity', tag: 'OSPF', front: 'What is the OSPF Router ID election order?', back: '1. Manual router-id, 2. Highest active Loopback IP, 3. Highest active physical IP.' },
    ],
  },
  {
    id: 'services',
    code: '4.0',
    title: 'IP Services: DHCP, NAT/PAT, DNS & HTTP',
    shortTitle: 'DHCP, NAT & DNS',
    examWeight: 10,
    summary: 'DHCPv4 DORA & Relay, NAT/PAT Overload, DNS resolution, HTTP Server-PT services, NTP, Syslog severity 0–7, and SNMPv3.',
    v11Highlights: ['Live DHCP Server & Web Browser Lab', 'Syslog 0-7 & SNMPv3 authPriv'],
    lessons: [
      {
        id: 'unit8-services',
        heading: 'DHCP DORA, DNS Resolution, HTTP & PAT Overload',
        eli5: 'DHCP works like a hotel front desk handing each arriving guest a temporary room key through four quick steps called DORA. PAT Overload then lets every guest share one hotel phone number when calling outside by tracking each room with its own extension.',
        summary:
          'Core IP services make a network usable without manual setup on every computer. DHCP leases IPv4 settings automatically via Discover, Offer, Request, and Acknowledge, and routers forward those requests across subnets using ip helper-address. DNS turns web names into IP addresses for HTTP browsers, while PAT Overload maps private indoor addresses onto a single public internet IP.',
        keyPoints: [
          'DHCP leases follow the four-step DORA sequence: client broadcasts Discover, server replies with Offer, client broadcasts Request, and server confirms with Acknowledge.',
          'Because routers block local broadcasts by default, configure ip helper-address on the router interface facing the DHCP clients to relay requests by unicast to a remote DHCP server.',
          'Port Address Translation, or PAT Overload, translates dozens of private RFC 1918 clients onto one public WAN IP by tracking each session with a unique source port number.',
          'Syslog logs device events using severity levels 0 for Emergencies down to 7 for Debugging. Setting logging trap 4 records levels 0 through 4, while Network Time Protocol, or NTP, syncs clocks over UDP port 123.',
        ],
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Checking into a hotel and calling out through one switchboard',
            body: 'When you walk into a busy hotel, you do not pick a random room and hope nobody is sleeping there. The front desk assigns you a free room number, hands you a map to the lobby exit, and lets every guest call out through the hotel’s one main phone number while the switchboard routes return calls back to the exact room.',
            analogy: 'DHCP is the front desk handing out addresses, DNS is the local directory, and PAT is the main switchboard tracking outbound calls.',
            takeaway: 'Automated network services eliminate tedious hand-typing and conserve public IP addresses.',
          },
          {
            tag: 'Meet the networking term',
            title: 'DHCP DORA, Relay Agent, DNS, and PAT Overload',
            body: 'Dynamic Host Configuration Protocol, or DHCP, runs the four-step DORA handshake so any laptop gets an IP, subnet mask, default gateway, and DNS server automatically. When you open a website, Domain Name System, or DNS, turns the name into an IP for HTTP, and Port Address Translation, or PAT, translates your private IP into the router’s public WAN IP.',
            takeaway: 'DORA stands for Discover, Offer, Request, Acknowledge; PAT lets an entire LAN share one public IP.',
          },
          {
            tag: 'How it actually works',
            title: 'Relaying DHCP across a router and overloading NAT',
            body: 'If your DHCP server sits in a central data center on another subnet, a client’s initial broadcast Discover stops cold at its local router. Adding ip helper-address on the client-facing router interface converts that broadcast into a unicast packet aimed at the DHCP server. For internet access, marking the LAN port ip nat inside and the WAN port ip nat outside with overload lets the router rewrite addresses and track every TCP and UDP port automatically.',
            takeaway: 'Always place ip helper-address on the router interface facing the client LAN, never the interface facing the DHCP server.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'Forgetting overload, missing exclusions, and Syslog levels',
            body: 'If you forget to exclude router and server IPs from a DHCP pool, the server can accidentally lease the gateway IP to a laptop and cause IP conflicts. On NAT, omitting the overload keyword runs out of public IPs after one device. Also memorize Syslog direction: lower numbers mean more urgent problems, so level 0 is Emergencies and level 7 is Debugging.',
            takeaway: 'Exclude static IPs first, put ip helper-address on the client gateway, include overload for PAT, and remember Syslog 0 is highest severity.',
          },
        ],
        decodedCli: [
          {
            command: 'ip dhcp excluded-address 192.168.10.1 192.168.10.10',
            plain: 'Reserve addresses .1 through .10 so DHCP never accidentally hands out your router or server IPs to laptops.',
          },
          {
            command: 'ip dhcp pool LAN-POOL',
            plain: 'Create a named DHCP address pool called LAN-POOL and enter DHCP pool configuration mode.',
          },
          {
            command: 'network 192.168.10.0 255.255.255.0',
            plain: 'Define the subnet range from which this DHCP pool hands out IPv4 addresses.',
          },
          {
            command: 'default-router 192.168.10.1',
            plain: 'Tell every DHCP client to use 192.168.10.1 as its Default Gateway for traffic leaving the LAN.',
          },
          {
            command: 'dns-server 8.8.8.8',
            plain: 'Give clients the IP address of the DNS server that resolves website names into IP addresses.',
          },
          {
            command: 'interface GigabitEthernet0/0',
            plain: 'Select the internal LAN-facing router interface connected to user devices.',
          },
          {
            command: 'ip helper-address 10.0.50.10',
            plain: 'Forward local DHCP broadcast requests as unicast packets to a central DHCP server at 10.0.50.10.',
          },
          {
            command: 'ip nat inside',
            plain: 'Mark this LAN-facing interface as the private inside network for NAT address translation.',
          },
          {
            command: 'interface GigabitEthernet0/1',
            plain: 'Select the WAN-facing router interface connected to the internet provider.',
          },
          {
            command: 'ip nat outside',
            plain: 'Mark this WAN-facing interface as the public outside network for NAT translation.',
          },
          {
            command: 'ip nat inside source list 1 interface GigabitEthernet0/1 overload',
            plain: 'Translate all private hosts matched by ACL 1 onto the WAN interface public IP using PAT port overloading.',
          },
        ],
        checkpoint: {
          question: 'Where must ip helper-address <dhcp-server-ip> be configured when clients and the DHCP server sit on different subnets?',
          options: [
            'On the router interface facing the DHCP server',
            'On the router interface facing the DHCP client subnet',
            'On the client PC Command Prompt',
            'Only in global config mode',
          ],
          correctIndex: 1,
          explanation: 'The router intercepts client UDP broadcast Discover frames as they enter the client-facing gateway interface and relays them via unicast.',
        },
        ptLabId: 'pt-lab-dhcp-http',
        ptLabAction: 'Turn on DHCP/DNS/HTTP on Server-PT & lease an IP on PC0 in Packet Tracer',
      },
    ],
    concepts: [
      {
        id: 'c-srv-1',
        title: 'Syslog Severity 0–7',
        highlight: 'Lower Number = Higher Severity',
        summary: 'logging trap warnings (4) logs levels 0 through 4.',
        formula: '0:Emerg 1:Alert 2:Crit 3:Err 4:Warn 5:Notif 6:Info 7:Debug',
        examTip: 'Remember NTP uses UDP 123 and Syslog uses UDP 514.',
      },
    ],
    flashcards: [
      { id: 'fc-srv-1', domainId: 'services', tag: 'DHCP', front: 'What does DORA stand for in DHCPv4?', back: 'Discover, Offer, Request, Acknowledge.' },
      { id: 'fc-srv-2', domainId: 'services', tag: 'Syslog', front: 'What is Syslog severity level 3?', back: 'Errors.' },
    ],
  },
  {
    id: 'security',
    code: '5.0',
    title: 'Security Fundamentals & Wireless LANs',
    shortTitle: 'Security & Wi-Fi',
    examWeight: 15,
    summary: 'Standard & Extended ACLs, Port Security, DHCP Snooping, Dynamic ARP Inspection, AAA, IPsec VPNs, and WPA3/CAPWAP.',
    v11Highlights: ['Extended ACL + Port Security + Wireless Lab', 'WPA3 SAE & L2 Security Triad'],
    lessons: [
      {
        id: 'unit8-security',
        heading: 'Extended ACLs, Layer 2 Hardening & Wireless Security',
        eli5: 'An Access Control List works like a venue guest list checked strictly from top to bottom. The very first line that matches decides whether a packet enters or gets turned away, and an invisible bouncer at the bottom blocks anyone left off the list.',
        summary:
          'Securing a network means defending traffic at every layer, not just at the perimeter firewall. Routers filter packets with Standard and Extended Access Control Lists, access switches lock down desk ports using Port Security, DHCP Snooping, and Dynamic ARP Inspection, and Wi-Fi networks encrypt air traffic with WPA2 and WPA3.',
        keyPoints: [
          'Place Extended ACLs as close to the traffic source as possible so blocked packets do not waste bandwidth across the network. Place Standard ACLs close to the destination because they check only the source IP.',
          'Every Cisco ACL ends with an invisible implicit deny any rule. Always add at least one permit line or the router will drop all traffic on that interface.',
          'Port Security locks a switch access port to approved MAC addresses. Violation modes are shutdown by default to disable the port, restrict to drop frames and send a log alert, or protect to drop frames silently.',
          'WPA3-Personal upgrades older WPA2 Pre-Shared Key networks by using Simultaneous Authentication of Equals, or SAE, which stops attackers from cracking Wi-Fi passwords offline.',
        ],
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Checking badges at the front door instead of inside the vault',
            body: 'If you want to stop uninvited guests from visiting the server room, you check their badge right at the building lobby rather than letting them walk through six hallways first. At the same time, each desk cubby only lets one registered employee plug in, so a stranger cannot walk in with a rogue hub.',
            analogy: 'Extended ACLs check full passes right at the lobby door, while Port Security puts a badge lock on every desk jack.',
            takeaway: 'Good security stops unwanted traffic early and protects every wall jack inside the building.',
          },
          {
            tag: 'Meet the networking term',
            title: 'Standard vs Extended ACLs, Port Security, and WPA3',
            body: 'An Access Control List, or ACL, is an ordered list of permit and deny rules on a router interface. Standard ACLs filter only by source IP, while Extended ACLs inspect protocol, source IP, destination IP, and TCP or UDP port. On switches, Port Security limits MAC addresses per access port, and on Wi-Fi, WPA3 protects wireless logins with SAE encryption.',
            takeaway: 'Extended ACLs go near the source; Standard ACLs go near the destination.',
          },
          {
            tag: 'How it actually works',
            title: 'Top-down matching and Layer 2 switch defense',
            body: 'When a packet hits an interface with an inbound ACL, the router checks line 1, then line 2, stopping on the very first match. If nothing matches, the hidden deny ip any any drops it. Meanwhile on the access switch, DHCP Snooping builds a trusted database of which IP and MAC belong to each port, and Dynamic ARP Inspection checks every ARP packet against that table to stop spoofing attacks.',
            takeaway: 'Put your most specific ACL rules at the top and a broad permit line before the hidden bottom deny.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'The silent drop trap and Port Security violation modes',
            body: 'Adding a single deny line to an ACL without a follow-up permit ip any any blocks every single packet in that direction. On switches, Port Security refuses to run on dynamic ports unless you first set switchport mode access. Know all three violation actions: shutdown turns the port off, restrict drops and logs, and protect drops silently.',
            takeaway: 'Never deploy a deny-only ACL, and remember restrict drops plus logs without err-disabling the port.',
          },
        ],
        decodedCli: [
          {
            command: 'ip access-list extended BLOCK-WEB',
            plain: 'Create a named Extended ACL called BLOCK-WEB capable of matching source, destination, protocol, and port.',
          },
          {
            command: 'deny tcp 192.168.10.0 0.0.0.255 host 10.0.50.20 eq 80',
            plain: 'Block HTTP web traffic on TCP port 80 from the 192.168.10.0/24 subnet headed to single server 10.0.50.20.',
          },
          {
            command: 'permit ip any any',
            plain: 'Allow all other IP traffic so the invisible deny rule at the bottom does not drop valid packets.',
          },
          {
            command: 'interface GigabitEthernet0/0',
            plain: 'Select the router interface closest to the 192.168.10.0/24 source subnet.',
          },
          {
            command: 'ip access-group BLOCK-WEB in',
            plain: 'Activate the BLOCK-WEB filter on packets entering this interface from the LAN.',
          },
          {
            command: 'interface FastEthernet0/2',
            plain: 'Select a desk-facing switch port to harden with Layer 2 Port Security.',
          },
          {
            command: 'switchport mode access',
            plain: 'Lock the port into Access mode, which is mandatory before enabling Port Security.',
          },
          {
            command: 'switchport port-security',
            plain: 'Turn on Port Security so the switch monitors hardware MAC addresses plugging into this jack.',
          },
          {
            command: 'switchport port-security maximum 2',
            plain: 'Allow at most two learned MAC addresses on this port, such as one IP phone and one desktop PC.',
          },
          {
            command: 'switchport port-security violation restrict',
            plain: 'Drop unauthorized frames and send a Syslog alert while keeping the port up instead of shutting it down.',
          },
          {
            command: 'switchport port-security mac-address sticky',
            plain: 'Automatically learn the first connected MAC addresses and save them into the running configuration.',
          },
        ],
        examTrap: 'An ACL containing only deny lines drops ALL traffic through that interface direction.',
        checkpoint: {
          question: 'Which Port Security violation mode drops unauthorized frames AND logs a Syslog/SNMP alert without placing the switchport into err-disabled?',
          options: ['shutdown', 'restrict', 'protect', 'root-inconsistent'],
          correctIndex: 1,
          explanation: 'restrict drops offending frames and increments/logs violation alerts while keeping the port up; protect drops silently; shutdown disables the port.',
        },
        ptLabId: 'pt-lab-wireless-security',
        ptLabAction: 'Configure Extended ACLs, Port Security & Wireless AP in Packet Tracer',
      },
    ],
    concepts: [
      {
        id: 'c-sec-1',
        title: 'ACL Placement Rule',
        highlight: 'Extended → Source | Standard → Destination',
        summary: 'Extended ACLs drop unwanted traffic early; Standard ACLs avoid blocking valid destinations.',
        formula: 'Standard: 1–99 | Extended: 100–199 or Named',
        examTip: 'Only one ACL per interface, per protocol, per direction (in/out).',
      },
    ],
    flashcards: [
      { id: 'fc-sec-1', domainId: 'security', tag: 'ACLs', front: 'Where should an Extended ACL be placed?', back: 'As close to the source of the traffic as possible.' },
      { id: 'fc-sec-2', domainId: 'security', tag: 'L2 Security', front: 'Which table does Dynamic ARP Inspection (DAI) consult?', back: 'The DHCP Snooping binding table.' },
    ],
  },
  {
    id: 'automation',
    code: '6.0',
    title: 'Automation, Terraform & AI in NetOps (v1.1)',
    shortTitle: 'Automation (v1.1)',
    examWeight: 10,
    summary: 'REST APIs, JSON, SDN Northbound/Southbound planes, Ansible vs Terraform (v1.1), and Predictive & Generative AI in NetOps (v1.1).',
    v11Highlights: ['Terraform IaC (v1.1)', 'Predictive & Generative AI in NetOps (v1.1)'],
    lessons: [
      {
        id: 'unit9-automation',
        heading: 'REST APIs, Ansible vs Terraform & AI/ML in NetOps (v1.1)',
        eli5: 'Ansible works like a head chef following a step-by-step YAML recipe over SSH to configure devices, while Terraform works like an architect handing builders a declarative floor plan and an inventory list so entire cloud and network fabrics stay in sync.',
        summary:
          'Network automation replaces repetitive manual typing with repeatable code and machine-readable APIs. CCNA 200-301 v1.1 updated this domain by replacing older Puppet and Chef tools with Terraform alongside Ansible, and adding Predictive and Generative AI concepts for modern network operations.',
        keyPoints: [
          'Northbound REST APIs use familiar web actions like GET, POST, PUT, and DELETE with readable JSON data so apps can talk to a controller. Southbound protocols like NETCONF, RESTCONF, and OpenFlow carry instructions down to network gear.',
          'Ansible is agentless, connects over SSH or NETCONF, and uses clean YAML playbooks to push configuration updates across dozens of switches at once.',
          'Terraform, new in CCNA v1.1, is an agentless Infrastructure-as-Code tool that declares desired end states in HashiCorp Configuration Language, or HCL, and tracks live resources using a state file.',
          'Predictive AI studies network telemetry to warn teams before hardware or Wi-Fi links fail, while Generative AI helps engineers draft configuration snippets and summarize root causes that humans still verify in a lab.',
        ],
        storyCards: [
          {
            tag: 'The everyday idea',
            title: 'Using blueprints and shared recipes instead of typing by hand',
            body: 'Imagine opening fifty identical cafes. If a manager writes out every wall measurement and coffee recipe from memory at each shop, small mistakes creep into every store. Giving every crew the same printed architectural blueprint and exact recipe card makes every opening fast, accurate, and repeatable.',
            analogy: 'Terraform is the architectural blueprint for building the cafe, and Ansible is the recipe card for setting up every espresso machine inside it.',
            takeaway: 'Automation turns fragile manual typing into reliable, repeatable code.',
          },
          {
            tag: 'Meet the networking term',
            title: 'REST APIs, Ansible, Terraform, and AI in NetOps',
            body: 'A REST API lets scripts read or update a controller using standard HTTP verbs and structured JSON text. Ansible pushes day-two changes with YAML playbooks over SSH without installing agents. Terraform, newly added to CCNA v1.1 in place of Puppet and Chef, provisions infrastructure using declarative HCL files and a state file. Predictive and Generative AI then help operations teams forecast outages and speed up triage.',
            takeaway: 'Know the pair: Ansible uses YAML over SSH; Terraform uses HCL plus a state file.',
          },
          {
            tag: 'How it actually works',
            title: 'How a script talks to a router through RESTCONF and JSON',
            body: 'First, an engineer enables HTTPS along with RESTCONF or NETCONF-YANG on the Cisco IOS XE device. Next, an automation script or Ansible playbook sends an authenticated HTTPS GET request to read interface status as clean JSON key-value pairs, or sends a PUT or PATCH request to update an IP address across fifty branches in one run.',
            takeaway: 'HTTP GET reads data, POST creates new items, PUT replaces items, and DELETE removes items.',
          },
          {
            tag: 'What breaks & exam key',
            title: 'Confusing Northbound vs Southbound and trusting AI blindly',
            body: 'Exam questions frequently test direction: Northbound APIs sit above the controller facing applications and scripts, while Southbound APIs sit below the controller facing switches and routers. Also watch for v1.1 AI questions: Predictive AI forecasts faults from trends, Generative AI drafts configs or summaries, and engineers always test generated configs in a lab before production.',
            takeaway: 'Terraform replaced Puppet and Chef in CCNA v1.1; always verify AI-drafted configs before deploying.',
          },
        ],
        decodedCli: [
          {
            command: 'ip http secure-server',
            plain: 'Turn on the encrypted HTTPS web server on the Cisco device so RESTCONF API traffic stays protected.',
          },
          {
            command: 'restconf',
            plain: 'Enable the RESTCONF API daemon so automation tools can read and edit router config using HTTP and JSON.',
          },
          {
            command: 'netconf-yang',
            plain: 'Enable NETCONF with YANG data models so tools like Ansible or Terraform can push structured config over SSH.',
          },
          {
            command: 'show platform software yang-management process',
            plain: 'Verify that the RESTCONF and NETCONF management processes are up and running on the router.',
          },
          {
            command: 'curl -k -u admin:Cisco123! -H "Accept: application/yang-data+json" https://10.0.12.1/restconf/data/ietf-interfaces:interfaces',
            plain: 'Send a REST API GET request from a workstation to fetch live interface data from the router in clean JSON format.',
          },
        ],
        isV11New: true,
        checkpoint: {
          question: 'Which declarative Infrastructure-as-Code tool using HCL and a state file was added in CCNA 200-301 v1.1 (replacing Puppet and Chef)?',
          options: ['Jenkins', 'Terraform', 'Nagios', 'Wireshark'],
          correctIndex: 1,
          explanation: 'Terraform uses declarative HashiCorp Configuration Language (HCL) and tracks provisioned infrastructure via a state file.',
        },
        ptLabId: 'pt-lab-automation-v11',
        ptLabAction: 'Enable RESTCONF & NETCONF-YANG for Terraform/Ansible in Packet Tracer',
      },
    ],
    concepts: [
      {
        id: 'c-aut-1',
        title: 'Ansible vs Terraform (v1.1)',
        highlight: 'YAML Playbooks vs HCL State File',
        summary: 'Both are agentless; Ansible shines at day-2 configuration over SSH, Terraform excels at declarative lifecycle provisioning.',
        formula: 'Ansible = YAML + SSH | Terraform = HCL + State',
        examTip: 'Always validate AI-generated configs in a Packet Tracer lab before production deployment.',
        isV11New: true,
      },
    ],
    flashcards: [
      { id: 'fc-aut-1', domainId: 'automation', tag: 'v1.1 IaC', front: 'Which tool replaced Puppet and Chef in CCNA 200-301 v1.1?', back: 'Terraform (declarative HCL + state file).' },
      { id: 'fc-aut-2', domainId: 'automation', tag: 'v1.1 AI', front: 'How does Predictive AI differ from Generative AI in NetOps?', back: 'Predictive AI forecasts faults from telemetry; Generative AI generates text, configs, or triage summaries from prompts.' },
    ],
  },
];
