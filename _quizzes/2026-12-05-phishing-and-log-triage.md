---
title: Phishing and Log Triage Drill
date: 2026-12-05 18:05:00
categories:
  - SOC Operations
  - Incident Response
tags:
  - Phishing
  - Logs
  - SIEM
description: Test your ability to spot spoofed email headers, Windows event IDs, and malicious authentication activity.
time_limit: 5
pass_score: 70
questions:
  - question: Which email header indicates where replies go if it differs from the visible From address?
    options:
      - X-Originating-IP
      - Reply-To
      - Message-ID
      - Content-Transfer-Encoding
    correct_index: 2
    explanation: Attackers frequently spoof the From display header while setting Reply-To to an attacker-controlled mailbox to harvest responses.
  - question: Which Windows Security Event ID records a successful account logon (e.g., interactive or network logon)?
    options:
      - "4624"
      - "4625"
      - "4688"
      - "4720"
    correct_index: 1
    explanation: Event ID 4624 logs successful logons; 4625 logs failed logons, 4688 logs process creation, and 4720 logs user account creation.
  - question: A user clicks a link in a phishing email and Outlook spawns powershell.exe with an encoded command. What MITRE ATT&CK tactic best describes that execution?
    options:
      - Discovery
      - Exfiltration
      - Execution
      - Impact
    correct_index: 3
    explanation: Running encoded PowerShell scripts from an email client child process falls under Execution (e.g., T1059.001 PowerShell).
---
