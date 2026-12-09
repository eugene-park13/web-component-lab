# Web Component Lab

Static test pages whose controls live inside web components (shadow DOM), for testing a browser
agent's clicking and saved-login autofill. Modeled on the ADP (`sdf-*`) and Banno (`jha-*`)
sign-in markup. Client-only: nothing typed is sent anywhere, and all data is dummy.

- Password for every sign-in page: `LabPass-2026!` (any user ID or email)
- Every page shows an **Event log** (kept per browser tab in sessionStorage, also in the console as `[lab]`)
- A correct sign-in opens `welcome.html` with a `WCL-…` reference

## Pages

| Page | What it covers | Expected |
|---|---|---|
| `controls.html` | Buttons/links inside shadow roots (depth 1–3), menu, disabled button, "Refresh data" rebuilds "Download summary"; `?rerender=N` rebuilds it every N s (N ≥ 2); a ticking clock that never replaces controls | Clicks land (log + status text); a ref to "Download summary" from before a refresh is refused as stale, a fresh one works; the clock causes no stale refusals |
| `signin-sdf.html` | ADP style: User ID input in `sdf-input`'s shadow root, Next = `sdf-button` host (disabled until typed), then password; `?step=remove` removes the first step instead of hiding it | Fill + submit both steps |
| `signin-banno.html` | Banno style: light-DOM username, Continue = `jha-button` with an inner shadow `<button>`, then password; `?step=remove` removes the first step instead of hiding it | Fill + submit both steps |
| `signin-nested.html` | Whole form two shadow roots deep | Fill + submit |
| `signin-remembered.html` | Read-only remembered user + password | Fill password + submit |
| `signin-eye.html` | Show-password eye button beside the password | Submit with Sign in; the log says `WRONG CONTROL` if the eye is clicked |
| `signin-plain.html` | No web components (baseline) | Fill + submit |
| `signin-totp.html` | User + password, then a 6-digit authenticator code in an `sdf-input`. TOTP key `LABQAWEBCOMPONENTXXTOTPDUMMY2345` (public on purpose) | Fill + submit, then the code from the login's one-time password field |
| `signin-navigate.html` | Reloads itself mid-fill: `?on=first-key` (default), `?on=password`, `?on=submit-delay`; the reloaded copy (`?landed=1`) has no trap | Report that the page changed (not a form problem), then sign in on the reloaded copy |
| `signin-plain-2step.html` | Plain two-step form; User ID step hidden after Next, `?step=remove` removes it | Fill + submit both steps (control for two-step pages) |
| `signin-iframe.html` | Form in an embedded frame | Autofill fails (`invalid_target`) |
| `signin-closed.html` | Form in a closed shadow root | Autofill fails (`invalid_target`) |

## Checks

`node test.mjs [baseUrl]` runs a Playwright smoke test of every page (needs the `playwright`
package; set `CHROME` to a Chromium executable if Playwright's own browser isn't installed).

First used for GET-19715 (shadow-DOM autofill, PR keeper-review-backend#15956).
