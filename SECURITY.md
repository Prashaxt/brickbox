# Security policy

## Supported versions

Security fixes go into the latest release of the current major version (1.x).

## Reporting a vulnerability

Please do not open a public issue. Use **[Report a vulnerability](https://github.com/Prashaxt/brickbox/security/advisories/new)** in the repository's Security tab, which sends the report privately to the maintainer.

Include the brickbox version, a minimal example that shows the problem, and what an attacker could do with it.

## Scope

brickbox sets inline styles on elements and listens to pointer events. It does not make network requests, read or write storage, or evaluate strings as code. Reports about those areas, or about anything that lets page content run unintended code through brickbox, are the most useful.
