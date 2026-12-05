# Belotski

Private online belot table for four friends. Open the site, create a table, share the link, everyone types a name and sits.

- `index.html` – page and styles
- `app.js` – UI, animations, multiplayer (Supabase Realtime broadcast; the table creator's browser runs the game)
- `engine.js` – Bulgarian belot rules
- `bot.js` – bots for empty seats
- `tests/` – `node tests/test.mjs` (rules), `node tests/bottest.mjs` (bot strength)
