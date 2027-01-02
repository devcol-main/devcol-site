<!--
  For docs/privacy-policy.md, in the SAME commit that turns the switches in docs/public/world/js/main.js on.
  Turning on only HOME_ENABLED (and SOUND_ENABLED): use the section below up to "Continue code", keep the old opening
  sentence and the old "What is sent to a server" item, and leave the rest of the policy alone.
  Turning on ONLINE_ENABLED: also add "Playing together". Turning on ACCOUNT_ENABLED: also add "Optional sign-in" and
  1. "Information We Collect", first sentence: add "An account is optional and only used for DevCol World (see below)."
  2. "Data We Do Not Collect": replace "We do not collect payment information, passwords, or account credentials, as the
     site has no login system." with "We do not collect payment information or passwords. The only account is the optional
     DevCol World one, which has no password."
  3. "Children's Privacy": add "A DevCol World account is only for people aged 14 or older. Younger visitors can play as guests."
  Islands that can be visited while the owner is away are described below but NOT BUILT yet (PLAN.md section 13): check that
  paragraph against the code before use.
  Always update the "Last updated" date. This file is not published.
-->

## DevCol World

[DevCol World](https://devcol.net/world/) is a 3D map of the site that you can walk, drive, sail and fly around. You do not need an account to play.

- **What is saved in your browser**: World keeps your game in your browser's local storage. `devcol-world-v1` holds the places and waypoints you have reached, your unlocks, fuel cells and quests, a count of rings passed, and where you and your vehicles last were. `devcol-world-home-v1` holds your personal island: coins, bag, collection, crops and furniture. `devcol-world-prefs` holds settings such as sound volume, language, your outfit and your best race time. You can erase them with **Reset progress** and **Erase my island** in the World menu, or by clearing your browser's site data.
- **Continue code**: the World menu shows a short code (for example `DC-XXXX-XXXX`) calculated on your device from the places, waypoints, unlocks, fuel cells and quests above. Typing it into World on another device gives that device the same progress. Anyone who has your code can copy that progress, but the code contains nothing else.

### Playing together

When World is open and **Solo play** is off, you share the island with other visitors.

- **What others see**: a name made from a fixed word list (for example "Quiet Otter 12"), your character's look and pet, where you are, the vehicle you are in, and the emotes and ready-made phrases you pick. There is no free text and no voice.
- **What the server keeps**: this information is held only while you are connected, and the state of a running game until it ends. It is not saved afterwards and is not linked to the site analytics.
- **Your IP address** is used to limit how many connections one address can open. The room keeps only a one-way hash of it, and only while you are connected.
- **Personal islands**: if you have an account, other players can visit your island with its link, also while you are away. They see its crops, furniture, house and roof, never your email address, coins, bag or collection. You can make your island private in the World menu. If you send a visitor home, a one-way hash of the visitor's IP address and a random number from their browser (`devcol-world-visitor`) are kept for a short time, so they cannot come straight back.
- **Not taking part**: turn on **Solo play** under Online in the World menu. The connection is closed and nothing about your play is sent to other visitors.

### Optional account

You can make an account with an emailed code or with Google. It keeps your progress and your personal island on our server, so you can carry on on another device and have friends visit your island. Accounts are for people aged 14 or older.

- **Signing in by email**: we send a six-digit code to your address. The code works for 10 minutes and is stored only as a one-way hash. There is no password.
- **Signing in with Google**: you are sent to Google's own page. We ask only for your Google account number and your email address, not your name, picture, contacts or files. We do not keep Google's access token. Google's own use of your data is covered by [Google's Privacy Policy](https://policies.google.com/privacy).
- **What we store**: your email address (or only the Google account number, when Google cannot confirm the address), the dates you joined and last signed in, whether and when you agreed to news, your World progress, your personal island, and the time of the last save. We also store one-way hashes of your sign-in tokens.
- **News by email**: only if you tick the box. You can stop it at any time in the World menu or with the link in every email. It has no effect on your game.
- **Limits against abuse**: we count sign-in requests by a one-way hash of your IP address and email address. These counts are deleted within two days.
- **What your browser keeps**: a sign-in token (`devcol-world-session`) and a note of the last sync (`devcol-world-sync`) in local storage. A cookie is set for up to 10 minutes while you sign in with Google.
- **Signing out and deleting**: **Sign out** ends the sign-in on that device. **Delete my data** removes your account, email address, progress and island from our server and signs you out everywhere. The copies in your own browsers stay until you erase them. If you cannot use the menu, contact us (see [Contact](/contact)).
- **Retention**: a sign-in lasts 60 days. An account that has not been used for 12 months is deleted with its data.
- **Who handles it for us**: Cloudflare (Workers, Durable Objects and D1) stores the data, and Resend delivers our emails and sees your address and the message. Both companies may process data in the United States.
