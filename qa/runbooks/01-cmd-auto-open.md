# Runbook 01 — Command-prompt auto-open check (LAPTOP-ONLY)

**Job:** find out why a command prompt opens by itself with SanRemes, and record
which switch is responsible.

## What is already known (diagnosed from repo code, v0.1.33)

- Closing the window with **X hides SanRemes to the tray** — it does not quit.
  Real quit is tray icon → Quit.
- **"Open at Login"** and **"Always-on home"** are both OFF by default.
- The NSIS installer does **NOT** add autostart.
- So an auto-opening command prompt is one of three switches being ON in his
  install — which one is **UNVERIFIED**. This runbook verifies it.

## Steps (on his Windows laptop, in SanRemes v0.1.37)

1. Open Task Manager → **Startup** tab. Look for SanRemes.
   - Record: present? Enabled or Disabled?
2. In SanRemes: Settings → check **"Open at Login"**.
   - Record: on or off?
3. In SanRemes: check **"Always-on home"**.
   - Record: on or off?
4. Close SanRemes with X. Check the system tray: is the SanRemes icon there?
   - Record: yes/no. Then right-click tray icon → Quit. Confirm the icon is gone.
5. Restart Windows. After login, note: does SanRemes open? Does a command
   prompt open? Which one opens first?
   - Record exactly what appeared, in order.

## Record the result

Write it in `qa/runs/<date>-cmd-auto-open.md`:

```markdown
- Task Manager Startup: SanRemes present? Enabled/Disabled?
- Open at Login: on/off
- Always-on home: on/off
- X closes to tray: yes/no
- After restart: what opened, in what order
- Verdict: which switch caused it / still unknown
```

## If a switch is ON

- Turn it OFF, restart, and confirm the prompt no longer opens.
- If the fix is a **code** fix (e.g. the installer sets a switch it should not,
  or a setting does not persist), open the bug loop (`qa/BUG-LOOP.md`) with the
  runbook result as the reproduction. Do not edit SanRemes code from this
  runbook alone.

## Why this cannot run on the VM

The VM is Linux. Windows startup behaviour, the tray, and the NSIS installer
do not exist here. This check is meaningless anywhere except his laptop.
