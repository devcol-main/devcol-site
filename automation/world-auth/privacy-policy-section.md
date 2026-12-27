<!--
  For docs/privacy-policy.md, in the SAME commit that turns the switches in docs/public/world/js/main.js on.
  Turning on only HOME_ENABLED (and SOUND_ENABLED): use the section below up to "Continue code", keep the old opening
  sentence and the old "What is sent to a server" item, and leave the rest of the policy alone.
  Turning on ONLINE_ENABLED: also add "Playing together". Turning on ACCOUNT_ENABLED: also add "Optional sign-in" and
  1. "Information We Collect", first sentence: add "Signing in with Discord is optional and only used to keep DevCol World
     progress across devices."
  2. "Data We Do Not Collect": replace "We do not collect payment information, passwords, or account credentials, as the
     site has no login system." with "We do not collect payment information or passwords. The only sign-in is the optional
     Discord one for DevCol World, and we never see its password."
  The nickname and report items belong to ONLINE_ENABLED and ACCOUNT_ENABLED together: leave them out while only one is on.
  Always update the "Last updated" date. This file is not published.
-->

## DevCol World

[DevCol World](https://devcol.net/world/) is a 3D map of the site that you can walk, drive, sail and fly around. You do not need an account to play.

- **What is saved in your browser**: World keeps your game in your browser's local storage. `devcol-world-v1` holds the places and waypoints you have reached, your unlocks, fuel cells and quests, a count of rings passed, and where you and your vehicles last were. `devcol-world-home-v1` holds your personal island: coins, bag, collection, crops and furniture. `devcol-world-prefs` holds settings such as sound volume, language, your outfit and your best race time. You can erase them with **Reset progress** and **Erase my island** in the World menu, or by clearing your browser's site data.
- **Continue code**: the World menu shows a short code (for example `DC-XXXX-XXXX`) calculated on your device from the places, waypoints, unlocks, fuel cells and quests above. Typing it into World on another device gives that device the same progress. Anyone who has your code can copy that progress, but the code contains nothing else.

### Playing together

When World is open and **Solo play** is off, you share the island with other visitors.

- **What others see**: a name made from a fixed word list (for example "Quiet Otter 12") or, if you signed in and chose one, your nickname, and your character's look and pet, where you are, the vehicle you are in, and the emotes and ready-made phrases you pick. There is no chat and no voice.
- **What the server keeps**: this information is held only while you are connected, and the state of a running game until it ends. It is not saved afterwards and is not linked to the site analytics.
- **Your IP address** is used to limit how many connections one address can open. The room keeps only a one-way hash of it, and only while you are connected.
- **Personal islands**: if you open your island to friends, the server holds a copy of its crops, furniture, house and roof so that visitors can see it. It is deleted when the gate closes. If the owner sends a visitor home, a one-way hash of the visitor's IP address and a random number from their browser (`devcol-world-visitor`) are kept until the gate closes, so they cannot come straight back.
- **Reporting a name**: you can report another player's nickname. To count each reporter once, we store a one-way hash made from your IP address and that name for up to 90 days, or until the name is changed, deleted or reviewed. It is not linked to your account, and the other player is not told who reported them.
- **Not taking part**: turn on **Solo play** under Online in the World menu. The connection is closed and nothing about your play is sent to other visitors.

### Optional sign-in with Discord

If you choose **Sign in with Discord** in the World menu, your progress and your personal island are also saved on our server, so you can carry on on another device and open your island to friends.

- **How it works**: you are sent to Discord's own sign-in page. We ask Discord only for the basic `identify` permission and use it to read your numeric Discord user ID. Discord's answer to that request can also contain your username and avatar; we do not store or use them. We do not ask for your email address, your servers or your friends. Discord's own use of your data is covered by [Discord's Privacy Policy](https://discord.com/privacy).
- **What we store**: your Discord user ID, the progress contained in the continue code, your personal island as listed above, and the time of the last save. We also store one-way hashes of your sign-in tokens.
- **Nickname (optional)**: you can choose a name that other players see instead of the generated one. Please do not use your real name. We store the name, when you chose it, how many names you tried that day, and whether it was reported or removed. Before a name is accepted it is checked against a word list and by an automated text classifier (Cloudflare Workers AI), which receives only the name. The result for that name is kept for 90 days without a link to you. If three different people report a name, others see a generated one until we have reviewed it.
- **What your browser keeps**: a sign-in token (`devcol-world-session`) and a note of the last sync (`devcol-world-sync`) in local storage. A cookie is set for up to 10 minutes to protect the sign-in step itself.
- **What we do not store**: your Discord access token (we ask Discord to cancel it right after reading your ID), your email address and your Discord username.
- **Signing out and deleting**: **Sign out** ends the sign-in on that device. **Delete my data** removes your user ID, progress, island and nickname, with the reports about it, from our server and signs you out everywhere. If a name was reported or removed, we keep the name itself, without any link to you, so that it cannot be used again. The copies in your own browsers stay until you erase them. If you cannot use the menu, contact us (see [Contact](/contact)). You can also remove DevCol World in Discord under Settings, Authorized Apps.
- **Retention**: a sign-in lasts 60 days. Saved data that has not been updated for 12 months is deleted, including your nickname.
- **Where it is stored**: Cloudflare (Workers, Durable Objects, D1 and Workers AI), the same company that runs the site analytics.
