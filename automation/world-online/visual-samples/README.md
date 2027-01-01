# DevCol World visual samples

Drafts for how the World could look and what players could do on their island. Open `index.html` by double click; no server is needed. Nothing here is part of the published site or used by `docs/public/world/`.

| Sample | What it is | State on 2027-01-01 |
|---|---|---|
| D | Round shapes in the site's ink, paper and red, with the logo sculpture | Chosen for the main trailer and the GM island only |
| F | The same shapes for other players' islands, with one small mark on the mailbox | Chosen for other players' islands. Players choose colours and house |
| A, B, E | Earlier directions | Kept for comparison. C was dropped |

## Characters

`chars.html` shows six takes on the rounded-square head with tall eyes, picked on 2027-01-01 as the base. They differ in head proportions, corners, eyes, brows and mouth; each is one entry in `STYLES`. None is final yet. The round F heads are in git history (cb7c268). Person, hat, bag, pose, time of day and viewing distance can be switched.

Each person is one skinned mesh and one draw call, with elbows, knees, soft skirt and coat hems, and a swinging ponytail or scarf. Everything on the head is modelled once on F and bent onto the square head. A person is 23,000 to 38,000 triangles, so the World needs a lighter version for people far away. Sources are in `src/cast.js`.

## What works in F

- Build mode: placing in 15 degree steps, raising and digging land, rivers, a larger island. The 1 m grid shows only while building.
- A room to furnish.
- Flower breeding: 8 species, 59 colours, 3 gene pairs (roses 4). The book lists only colours the player has seen bloom.
- Crops, sprinklers, a cooker, a packing table, belts, and robots taught with command blocks.
- A lighthouse built from everyone's materials, and a boat race against a ghost.

`f.html?demo` opens an example island with all of it set up.

## Before any of this goes into the World

- Prices, limits and machine times are placeholders. Neighbours' gifts, the friend who waters and the practice lap are example data.
- State lives in the browser's localStorage. Breeding results, coins and materials must be decided on the server.
- Characters are about 1.5 m tall with large heads, so today's hats, hair and bags need refitting.
- Speed was measured on one Mac at phone size, not on a phone.

Sources are in `src/`; `build.sh` writes `dist/samples.js` and `dist/cast.js` (the characters). It needs esbuild, which `npm install` in the repository root brings in.
