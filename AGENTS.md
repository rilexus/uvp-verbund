# uvp-verbund

A TypeScript client for the UVP-Verbund portal. See [README.md](README.md) for its features and limitations.

## Commands

| Task | Command |
| --- | --- |
| Install | `npm ci` |
| Check a change | `npm run verify` |
| Test against the real portal, only after changes in `src/` | `npm run test:live` |
| Release a version, only when the user asks | `npm run release <patch\|minor\|major>` |

## Rules

- **Send one request at a time to the portal.** It answers bursts with HTTP 429. Use one shared `UvpClient`.
- **Use invented names and contact details in tests.** Real records contain personal data.

## Traps in the portal

- It ignores the `bbox`, `t0`, `t1`, and `t2` parameters without an error.
- `OR` without parentheses matches every record.
- "No assessment needed" (`negativeScreening`) isn't a permit.
