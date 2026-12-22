export interface GlossaryEntry {
  term: string;
  aliases?: string[];
  standsFor?: string;
  plainEnglish: string;
  analogy: string;
}

export const CCNA_GLOSSARY: GlossaryEntry[] = [
  {
    term: 'LAN',
    aliases: ['LANs', 'Local Network'],
    standsFor: 'Local Area Network',
    plainEnglish:
      'A private network that connects devices inside one building, home, or office floor. Computers, printers, and Wi-Fi access points in a LAN usually plug into local switches over short copper or fiber cables.',
    analogy:
      'Think of the hallways inside a single office building where coworkers walk directly to shared printers and meeting rooms.',
  },
  {
    term: 'WAN',
    aliases: ['WANs', 'Wide Area Network'],
    standsFor: 'Wide Area Network',
    plainEnglish:
      'A network that links separate buildings, branch offices, or cities across long distances. Because most companies do not own cables buried across cities, a WAN usually relies on telecom providers, leased fiber lines, or encrypted internet tunnels.',
    analogy:
      'Think of the national highway system linking separate towns so delivery trucks can carry goods from one city to another.',
  },
  {
    term: 'IP Address',
    aliases: ['IP', 'IPv4', 'IPv4 Address', 'IPv6', 'IPv6 Address'],
    standsFor: 'Internet Protocol Address',
    plainEnglish:
      'A numeric label assigned to a device on a network so traffic knows who sent it and where it needs to go. Unlike a permanent hardware ID, your IP address changes whenever you move your laptop to a different network.',
    analogy:
      'Think of a mailing address on an envelope that names your city, street, and house number.',
  },
  {
    term: 'Subnet',
    aliases: ['Subnets', 'Subnetwork', 'Subnetting'],
    standsFor: 'Subnetwork',
    plainEnglish:
      'A smaller section carved out of a larger IP network so devices can be grouped cleanly by floor, team, or role. Dividing one huge network into subnets keeps local chatter contained and makes traffic easier to secure.',
    analogy:
      'Think of dividing a large apartment complex into separate wings so mail carriers only walk the wing that matches the apartment number.',
  },
  {
    term: 'Subnet Mask',
    aliases: ['Netmask', 'Mask'],
    plainEnglish:
      'A 32-bit pattern paired with an IPv4 address that marks which part names the network and which part names the individual device. Wherever the mask holds binary ones, those bits belong to the network portion, while zeros mark the host portion.',
    analogy:
      'Think of a paper stencil laid over a street address that highlights the street name and leaves the house number uncovered.',
  },
  {
    term: 'CIDR',
    aliases: ['CIDR Prefix', 'Prefix Length', 'Slash Notation'],
    standsFor: 'Classless Inter-Domain Routing',
    plainEnglish:
      'A compact way to write a subnet mask by placing a slash and a number after an IP address, such as /24 or /26. That number simply counts how many leading bits belong to the network portion so engineers can size subnets without wasting addresses.',
    analogy:
      'Think of stating how many digits at the front of a phone number make up the area code instead of writing out the whole format rule.',
  },
  {
    term: 'Default Gateway',
    aliases: ['Gateway', 'Default Router'],
    plainEnglish:
      'The IP address of the local router where a device sends any packet headed outside its own subnet. Without a default gateway, a computer can talk to neighbors on its own desk switch, yet it cannot reach other floors or the internet.',
    analogy:
      'Think of the main exit gate of a gated neighborhood where every car heading to another town must drive out first.',
  },
  {
    term: 'MAC Address',
    aliases: ['MAC', 'Physical Address', 'Burned-In Address', 'BIA'],
    standsFor: 'Media Access Control Address',
    plainEnglish:
      'A 48-bit hardware address burned into a network card at the factory, written as six pairs of digits and letters such as AA:BB:CC:11:22:33. Switches read MAC addresses to forward frames directly to the exact cable port on a local network.',
    analogy:
      'Think of a vehicle identification number stamped onto a car frame at the factory that stays with the car wherever it travels.',
  },
  {
    term: 'Switch',
    aliases: ['Layer 2 Switch', 'Ethernet Switch', 'Catalyst Switch'],
    plainEnglish:
      'A local network box with many ports that connects computers, printers, and access points on the same LAN. A switch learns which MAC address sits behind each cable port and sends each frame straight to its intended recipient.',
    analogy:
      'Think of a sharp office mail sorter who memorizes every desk and places each memo straight onto the right person’s table.',
  },
  {
    term: 'Router',
    aliases: ['Layer 3 Router', 'Gateway Router'],
    plainEnglish:
      'A network device that connects separate IP subnets and chooses the best path to forward packets between them. Each time a packet arrives, the router checks its routing table and sends the packet one hop closer to its destination network.',
    analogy:
      'Think of a regional postal hub that reads the destination city on an envelope and loads it onto the right truck bound for that city.',
  },
  {
    term: 'Hub',
    aliases: ['Ethernet Hub', 'Repeater Hub'],
    plainEnglish:
      'An older, simple wiring box that repeats every incoming electrical signal out of all other ports at once. Because a hub cannot read addresses and forces devices to take turns talking, modern offices replaced hubs with switches.',
    analogy:
      'Think of a megaphone in a shared room where every whispered remark gets shouted aloud to everyone at the same time.',
  },
  {
    term: 'VLAN',
    aliases: ['VLANs', 'Virtual LAN'],
    standsFor: 'Virtual Local Area Network',
    plainEnglish:
      'A switch setting that divides one physical switch into multiple separate logical networks. Even when a Sales laptop and an Engineering laptop plug in side by side, putting them in different VLANs keeps their local traffic isolated until a router permits communication.',
    analogy:
      'Think of installing soundproof glass walls inside one open floor so two teams share one building without hearing each other’s conversations.',
  },
  {
    term: 'Trunk',
    aliases: ['Trunk Port', 'Trunk Link', 'Trunking'],
    plainEnglish:
      'A single switch port configured to carry traffic for many VLANs at once between two switches or between a switch and a router. Instead of running one separate cable per department, a trunk shares one wire by tagging each frame with its VLAN number.',
    analogy:
      'Think of a multi-lane expressway linking two office buildings where drivers from every department share one bridge by staying in labeled lanes.',
  },
  {
    term: '802.1Q',
    aliases: ['IEEE 802.1Q', 'Dot1Q', 'dot1q'],
    standsFor: 'IEEE 802.1Q VLAN Tagging Standard',
    plainEnglish:
      'The standard method switches and routers use to label frames traveling over a trunk link. It inserts a tiny 4-byte tag holding the VLAN number as a frame enters the trunk, then strips that tag off before delivering the frame to an end computer.',
    analogy:
      'Think of clipping a color-coded flight tag onto a suitcase at check-in so baggage handlers sort it accurately, then tearing the tag off at pickup.',
  },
  {
    term: 'Native VLAN',
    aliases: ['Untagged VLAN'],
    plainEnglish:
      'The one VLAN on an 802.1Q trunk whose frames cross the wire without a VLAN tag attached. Both ends of a trunk must agree on the same Native VLAN number, and security best practice moves it off the factory default VLAN 1.',
    analogy:
      'Think of an agreement between two shipping docks that any unlabeled box belongs to the holding bay, which only works if both docks follow the exact same rule.',
  },
  {
    term: 'Access Port',
    aliases: ['Access Mode', 'Switchport Access'],
    plainEnglish:
      'A switch port configured for one end device such as a desktop computer, printer, or security camera. An access port belongs to a single data VLAN and sends normal untagged Ethernet frames because end computers do not read trunk tags.',
    analogy:
      'Think of a single office doorway marked Finance where anyone who walks through automatically enters only the Finance room.',
  },
  {
    term: 'OSI Model',
    aliases: ['OSI', '7-Layer Model', 'OSI 7 Layers'],
    standsFor: 'Open Systems Interconnection Model',
    plainEnglish:
      'A seven-layer reference chart that splits network communication into clear stages from physical cables at Layer 1 up to user apps at Layer 7. Engineers refer to these layer numbers to trace packets and pinpoint exactly where a network problem lives.',
    analogy:
      'Think of a seven-station shipping line where each worker performs one focused step, from writing the note to sealing the crate and loading the truck.',
  },
  {
    term: 'PDU',
    aliases: ['PDUs'],
    standsFor: 'Protocol Data Unit',
    plainEnglish:
      'The general label for a packaged chunk of network data at any layer of the OSI model. Each lower layer gives its PDU a specific name: Segment at Layer 4, Packet at Layer 3, Frame at Layer 2, and raw Bits at Layer 1.',
    analogy:
      'Think of calling the same item a letter in an envelope, a parcel in a box, or freight on a pallet depending on which shipping stage you inspect.',
  },
  {
    term: 'Encapsulation',
    aliases: ['Encapsulate'],
    plainEnglish:
      'The step-by-step process of wrapping user data in new delivery headers as it travels down the OSI layers before leaving a device. Each layer stamps on the addresses or rules its matching layer on the receiving end needs.',
    analogy:
      'Think of folding a letter into an addressed envelope, slipping that inside a padded mailer, and pasting a shipping label on the outside.',
  },
  {
    term: 'Decapsulation',
    aliases: ['Decapsulate'],
    plainEnglish:
      'The reverse unpacking process at the receiving device as data climbs from Layer 1 back up to Layer 7. Each layer reads and strips away its own header until only the clean original message reaches your browser or app.',
    analogy:
      'Think of receiving a delivery, tearing off the shipping box, opening the inner envelope, and unfolding the letter inside to read it.',
  },
  {
    term: 'ARP',
    aliases: ['ARP Request', 'ARP Reply', 'ARP Table', 'ARP Cache'],
    standsFor: 'Address Resolution Protocol',
    plainEnglish:
      'A helper protocol a device uses when it knows a local neighbor’s IPv4 address and needs that neighbor’s hardware MAC address. The sender broadcasts a quick question across the local LAN, and the matching device answers directly with its MAC address.',
    analogy:
      'Think of stepping into a conference room and asking aloud, "Who is Sam?" so Sam waves a hand and you walk straight to the right chair.',
  },
  {
    term: 'ICMP',
    aliases: ['ICMP Echo', 'ICMPv4', 'ICMPv6'],
    standsFor: 'Internet Control Message Protocol',
    plainEnglish:
      'A built-in diagnostic messaging protocol that lets routers and computers test reachability and report delivery errors. Common troubleshooting commands like ping and traceroute rely on ICMP messages to reveal whether a destination answered or dropped out.',
    analogy:
      'Think of postal status slips that come back stamped "delivered" or "address unreachable" so you immediately learn what happened to your letter.',
  },
  {
    term: 'Ping',
    aliases: ['Echo Request', 'Echo Reply'],
    plainEnglish:
      'A quick diagnostic command that sends ICMP Echo Request messages to a target IP address and listens for Echo Replies. A successful ping proves two-way network reachability and shows how many milliseconds the round trip took.',
    analogy:
      'Think of calling "Marco!" across a swimming pool and listening for "Polo!" to verify your friend hears you and measure how fast they answer.',
  },
  {
    term: 'TCP',
    aliases: ['TCP Handshake', 'Three-Way Handshake'],
    standsFor: 'Transmission Control Protocol',
    plainEnglish:
      'A reliable Layer 4 transport protocol that opens a connection with a three-way handshake, numbers every piece of data, and resends anything lost along the way. Web pages, downloads, and SSH logins rely on TCP so nothing arrives scrambled or missing.',
    analogy:
      'Think of sending certified mail with a signed receipt where any page lost in transit gets resent until the whole file is complete.',
  },
  {
    term: 'UDP',
    aliases: ['User Datagram'],
    standsFor: 'User Datagram Protocol',
    plainEnglish:
      'A fast, lightweight Layer 4 transport protocol that sends small messages right away without a setup handshake or delivery retries. Live voice calls, video streams, and quick DNS lookups prefer UDP because waiting for late retries slows them down.',
    analogy:
      'Think of dropping a quick postcard into a mailbox with no signature required so it travels fast with minimal paperwork.',
  },
  {
    term: 'Port',
    aliases: ['TCP Port', 'UDP Port', 'Port Number', 'Ports'],
    plainEnglish:
      'A number from 0 to 65535 that TCP and UDP place in a header to hand incoming traffic to the exact program running on a device. Well-known services listen on standard numbers such as port 80 for HTTP, port 443 for HTTPS, and port 22 for SSH.',
    analogy:
      'Think of a suite number inside a tall office tower: the IP address brings the courier to the building, and the port number points to the exact office door.',
  },
  {
    term: 'DHCP',
    aliases: ['DHCPv4', 'DHCP Server', 'DHCP Relay'],
    standsFor: 'Dynamic Host Configuration Protocol',
    plainEnglish:
      'A network service that automatically leases an IP address, subnet mask, default gateway, and DNS server address to each device when it joins the network. Without DHCP, you would have to type network settings by hand on every phone and computer.',
    analogy:
      'Think of a hotel front desk that automatically hands each arriving guest a temporary room key along with directions to the main exit.',
  },
  {
    term: 'DORA',
    aliases: ['DHCP DORA', 'Discover Offer Request Acknowledge'],
    standsFor: 'Discover, Offer, Request, Acknowledge',
    plainEnglish:
      'The four-step exchange a device runs to borrow an IPv4 address from a DHCP server. First the client broadcasts Discover, the server replies with an Offer, the client broadcasts Request to accept it, and the server seals the lease with Acknowledge.',
    analogy:
      'Think of asking a bakery counter who can help, hearing an offer for a fresh loaf, saying you will take that loaf, and receiving the final receipt.',
  },
  {
    term: 'DNS',
    aliases: ['DNS Server', 'DNS Resolution'],
    standsFor: 'Domain Name System',
    plainEnglish:
      'The directory service that translates human-friendly website names like cisco.com into the numeric IP addresses routers need to deliver packets. Every time you open a link, your computer quietly checks a DNS server first.',
    analogy:
      'Think of the contacts list in your phone that lets you tap a friend’s name instead of memorizing their ten-digit number.',
  },
  {
    term: 'HTTP',
    aliases: ['HTTPS', 'HTTP/HTTPS', 'Web Server'],
    standsFor: 'Hypertext Transfer Protocol',
    plainEnglish:
      'The application protocol web browsers and web servers use to ask for and send web pages, images, and web data over TCP port 80. Its secure twin, HTTPS on TCP port 443, encrypts that traffic so nobody listening on the wire can read it.',
    analogy:
      'Think of a diner order script where you ask the counter for a specific menu item and the kitchen passes back that exact dish.',
  },
  {
    term: 'NAT',
    aliases: ['Static NAT', 'Dynamic NAT'],
    standsFor: 'Network Address Translation',
    plainEnglish:
      'A router feature that rewrites private indoor IP addresses into public routable IP addresses as traffic leaves your network for the internet. NAT lets offices use private RFC 1918 addresses like 192.168.1.0 indoors while conserving public IPv4 addresses.',
    analogy:
      'Think of a company mailroom that swaps an employee’s internal desk code for the company’s official street address before mailing a package outside.',
  },
  {
    term: 'PAT',
    aliases: ['PAT Overload', 'NAT Overload', 'Overload'],
    standsFor: 'Port Address Translation',
    plainEnglish:
      'The everyday form of NAT, also called NAT Overload, that lets hundreds of private devices share a single public IP address at once. The router keeps every reply straight by assigning each outgoing conversation its own unique source port number.',
    analogy:
      'Think of an entire office sharing one main telephone number while the front desk tracks every active call by a separate extension number.',
  },
  {
    term: 'OSPF',
    aliases: ['OSPFv2', 'OSPFv3', 'Single-Area OSPF'],
    standsFor: 'Open Shortest Path First',
    plainEnglish:
      'A widely used dynamic routing protocol that lets routers automatically meet their neighbors, share maps of their links, and calculate the fastest path to every subnet. If a cable breaks, OSPF routers quickly recalculate a detour without manual edits.',
    analogy:
      'Think of a fleet of delivery drivers sharing one live GPS traffic map so every driver automatically reroutes the instant a highway closes.',
  },
  {
    term: 'Area 0',
    aliases: ['Backbone Area', 'OSPF Area 0'],
    plainEnglish:
      'The central backbone region required in every OSPF network design. In single-area CCNA networks, every router interface sits in Area 0, and in larger multi-area designs every other area must connect back into Area 0.',
    analogy:
      'Think of a central town square that every neighborhood street connects into so traffic always has one shared core.',
  },
  {
    term: 'Router ID',
    aliases: ['RID', 'OSPF Router ID'],
    plainEnglish:
      'A unique 32-bit identifier written like an IPv4 address, such as 1.1.1.1, that serves as a router’s official name inside OSPF. Cisco routers pick it by checking a manual router-id command first, then the highest active Loopback IP, and finally the highest active physical IP.',
    analogy:
      'Think of a permanent employee badge number that uniquely identifies a teammate in the company roster even if they move to a new desk.',
  },
  {
    term: 'Administrative Distance',
    aliases: ['AD'],
    plainEnglish:
      'A trustworthiness score from 0 to 255 that a Cisco router compares when two different routing sources advertise the exact same prefix. Smaller numbers are trusted more, so Connected routes at 0 beat Static routes at 1, which beat OSPF routes at 110.',
    analogy:
      'Think of ranking advice by credibility when two people give directions to the exact same address, trusting the homeowner first and a paper map second.',
  },
  {
    term: 'Longest Prefix Match',
    aliases: ['LPM'],
    plainEnglish:
      'The first and strongest rule a router follows when picking a route from its routing table. Whenever multiple routes match a destination IP, the router always chooses the most specific subnet mask, such as picking a /26 entry over a /24 entry, even before checking Administrative Distance.',
    analogy:
      'Think of a mail carrier following a delivery note written for "124 Oak Street" instead of a broader rule for "all of Oak Street" because the narrower match is more exact.',
  },
  {
    term: 'STP',
    aliases: ['Spanning Tree', 'Rapid PVST+', 'RSTP', '802.1w', '802.1D'],
    standsFor: 'Spanning Tree Protocol',
    plainEnglish:
      'A safety protocol switches run to stop endless Ethernet loops when backup cables connect switches in a circle. STP picks one leader switch and places redundant links on standby, automatically waking a backup cable if the primary link fails.',
    analogy:
      'Think of setting cones across one spare bridge in a circular road loop so traffic never spins forever, then lifting those cones if the main bridge closes.',
  },
  {
    term: 'Root Bridge',
    aliases: ['STP Root', 'Root Switch'],
    plainEnglish:
      'The single boss switch elected as the center reference point of a Spanning Tree network. Every other switch measures its shortest path inward toward the Root Bridge, and the switch with the lowest Bridge ID wins the job.',
    analogy:
      'Think of naming one major train depot Grand Central so every regional rail line measures its routes and schedules inward toward that single hub.',
  },
  {
    term: 'BPDU',
    aliases: ['BPDUs'],
    standsFor: 'Bridge Protocol Data Unit',
    plainEnglish:
      'A small control message switches send every two seconds to run Spanning Tree elections and announce link changes. Each BPDU carries the sender’s Bridge ID and path cost so switches agree on the Root Bridge and which backup ports stay blocked.',
    analogy:
      'Think of short status cards that station managers trade every two seconds to confirm who leads the rail line and which tracks remain open.',
  },
  {
    term: 'PortFast',
    aliases: ['STP PortFast'],
    plainEnglish:
      'A Spanning Tree shortcut placed only on switch access ports wired to end devices like computers or phones. It lets the port begin forwarding traffic immediately at plug-in instead of waiting 30 seconds for switch-to-switch loop checks.',
    analogy:
      'Think of an express lane reserved strictly for single shoppers so they skip the inspection line meant for large cargo trucks.',
  },
  {
    term: 'BPDU Guard',
    aliases: ['STP BPDU Guard'],
    standsFor: 'Bridge Protocol Data Unit Guard',
    plainEnglish:
      'A switch protection paired with PortFast on desk-facing access ports to block unauthorized switches. If someone plugs a rogue switch into a protected wall jack and it sends a BPDU, BPDU Guard instantly shuts that port down into an err-disabled state.',
    analogy:
      'Think of a safety breaker on a desk outlet that immediately cuts power the instant someone plugs in unauthorized industrial equipment.',
  },
  {
    term: 'Root Guard',
    aliases: ['STP Root Guard'],
    plainEnglish:
      'A Spanning Tree safeguard applied to ports facing downstream switches so no outside switch can steal the Root Bridge election. If a downstream switch advertises a better Bridge ID, Root Guard blocks that port in a root-inconsistent state until the bad announcements stop.',
    analogy:
      'Think of a branch reception rule that refuses to let an outside visitor walk in and overwrite orders coming from company headquarters.',
  },
  {
    term: 'Loop Guard',
    aliases: ['STP Loop Guard'],
    plainEnglish:
      'A Spanning Tree safeguard that watches blocked backup links for silent one-way link failures. If a standby port stops receiving BPDUs because a fiber strand broke in one direction, Loop Guard keeps the port blocked instead of letting it turn into a forwarding loop.',
    analogy:
      'Think of a railroad crossing gate that stays safely down if its sensor wire goes silent instead of opening blindly into oncoming trains.',
  },
  {
    term: 'ACL',
    aliases: ['ACLs', 'Standard ACL', 'Extended ACL'],
    standsFor: 'Access Control List',
    plainEnglish:
      'An ordered list of permit and deny rules placed on a router interface to filter packets or select traffic for features like NAT. The router checks rules from top to bottom, acts on the very first match, and drops anything left unmatched at the hidden deny rule at the end.',
    analogy:
      'Think of a nightclub bouncer reading a guest list from top to bottom, stopping at the first line that matches your name and turning away anyone not listed.',
  },
  {
    term: 'Wildcard Mask',
    aliases: ['Wildcard', 'Inverse Mask'],
    plainEnglish:
      'A 32-bit matching pattern used in Cisco ACLs and OSPF network statements where a 0 bit means "must match exactly" and a 1 bit means "any value is fine." You find it by subtracting a normal subnet mask from 255.255.255.255.',
    analogy:
      'Think of a word puzzle clue where underlined letters must match exactly while blank spaces can hold any letter you like.',
  },
  {
    term: 'Console',
    aliases: ['Console Port', 'Console Cable', 'Rollover Cable'],
    plainEnglish:
      'A dedicated physical management port on a Cisco router or switch used for direct terminal access from a laptop. Because console access works out of band without IP addresses or active network links, engineers use it for first-time setup and password recovery.',
    analogy:
      'Think of plugging a mechanic’s scan tool straight under a car dashboard even when the car’s radio and navigation screen are completely offline.',
  },
  {
    term: 'RS-232',
    aliases: ['Serial Port', 'DB-9'],
    standsFor: 'Recommended Standard 232',
    plainEnglish:
      'A classic serial communication standard used to connect a computer’s serial port or USB-to-serial adapter to a Cisco rollover console cable. Terminal apps usually connect at 9600 bits per second, 8 data bits, no parity, and 1 stop bit.',
    analogy:
      'Think of a direct two-way telegraph line tuned to one agreed speed so your laptop and router can trade typed commands character by character.',
  },
  {
    term: 'SSH',
    aliases: ['SSHv2', 'Secure Shell v2'],
    standsFor: 'Secure Shell',
    plainEnglish:
      'An encrypted remote login protocol that runs over TCP port 22 so administrators can safely configure routers and switches across the network. SSH replaces old unencrypted Telnet, hiding passwords and commands from anyone watching network traffic.',
    analogy:
      'Think of calling the control room over a scrambled private line instead of shouting door codes across a crowded hallway.',
  },
  {
    term: 'Auto-MDIX',
    aliases: ['MDIX', 'Auto MDIX'],
    standsFor: 'Automatic Medium-Dependent Interface Crossover',
    plainEnglish:
      'A modern switch and network-card feature that senses which copper wire pairs transmit and receive, flipping them electronically so either a straight-through or crossover cable works. Legacy gear such as Catalyst 2950 switches lack Auto-MDIX and still require the exact cable pinout.',
    analogy:
      'Think of a reversible USB-C cable that connects cleanly whichever side faces up so you never have to flip the plug.',
  },
  {
    term: 'Fiber',
    aliases: ['Fiber Optic', 'SMF', 'MMF', 'Single-Mode Fiber', 'Multi-Mode Fiber'],
    plainEnglish:
      'Thin glass or plastic strands that carry network bits as rapid pulses of light instead of electricity over copper wire. Single-mode fiber uses a focused laser to reach tens of kilometers between sites, while multi-mode fiber uses light-emitting sources for shorter building and campus links.',
    analogy:
      'Think of blinking Morse code down a polished glass tunnel where light travels miles without picking up electrical interference.',
  },
  {
    term: 'Catalyst Center',
    aliases: ['Cisco Catalyst Center', 'DNA Center', 'Cisco DNA Center'],
    plainEnglish:
      'Cisco’s centralized network controller platform for enterprise campuses, formerly known as Cisco DNA Center. It lets teams define policies in one place, push consistent settings to hundreds of switches and access points, and track network health from one dashboard.',
    analogy:
      'Think of an airport control tower coordinating every plane from one central desk instead of sending messengers to knock on each cockpit window.',
  },
  {
    term: 'WLC',
    aliases: ['Wireless Controller'],
    standsFor: 'Wireless LAN Controller',
    plainEnglish:
      'A central hardware appliance or virtual server that configures, monitors, and coordinates dozens or hundreds of lightweight Wi-Fi access points across a campus. Access points tunnel management and client data back to the WLC using CAPWAP over UDP ports 5246 and 5247.',
    analogy:
      'Think of an orchestra conductor keeping every musician on the same beat so listeners hear steady music as they walk around the hall.',
  },
  {
    term: 'SSID',
    aliases: ['Wi-Fi Name', 'Wireless Name'],
    standsFor: 'Service Set Identifier',
    plainEnglish:
      'The readable name of a Wi-Fi network that appears when you scan for wireless connections on a laptop or phone, such as Corp-WiFi or Guest-WiFi. One enterprise access point can broadcast multiple SSIDs at once, tying each name to a separate VLAN.',
    analogy:
      'Think of the storefront sign hanging above each shop door so visitors know which room they are stepping into.',
  },
  {
    term: 'WPA2',
    aliases: ['WPA2-Personal', 'WPA2-PSK', 'WPA2-Enterprise'],
    standsFor: 'Wi-Fi Protected Access 2',
    plainEnglish:
      'A widely used Wi-Fi security standard that scrambles wireless frames with strong AES encryption so nearby listeners cannot read your traffic. Home networks use a shared passphrase while offices pair WPA2 with individual user logins, and newer WPA3 adds stronger handshake protection.',
    analogy:
      'Think of locking every wireless postcard inside a sturdy steel case that only devices holding the matching key can open.',
  },
  {
    term: 'REST API',
    aliases: ['REST', 'API', 'RESTful API', 'RESTCONF'],
    standsFor: 'Representational State Transfer Application Programming Interface',
    plainEnglish:
      'A web-style interface that lets software scripts read and update network controllers or routers using standard HTTP actions such as GET, POST, PUT, and DELETE. Settings usually travel as clean, structured JSON text over encrypted HTTPS connections.',
    analogy:
      'Think of ordering from a drive-through window using short standard requests where the kitchen hands back neatly labeled boxes every time.',
  },
  {
    term: 'Terraform',
    aliases: ['Terraform IaC', 'HCL'],
    plainEnglish:
      'An open-source Infrastructure-as-Code tool added to CCNA 200-301 v1.1 that builds and tracks cloud and network resources from declarative files written in HashiCorp Configuration Language, or HCL. Terraform maintains a state file of what already exists so it applies only the exact changes needed.',
    analogy:
      'Think of an architect handing a builder a finished floor plan plus a current checklist of built rooms so the crew constructs only what is missing.',
  },
  {
    term: 'Ansible',
    aliases: ['Ansible Playbook', 'Ansible Playbooks'],
    plainEnglish:
      'An open-source automation tool that configures routers, switches, and servers using readable YAML playbooks without installing special agent software on target devices. One control machine connects over SSH or NETCONF to apply identical updates across dozens of devices in seconds.',
    analogy:
      'Think of a head chef sending one clear printed recipe to ten kitchens at once so every stove prepares the exact same meal the exact same way.',
  },
];

function normalizeGlossaryKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9+]+$/g, '')
    .replace(/[\s_]+/g, ' ');
}

const GLOSSARY_INDEX: Map<string, GlossaryEntry> = (() => {
  const index = new Map<string, GlossaryEntry>();

  const registerKey = (rawKey: string, entry: GlossaryEntry) => {
    const normalized = normalizeGlossaryKey(rawKey);
    if (!normalized) return;
    if (!index.has(normalized)) {
      index.set(normalized, entry);
    }
    const spaceVariant = normalized.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
    if (spaceVariant && !index.has(spaceVariant)) {
      index.set(spaceVariant, entry);
    }
  };

  for (const entry of CCNA_GLOSSARY) {
    registerKey(entry.term, entry);
    if (entry.standsFor) {
      registerKey(entry.standsFor, entry);
    }
    if (entry.aliases) {
      for (const alias of entry.aliases) {
        registerKey(alias, entry);
      }
    }
  }

  return index;
})();

export function lookupGlossaryTerm(query: string): GlossaryEntry | undefined {
  if (!query || !query.trim()) {
    return undefined;
  }

  const normalized = normalizeGlossaryKey(query);
  if (!normalized) {
    return undefined;
  }

  const direct = GLOSSARY_INDEX.get(normalized);
  if (direct) {
    return direct;
  }

  const spaceVariant = normalized.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const spacedHit = GLOSSARY_INDEX.get(spaceVariant);
  if (spacedHit) {
    return spacedHit;
  }

  if (spaceVariant.endsWith('es') && spaceVariant.length > 3) {
    const withoutEs = GLOSSARY_INDEX.get(spaceVariant.slice(0, -2));
    if (withoutEs) {
      return withoutEs;
    }
  }

  if (spaceVariant.endsWith('s') && spaceVariant.length > 2) {
    const withoutS = GLOSSARY_INDEX.get(spaceVariant.slice(0, -1));
    if (withoutS) {
      return withoutS;
    }
  }

  return undefined;
}
