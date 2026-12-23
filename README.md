# pi-augmentor

A [pi](https://pi.dev) package that augments the agent with project context via
an interactive depth-first search of a project directory structure.

## Commands

- `/enter` — interactively descend into a project directory, reading selected
  files so the agent gains the context of that directory.
- `/leave` — back out of the depth-first search, unwound with `/tree`,
  restoring the previous context.

## Package Structure

```
pi-augmentor/
├── extensions/
│   └── index.ts          # Extension entry point (slash commands)
├── package.json          # Pi manifest + npm config
├── tsconfig.json         # TypeScript config (type checking only)
├── biome.json            # Linter/formatter config
├── .gitignore
├── LICENSE               # MIT
├── CHANGELOG.md
└── README.md             # This file
```

## Development

```bash
# Type check
npm run typecheck

# Lint
npm run lint

# Fix lint issues
npm run lint:fix

# Test locally (print mode)
pi -ne -e . --no-session -p "List the commands you have available."

# Test interactively
pi -ne -e . --no-session
```

## Key Concepts

- **`peerDependencies`** — Pi core packages (`@earendil-works/pi-ai`, `@earendil-works/pi-coding-agent`, `@earendil-works/pi-tui`, `typebox`) are listed as peer dependencies with `"*"` range. They are provided by pi at runtime.
- **`pi` manifest** — The `pi` key in `package.json` tells pi which directories contain resources.
- **No build step** — Pi loads TypeScript extensions directly via [jiti](https://github.com/unjs/jiti). No compilation needed.

## Learn More

- [Pi Documentation](https://pi.dev/docs/latest)
- [Extensions Guide](https://pi.dev/docs/latest/extensions)
- [Package Gallery](https://pi.dev/packages)

## License

MIT
