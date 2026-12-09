# CCNA Workbench (200-301 v1.1)

Offline-first Progressive Web App for Cisco CCNA 200-301 v1.1 study, hands-on multi-device CLI practice, protocol visualization, and weighted exam simulation.

## What is inside

- **CCNA 200-301 v1.1 Curriculum**: All 6 official Cisco exam domains plus CLI Foundations, updated for v1.1 additions (Terraform IaC alongside Ansible, Predictive and Generative AI in NetOps, Cisco Catalyst Center, and STP Root Guard, Loop Guard, and BPDU Guard).
- **Multi-Device Cisco IOS CLI Labs**: 6 auto-graded labs with clickable SVG topologies, independent router/switch CLI sessions, Tab completion, command history, cross-device `ping`, and live state verification.
- **Interactive Protocol Visualizers**: OSI Stack Encapsulation Explorer, DHCP DORA 4-step simulator, Longest Prefix Match (LPM) routing evaluator, Extended ACL 101 packet tester, Rapid PVST+ Root Bridge & Guard simulator, and IPv4 CIDR Calculator + Speed Drill.
- **Timed 200-301 v1.1 Mock Exam**: 60 domain-weighted questions (20/20/25/10/15/10%), countdown timer, question flagging, Cisco 300-1000 scaled scoring (825 pass mark), and domain breakdown.
- **Offline PWA**: Static Vite + React + TypeScript + Workbox build with zero backend server required.

## Development

```bash
npm install
npm run dev
```

## Verification

In `femi_projects`, run remote CI on the `kiinnggss` GitHub Actions runner:

```bash
/home/joyboy/development/femi_projects/scripts/femi-ci.sh /home/joyboy/development/femi_projects/ccna-workbench
```
