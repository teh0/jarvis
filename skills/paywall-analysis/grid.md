# The paywall grid

Every field takes one value of its list (several for a list marked *many*), or `unknown`. Built on RevenueCat's,
Adapty's and Superwall's studies and guides (2026-11-14).

| Field | Values |
|---|---|
| `placement` | `onboarding-end`, `launch`, `feature-gate`, `delayed`, `on-close` (an exit offer) |
| `hardness` | `hard`, `dismissible` |
| `close` | `visible`, `delayed` (with `delay_s`, only when timed), `discreet` |
| `format` | `full-screen`, `sheet`, `carousel`, `comparison-table`, `multi-page` |
| `plans` | each: `{ "period": week, month, quarter, year, lifetime, "price": exact with currency, "selected": true/false, "badge": most-popular, best-value, … }` |
| `trial` | `none`, or `{ "days": n, "shown_as": toggle, plan-badge, text, button, "reminder_promise": true/false, "timeline": true/false }` |
| `anchoring` | *many*: `monthly-equivalent`, `weekly-equivalent`, `percent-off`, `struck-price`, `full-yearly-price` |
| `headline` | `benefit`, `personalised`, `feature`, `question` — with its words, quoted |
| `benefits` | the number listed |
| `proof` | *many*: `rating`, `reviews`, `logos`, `none` |
| `guarantee` | *many*: `easy-cancel`, `refund`, `none` |
| `cta` | its exact words, and `continue`, `free-trial`, `subscribe`, `other` |
| `legal` | *many*: `terms`, `privacy`, `restore`; `price_near_cta`: true/false |
| `exit_offer` | `none`, `discount` (with `percent`), `longer-trial`, `other-plan` |
| `media` | *many*: `timer`, `animation`, `video`, `image`, `none` |
| `currency` | the currency and the device's country |
