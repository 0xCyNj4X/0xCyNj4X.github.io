---
title: SOC Tier 1 Ports and Protocols
date: 2026-12-05 18:00:00
categories:
  - SOC Operations
  - Network Security
tags:
  - Ports
  - Protocols
  - Blue Team
description: Essential network ports, encrypted vs plaintext services, and triage indicators for SOC alert analysis.
cards:
  - front: Which TCP port does SMB (Server Message Block) run over directly without NetBIOS?
    back: "TCP 445 — Frequently targeted for lateral movement (PsExec, WMIexec, SMB relay) and ransomware propagation."
    hint: Used for Windows file & printer sharing
  - front: Distinguish TCP 389 from TCP 636 in Active Directory environments.
    back: "TCP 389 is LDAP (cleartext or StartTLS); TCP 636 is LDAPS (LDAP over TLS/SSL encrypted)."
    hint: One encrypts by default, one does not
  - front: Which port and protocol are used by Kerberos authentication by default?
    back: "TCP/UDP 88 — Used for AS-REQ / TGS-REQ ticket exchanges in Windows Active Directory."
    hint: Double digit port under 100
  - front: Why is outbound traffic on TCP 4444 or TCP 1337 flagged in firewall/EDR logs?
    back: "Common default listener ports for reverse shells (Metasploit Meterpreter uses 4444; test/C2 payloads often use 1337)."
    hint: Famous pentest framework default handler
---

Quick review checklist before wrapping up a network alert:

[ ] Verify source and destination IP ownership (internal subnet vs external ASN)
[ ] Check if protocol matches expected application behavior on that port
[x] Correlate firewall allow/deny event with endpoint process telemetry
