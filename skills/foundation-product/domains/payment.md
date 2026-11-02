# Payment

Part of `foundation-product`: read when the brief reaches this domain. The product half is asked in the brief,
with no library or tool; the implementation half is read later by the stack brick.

## The product question

How does the app make money, and where is the offer shown? Then: is anything sold outside the stores (on the
web, real goods or services)?

## What to look for in the sources

- **The mockup**: a paywall screen, prices, « trial », « premium », a locked feature, a « Restore » button, a
  « My subscription » screen, a checkout.
- **The documents**: the business model, prices, a free trial, what is premium.
- Nothing shows it: the studio's recommendation is pre-selected, said as such.

## The usual forms

| Form | When it fits | What it costs |
|---|---|---|
| **Subscription with a free trial** (monthly, yearly) | Value that renews: a plan, content, a service used weekly | A paywall to design, a trial's end to explain |
| **One-time purchase** | A tool bought once, a pack unlocked | Less revenue over time |
| **Freemium** (free core, premium features) | A wide free audience converted later | Deciding what is premium is a product job |
| **Credits** | Usage that costs per action (AI, exports) | Balances to show and top up |
| **Free** | A client's app paid otherwise, a lead magnet | Nothing to build |

Where the paywall sits: at the end of the onboarding, on a premium feature, hard (no way past) or soft.

## The recommendation

What the studio's apps do most (seven of its eight mobile apps, 2026-11-02): **a subscription with a free
trial, its paywall at the end of the onboarding**, after the person has seen their plan ready.

Whatever the form, the stores require it — never optional:
- Digital content is sold through the store's in-app purchase (App Store 3.1.1; Google Play payments policy).
- The paywall shows the title, length, price, and links to the terms and the privacy policy (App Store 3.1.2).
- Purchases can be restored, and a subscription cancelled simply (App Store 3.1.1; Google Play).
- Goods or services used outside the app are paid outside in-app purchase (App Store 3.1.3(e)); a web
  subscription is cancelled online in a few clicks and carries a 14-day withdrawal right (French consumer
  code).

## The implementation

Read by the stack brick, never asked in the brief. In the app: RevenueCat for subscriptions, purchases,
restoring and the paywall. On the web or for real goods: Stripe.

## What gets written

One line in `.jarvis/product.md` under « Domains »: the model, where the paywall sits, and where it came from.
The detail in `.jarvis/product/payment.md`: the offers and their prices, the trial, what is premium, what is
sold outside the stores.
