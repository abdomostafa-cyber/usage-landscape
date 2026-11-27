# claude-landscape

A Claude Code theme mod that puts an animated northern valley behind the conversation, driven by your usage limits.

- **5-hour limit = time of day.** A fresh session is sunrise in the east; the sun arcs west as you use it and sets at the limit. When the limit is used up it's night, and the creatures sleep.
- **7-day limit = season.** The week runs from high summer through autumn into a winter where nothing lives. When the weekly limit is used up it's a dark winter night.
- **Changes animate.** Each new reading plays a short transition. A reset runs forward: night into a new dawn, or the dead of winter into a new summer.
- **Readable at every stage.** Messages and tool rows sit on solid cards over a frosted backdrop.

The backdrop shows in the Claude desktop and mobile apps. Usage readings come with a Claude subscription. Without one, the mod shows a summer morning.

## Install

In a Claude Code terminal session:

```
/plugin install usage-landscape --marketplace abdomostafa-cyber/claude-landscape
```

Answer `y` to add the marketplace, then pick the **user** scope so it loads in every project.

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Manage plugins**, **Add marketplace**, **Add from a repository**, and enter `abdomostafa-cyber/claude-landscape`. Then add the **usage-landscape** plugin.

From a terminal:

```
claude plugin install usage-landscape --marketplace abdomostafa-cyber/claude-landscape
```

## Commands

| Command | What it does |
| --- | --- |
| `/landscape` | Shows your 5-hour and 7-day readings and the scene on screen |
| `/landscape <session%> <weekly%>` | Previews a stage, for example `/landscape 85 50` |
| `/landscape movie session\|weekly\|both [seconds]` | Plays the sun, the seasons, or both as one smooth animation (60s by default) |
| `/landscape live` (or `stop`) | Goes back to your live usage |

## How it updates

The mod doesn't poll anything. Claude Code passes your rate-limit readings to the mod with each response, and again whenever a limit moves by a whole percent. When a limit's reset time passes, the mod animates the reset by itself.

## Files

- `hooks/register.tsx` reads usage, sets the theme, adds `/landscape` and draws the backdrop.
- `hooks/scene.ts` builds the scene, the movies and the transitions.
- `hooks/art.ts` holds the geometry: ridges, firs, the larch, the tower, the bridge, boulders and ferns.
- `hooks/make-colors.js` is Claude Code's theme color helper, copied unchanged.
