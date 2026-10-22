---
name: simulator
description: Use when a behaviour must be seen really working on an iOS simulator or an Android emulator, not only its tests passing.
---

# Drive the device

Running the tests proves what the tests test. To know whether the app does what was asked, you
have to handle it — and you can, with nobody holding the phone.

## First: put the device IN Jarvis

One call: Jarvis's **`device`** tool. Jarvis starts the stream, shows it, and gives you back the
device's identifier — the one every command below names.

The device shows in Jarvis's tool area, beside your conversation in any session, at 60 frames per
second, and the person can touch it themselves.

**Do it as soon as you start a device, before anything else.** Otherwise the Simulator window opens
over their work and stays there. It's the difference between a tool that settles in and a tool
that interrupts.

So the person sees everything. Tell them what you're LOOKING FOR, not what you see.

## iOS — serve-sim, to act

The device Jarvis shows is streamed by `serve-sim`, and the same tool acts on it: through the
simulator's own input, never the Mac's window — nothing opens, nothing comes to the front, a tap
can't land on what the person was reading.

Its address, for the identifier `device` gave you (`U`): the `url` of its line in

```bash
npx serve-sim --list -q          # one JSON line per stream: device, url
```

Its own endpoints are `B="$URL/helper/$U"`. The four gestures:

```bash
curl -s "$B/ax" | jq '[.. | objects | select(.AXLabel) | {AXLabel, frame}]'   # READ the screen
tap() { npx serve-sim tap $(curl -s "$B/ax" | jq -r --arg l "$1" '.[0].frame as $s
  | [.. | objects | select(.AXLabel == $l) | .frame][0] // error("not on screen: \($l)")
  | "\((.x + .width / 2) / $s.width) \((.y + .height / 2) / $s.height)"') -d $U; }
tap 'Continuer'                                 # tap an element BY ITS LABEL
npx serve-sim type 'bonjour' -d $U              # type text (a US keyboard: check accents on screen)
xcrun simctl io $U screenshot /tmp/a.png        # what the screen shows
```

**Read the screen first, always**, and tap by label: `tap` takes the centre of the element's frame,
in 0..1 of the whole screen (the tree's first frame). It's the difference between « tap Continuer »
and « tap at 200,450 and hope ». A web page's buttons are in it too. **Not on screen**: it's still
loading or something covers it — wait, read again; still missing, say so. Never tap a point you
guessed.

Booting, the tree can be empty. Really wait for it:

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

A check that leaves no trace didn't happen: each gesture, the capture that shows the result (its path
in your answer), and how to reproduce what's wrong. During a demo, `jarvis:demo` says how each step is reported. A criterion you
couldn't check (a real device, an account, an access) is said so, never marked green.

## What you'll tell yourself

| The thought | The reality |
|---|---|
| "The tests pass, the app works" | Tests prove what they test. Run the path yourself. |
| "I'll tap at these coordinates, I saw them on the capture" | Read the screen and tap by label. A guessed point goes wrong at the first layout change. |
| "It didn't react, I'll tap the same spot again" | Read the tree again: the screen may have changed, or a dialog covers everything. |
| "I'll describe to the person what I see on screen" | They see it too, beside you. Tell them what you're looking for. |
| "I'll start the device and show it later" | The Simulator window then opens over their work. Call `device` BEFORE. |
| "I can't test this case, I'll mark it OK" | No. Say which one you couldn't check, and why. |

---

*`serve-sim` ([EvanBacon/serve-sim](https://github.com/EvanBacon/serve-sim), Apache-2.0) streams and
drives the iOS simulator, after its own skill's way (read the screen, tap by label, never a guessed
point); `serve-emu` ([expo/serve-emu](https://github.com/expo/serve-emu)) streams the Android one.*
