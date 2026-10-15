---
name: simulator-focus
description: "Never drive the iOS simulator with osascript / System Events: keystrokes land in whatever window has focus"
metadata:
  type: project
---

Driving the simulator through `osascript` sends clicks and keys at the system level: on 2026-10-06 a
password typed for the simulator landed in another app the person was using. Use `integration_test`
or `xcrun simctl` instead.
