# Deep links

Part of `foundation-product`: read when the brief reaches this domain. The product half is asked in the brief,
with no library or tool; the implementation half is read later by the stack brick.

## The product question

Which content must a link open in the app — and what happens when the app isn't installed?

## What to look for in the sources

- **The mockup**: a share button, an invite, a referral, links in e-mails or notifications.
- **The documents**: sharing, invitations, referral, magic links for signing in.

## The usual forms

| Form | When it fits |
|---|---|
| **A link to a piece of content** | Something worth sharing (a session, a product, a profile) |
| **An invitation or referral link** | Growth by the users themselves |
| **A sign-in link** | E-mail sign-in by magic link |
| **From an e-mail or a notification** | Every message that points to a screen |
| **None** | Nothing to share or open from outside |

Not installed: the link falls back to the store or to a web page.

## The recommendation

List the screens a link must open; **every notification and e-mail opens the screen it talks about**. A
shared link falls back to a web page showing the content, then the store.

## The implementation

Read by the stack brick, never asked in the brief. `app_links` in the app, with the domain verified on both
stores.

## What gets written

One line in `.jarvis/product.md` under « Domains »: the screens reachable by link, and where it came from.
