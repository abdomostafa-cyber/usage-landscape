# usage-landscape

A Claude Code theme mod that puts an animated northern valley behind the conversation, driven by your usage limits.

> An independent, community-made theme for Claude Code. Not affiliated with, sponsored by or endorsed by Anthropic. Claude and Claude Code are trademarks of Anthropic.

- **5-hour limit = time of day.** A fresh session is sunrise in the east; the sun arcs west as you use it and sets at the limit. When the limit is used up it's night, and the creatures sleep.
- **7-day limit = season.** The week runs from high summer through autumn into a winter where nothing lives. When the weekly limit is used up it's a dark winter night.
- **Changes animate.** Each new reading plays a short transition. A reset runs forward: night into a new dawn, or the dead of winter into a new summer.
- **Readable at every stage.** Messages and tool rows sit on solid cards over a frosted backdrop.

The backdrop shows in the Claude desktop app's Code tab. Terminal and editor sessions don't draw themes, so there the mod only adds `/landscape`. Usage readings come with a Claude subscription. Without one, the mod shows a summer morning.

## Install

In a Claude Code terminal session:

```
/plugin install usage-landscape --marketplace abdomostafa-cyber/usage-landscape
```

Answer `y` to add the marketplace, then pick the **user** scope so it loads in every project.

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Manage plugins**, **Add marketplace**, **Add from a repository**, and enter `abdomostafa-cyber/usage-landscape`. Then add the **usage-landscape** plugin.

From a terminal:

```
claude plugin install usage-landscape --marketplace abdomostafa-cyber/usage-landscape
```

## Commands

| Command | What it does |
| --- | --- |
| `/landscape` | Shows your 5-hour and 7-day readings and the scene on screen |
| `/landscape <session%> <weekly%>` | Previews a stage, for example `/landscape 85 50` |
| `/landscape movie session\|weekly\|both [seconds]` | Plays the sun, the seasons, or both as one smooth animation (60s by default) |
| `/landscape live` (or `stop`) | Goes back to your live usage |

## Examples

1. **See where you stand.** Run `/landscape`. It shows your 5-hour and 7-day usage, when each resets, and which scene is on screen, for example *"A northern valley at dusk in autumn: a bull elk bellowing, a fox, an owl waking, crows settling"*.
2. **Preview any stage without spending usage.** Run `/landscape 85 50` for an autumn dusk, `/landscape 50 90` for deep winter with the elk skeleton and ravens, or `/landscape 100 100` for the dead of winter. Run `/landscape live` to go back.
3. **Watch a whole week pass.** Run `/landscape movie both 60`. In one minute the valley goes from a summer sunrise to a dead winter night, while the status line shows the percentages. Use `movie session` for the sun alone or `movie weekly` for the seasons alone.

Live updates need no command. Keep working, and after each response the scene animates to your new usage.

## How it updates

The mod doesn't poll anything. Claude Code passes your rate-limit readings to the mod with each response, and again whenever a limit moves by a whole percent. When a limit's reset time passes, the mod animates the reset by itself.

## Privacy

The mod collects no data. It reads only your usage limits (5-hour and 7-day percent used, and their reset times), which Claude Code passes to it, and keeps them only for the current session, to choose the scene. It does not read conversations, memory, files or settings. It makes no network requests and sends nothing anywhere. It stores nothing across sessions.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| No backdrop | Backdrops draw only in the Claude desktop app's Code tab. Check the plugin is enabled under **Plugins**, then start a new session. If another theme mod is installed, the theme set last wins. |
| `/landscape` says "no reading yet" | Readings arrive with Claude's first response in a session, and only on a subscription login. Send a message, then run `/landscape` again. |
| `/landscape` isn't found | The plugin isn't loaded in this session. Enable **usage-landscape** under **Plugins** and start a new session. |
| The scene doesn't change while idle | Readings arrive with responses, so usage spent in another window shows here after this session's next response. Resets are animated on time by themselves. |
| A toast says the theme or backdrop was refused | Your app version may not support part of the look. Update Claude, and open an issue with the toast's text if it persists. |
| Motion is still | With reduced motion turned on in your system settings, the app draws the scene without animation. |

## Support

Open an issue on [GitHub](https://github.com/abdomostafa-cyber/usage-landscape/issues) for bugs, questions or ideas. Report security concerns privately. See [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE). `hooks/make-colors.js` and `hooks/make-colors.d.ts` are generated by Claude Code and are not covered by it.

## Files

- `hooks/register.tsx` reads usage, sets the theme, adds `/landscape` and draws the backdrop.
- `hooks/scene.ts` builds the scene, the movies and the transitions.
- `hooks/art.ts` holds the geometry: ridges, firs, the larch, the tower, the bridge, boulders and ferns.
- `hooks/make-colors.js` is Claude Code's theme color helper, copied unchanged.
