# 0020: Emails through Brevo with a daily limit

- **Status:** open (agreed when the owner merges the `req:` PR)
- **Started by / date:** owner, 2026-12-30
- **Apps affected:** api / admin
- **Resulting REQ IDs:** REQ-API-100 to 103, REQ-ADM-100

## Problem

Owner: "daily jodi 300 limit sesh hoye jay tahole tumi porer din schedule korba, porer din jabe ebabe system kore brevo use koro, kintu be carefull jate kono mail pathano miss na hoy".

Brevo's free plan sends 300 emails a day. Today the API sends each email once, during the request. If that fails, the email is gone and only a log line remains.

## What Brevo does at the limit

From [Brevo's help page](https://help.brevo.com/hc/en-us/articles/208580669), read on 2026-12-30: the limit "resets every day" (no hour is given), up to 1,000 more transactional emails wait in Brevo's own retry queue, and emails beyond that are not delivered. So we cannot rely on Brevo to keep every email.

## Options

1. **Our own queue in PostgreSQL.** Every email is first saved, then sent in the background. Our API counts and stops before Brevo's limit. Nothing is lost when Brevo, Redis or the API is down. No new dependency.
2. Queue in Redis (BullMQ). A new dependency, and an email can be lost if Redis loses its data.
3. Send everything to Brevo and let it hold what is over the limit. Least work, but Brevo drops emails beyond its own queue.

## Choices inside option 1

- **How a day is counted:** at most 300 in any 24 hours, not "since midnight". Brevo does not say when its day starts; this way the limit holds whatever the hour. An email over the limit goes out as soon as there is room again, at most a day later unless many are waiting.
- **What goes first:** password resets and security alerts, then email confirmations, then invitations. 50 of the 300 are kept for the first group, so importing many students cannot block a password reset.
- **Links that expire:** the link is made when the email is really sent. An invitation that waited a day still works its full 72 hours, and no working link is ever stored in the queue.
- **Twice or never:** if a server stops in the middle of sending, nobody can know whether the email left. It is sent again: rarely an email comes twice, but none is lost.
- **Connection:** Brevo's SMTP server with the existing `SMTP_URL` setting. Locally Mailpit stays.

Example: importing 500 students takes 2 to 3 days to invite everyone on the free plan. A paid plan only needs a higher limit in the settings.

## Security impact

- REQ-GLB-SEC-003, 005, 006, 009, 010, 012. The queue holds IDs and the kind of email, never a link, token, address or text. The Brevo key is only in the environment.
- New admin endpoints: Admin and Super Admin only, with "not allowed" tests.
- Someone who registers many false addresses could use up the day's emails. The register limit, the 50 kept emails, and not queueing the same email twice reduce this.

## Not part of this

- Knowing whether an email that Brevo accepted later bounced or went to spam. Brevo's own dashboard shows that.
- Newsletters or other mass emails.

## Before launch (owner)

A Brevo account, an own domain confirmed in Brevo as sender, and the SMTP key put in the server's secret store.

## Decision

Option 1, once the owner merges the `req:` PR.
