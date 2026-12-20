---
title: Authentication and session lifecycle
---

# Authentication and session lifecycle

## Overview

Dev Digest uses username and password sign-in to protect a shared workspace. Every signed-in account sees the same followed channels, video collection, and run history.

A login creates a PostgreSQL session with a fixed **30-day** expiry. This replaces the previous setup, where an access cookie expired after 15 minutes and a browser timer renewed it. Background tabs could miss that timer, and two tabs could race to refresh the same token. The current session stays valid when a tab sleeps and gives each browser its own login.

## How it works

### Follow a login through to logout

```mermaid
sequenceDiagram
    participant Browser
    participant App as Next.js server
    participant DB as PostgreSQL
    Browser->>App: Submit username and password
    App->>DB: Look up account and count login attempt
    App->>App: Verify password with scrypt
    App->>DB: Store session token hash and expiry
    App-->>Browser: Set session cookie
    Browser->>App: Request protected page or API
    App->>DB: Look up session and check expiry
    App-->>Browser: Return authorized data
    Browser->>App: Log out
    App->>DB: Delete this session
    App-->>Browser: Clear cookie and redirect to sign-in
```

1. **Sign in.** The server validates the form and allows up to eight attempts per account in a 15-minute window. A successful login resets that counter. Passwords are stored as salted scrypt hashes. An account with an older hash gets it upgraded after a successful check.
2. **Use the workspace.** The browser sends an opaque session token in an `HttpOnly`, `SameSite=Lax` cookie. Production also sets `Secure` so the browser sends it over HTTPS. PostgreSQL stores the token's hash and expiry. Protected pages and APIs check that session on the server, and browser-facing write routes also check the request origin.
3. **Sign out.** The server deletes the session row associated with the cookie and clears that cookie. Subsequent requests with that session are denied.

### What happens on two devices?

Say you sign in on your laptop on Monday and your phone on Thursday. Both stay signed in, and each session expires 30 days after its own login. Logging out on the phone ends the phone session. The laptop session stays valid.

A browser profile is the practical boundary. Tabs that share a cookie also share a session, so signing out in one tab ends access in the others on their next protected request. When a new login presents an existing session cookie, it replaces that session.

**In the code:** [Login action](../../src/app/login/actions.ts), [credential checks](../../src/module/user/service.ts), [session lifecycle](../../src/module/user/session.ts), [request origin checks](../../src/module/user/request-origin.ts), and [session tables](../../db/migrations/017_database_sessions.sql).

## Future recommendations

- **Let users review and revoke sessions.** Show recent sign-ins and offer a way to sign out other browsers or all browsers from one place.
- **Make lockouts and expiry easier to understand.** Give users clearer next steps when a session expires or sign-in is temporarily throttled, while keeping credential errors generic.
