---
name: simulator
description: Use when a behaviour must be seen really working on an iOS simulator or an Android emulator, not only its tests passing — reading the interface, tapping, typing, capturing from the command line.
---

# Drive the device

Running the tests proves what the tests test. To know whether the app does what was asked, you
have to handle it — and you can, with nobody holding the phone.

## First: put the device IN Jarvis

One call: Jarvis's **`device`** tool. It starts the stream, opens the tab, and gives you back the
device's identifier — the one you then pass to `axe` or `adb`.

The device becomes a tab beside the ticket, at 60 frames per second, and the person can touch it
themselves.

**Do it as soon as you start a device, before anything else.** Otherwise the Simulator window opens
over their work and stays there. It's the difference between a tool that settles in and a tool
that interrupts.

`serve-sim` captures the simulator's IOSurfaces through a native module and serves the video plus
an input channel; `serve-emu` does the same by embedding scrcpy. Neither needs the Mac's window.

So the person sees everything. Tell them what you're LOOKING FOR, not what you see.

## iOS — AXe, to act

`axe` talks to the simulator directly, through `idb`'s low-level frameworks. It doesn't drive the
Mac's window: nothing opens, nothing comes to the front, and a tap can't land on the web page the
person was reading. That's why a click is NEVER made at the Mac's level.

Find the device:

```bash
xcrun simctl list devices booted      # the one running
axe list-simulators                   # all of them, with their identifier
```

The four gestures, with `--udid <identifier>` every time:

```bash
axe describe-ui --udid $U             # READ the interface, as JSON
axe tap --label "Continuer" --udid $U # tap an element BY ITS NAME
axe type 'bonjour' --udid $U          # type text
axe screenshot --output /tmp/a.png --udid $U
```

**`describe-ui` first, always.** It returns the accessibility tree: each element with its label,
its type, and its frame in device points. It's the difference between « tap Continuer » and « tap
at 200,450 and hope ». A tap by coordinates on an interface you haven't read is a guess, and it
misses as soon as the layout moves a hair.

If `describe-ui` answers that no object is returned, the device is still booting or a modal covers
everything. Really wait for it:

```bash
xcrun simctl bootstatus $U -b
```

## Android — adb

Nothing to install, `adb` is there.

```bash
adb devices
adb shell uiautomator dump /sdcard/ui.xml && adb shell cat /sdcard/ui.xml
adb shell input tap 540 1200
adb shell input text 'bonjour'
adb exec-out screencap -p > /tmp/a.png
```

Same principle: read the tree before tapping.

## The proof

A check that leaves no trace didn't happen. Keep, for each of the ticket's criteria you ran:

- what you did, gesture by gesture;
- the capture that shows the result;
- and, when something is wrong, **how to reproduce it** — a finding nobody can reproduce is an
  impression.

During a demo, report them step by step with `demo_step`. And if you couldn't check a criterion — it
needs a real device, an account, an access you don't have — **say so**. An unchecked criterion is an
unchecked criterion, not a green one.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "The tests pass, the app works" | Tests prove what they test. Run the path yourself. |
| "I'll tap at these coordinates, I saw them on the capture" | Read the tree and tap by label. A coordinate goes wrong at the first layout change. |
| "It didn't react, I'll tap the same spot again" | Read the tree again: the screen may have changed, or a dialog covers everything. |
| "I'll describe to the person what I see on screen" | They see it too, in their tab. Tell them what you're looking for. |
| "I'll start the device and show it later" | The Simulator window then opens over their work. Call `device` BEFORE. |
| "I can't test this case, I'll mark it OK" | No. Say which one you couldn't check, and why. |

---

*`serve-sim` is [EvanBacon/serve-sim](https://github.com/EvanBacon/serve-sim) and `serve-emu` is
[expo/serve-emu](https://github.com/expo/serve-emu) — they serve the device as video on a local
address, which lets us show it in a plain tab. AXe is
[cameroncooke/AXe](https://github.com/cameroncooke/AXe), MIT, built on `idb`'s frameworks (Meta);
installed as a prebuilt binary rather than through Homebrew, which asks for newer command-line tools
than the machine's.*
