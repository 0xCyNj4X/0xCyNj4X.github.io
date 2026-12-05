---
title: Phishing and Log Triage Drill
date: 2026-12-05 18:05:00
last_modified_at: 2026-12-05 18:35:00
categories:
  - Testing 10
tags:
  - Phishing
  - Logs
  - SIEM
description: Practice identifying spoofed email headers, Windows security event IDs, and malicious execution patterns.
duration: 5 min
image:
  path: /assets/img/posts/task1.jpeg
  alt: Phishing and Log Triage Practice
questions:
  - question: Which email header indicates where replies go if it differs from the visible From address?
    multiple: false
    options:
      - text: X-Originating-IP
        is_correct: false
        explanation: X-Originating-IP identifies the client IP used to submit the message, not the reply destination.
      - text: Reply-To
        is_correct: true
        explanation: Attackers spoof the From display header while setting Reply-To to an attacker-controlled mailbox.
      - text: Message-ID
        is_correct: false
        explanation: Message-ID is a unique identifier assigned by the sending mail system.
      - text: Content-Transfer-Encoding
        is_correct: false
        explanation: Content-Transfer-Encoding specifies MIME body encoding (e.g., base64 or quoted-printable).
  - question: Which of the following Windows Security Event IDs relate to logon activity or account creation? (Select all that apply)
    multiple: true
    options:
      - text: "4624 — An account was successfully logged on"
        is_correct: true
        explanation: Logged whenever a logon session is created on Windows.
      - text: "4625 — An account failed to log on"
        is_correct: true
        explanation: Useful for detecting brute-force or password spraying attempts.
      - text: "4688 — A new process has been created"
        is_correct: false
        explanation: Process creation tracking, not directly a logon or account creation event.
      - text: "4720 — A user account was created"
        is_correct: true
        explanation: Alerts analysts when persistence via new local/domain accounts occurs.
  - question: A user clicks a link in a phishing email and Outlook spawns powershell.exe with an encoded command. What MITRE ATT&CK tactic best describes that step?
    multiple: false
    options:
      - text: Discovery
        is_correct: false
      - text: Exfiltration
        is_correct: false
      - text: Execution
        is_correct: true
        explanation: Running encoded PowerShell scripts from an email client child process falls under Execution (T1059.001).
---
