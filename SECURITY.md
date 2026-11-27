# Security

## Reporting a problem

Please report security concerns privately through this repository's
**Security** tab, using **Report a vulnerability**. Don't open a public issue
for a security problem.

For anything else, such as bugs, questions or ideas, open an issue on GitHub.

## What the mod can access

- It reads your Claude usage limits (5-hour and 7-day percent used, and when
  each resets) from Claude Code, and keeps them only for the current session.
- It does not read your conversations, memory, files or settings.
- It makes no network requests and stores nothing across sessions.
- It changes only the app's appearance (theme, backdrop, message styling)
  and adds the `/landscape` command.
