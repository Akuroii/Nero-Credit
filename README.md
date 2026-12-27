# Nero Sama — Credits

The people behind the bot. Live: https://nilive.vercel.app/

Vite + React + TypeScript, deployed on Vercel.

```bash
npm ci
npm run dev
npm run lint
npm run build
npm test   # after build; first time: npx playwright install chromium
```

| Folder | Contents |
| --- | --- |
| `src/components` | UI, grouped by feature |
| `src/data/characters.ts` | Names, roles, colors, avatars |
| `src/hooks` | Sounds, motion, visitor counter |
| `public` | Images, fonts, audio |

Note: the visitor counter uses a public third-party service, so the number is approximate.
