# Security policy

## Supported versions

GridKit is before 1.0. Only the latest minor release line gets fixes: the one
the `latest` tag on npm points to. If a problem affects an older line, the fix
ships in the latest one, and you upgrade to get it.

## Reporting a vulnerability

Report it privately, not in a public issue or discussion.

1. Open the [Security tab](https://github.com/gridkitjs/gridkitjs/security)
   of the repository.
2. Choose **Report a vulnerability**.
3. Fill in the form.

Only the maintainer and you can see the report. If the button is missing,
open a public issue that says you have a security report, with no details, and
the maintainer will arrange a private route.

## What to include

- The package and version, for example `@gridkitjs/react` 0.22.0.
- What the problem is and what an attacker could do with it.
- Steps or a small project that reproduces it.
- The browser or Node version, if it matters.

## What to expect

The maintainer reads every report and replies in the private thread. GridKit
is maintained by one person, so this policy sets no response times. A fix goes
out as a normal release of the latest line.
