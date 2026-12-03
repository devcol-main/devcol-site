<!--
  Add this to docs/privacy-policy.md ONLY when ACCOUNT_ENABLED is switched to true.
  1. Replace the existing "## DevCol World" section with the section below (it supersedes it).
  2. In "Information We Collect": change the first sentence to say that signing in with Discord is optional and only
     needed to sync World progress between devices.
  3. In "Data We Do Not Collect": the sentence "...as the site has no login system" must be changed. Suggested:
     "We do not collect payment information or passwords. The only login is the optional Discord sign-in for DevCol World,
     which we never see a password for."
  4. Update the "Last updated" date.
  Do not publish this file itself (automation/ is not part of the site).
-->

## DevCol World

[DevCol World](https://devcol.net/world/) is a 3D map of the site that you can walk, drive, sail and fly around. You do not need an account to play. By default your progress stays in your browser.

- **What is saved in your browser**: so you can pick up where you left off, World stores one entry in your browser's local storage (key `devcol-world-v1`). It holds the places and waypoints you have reached, the vehicles you have unlocked, the fuel cells you have collected, a count of rings passed, where you last stood and where you left your vehicles, and whether you have seen the first-visit hint. You can erase it with **Reset progress** in the World menu or by clearing your browser's site data.
- **Continue code**: the World menu shows a short code (for example `DC-XXXX-XXXX`) calculated on your device from the places, waypoints, unlocks and fuel cells above. Typing it into World on another device gives that device the same progress. Anyone who has your code can copy your progress to their own device, but the code contains nothing else.

### Optional sign-in with Discord (cloud save)

If you choose **Sign in with Discord** in the World menu, your progress is also saved on our server, so it follows you to other devices automatically.

- **How it works**: you are sent to Discord's own sign-in page. We ask Discord only for the basic `identify` permission and never receive your Discord password. Discord tells us your numeric Discord user ID. We do not request, receive or store your email address, your Discord username, your avatar, your servers or your friends. Discord's use of your data is covered by [Discord's Privacy Policy](https://discord.com/privacy).
- **What we store**: your Discord user ID, the same progress that the continue code contains (which places, waypoints, unlocks and fuel cells you have), and the time it was last updated. Your last position and vehicle locations are not uploaded. It is stored in Cloudflare (Workers and D1), the same service as the site analytics.
- **What your browser keeps**: a sign-in token in local storage (key `devcol-world-session`). It is not a cookie, is only sent to our server when World syncs, and is removed when you sign out. A short-lived cookie is used for a few minutes during sign-in itself to protect the sign-in step, and is deleted afterwards.
- **What we do not store**: your IP address, your Discord access token (it is used once and discarded), and your email or username.
- **Using it or not**: progress only ever grows when it is merged, and you can keep playing without signing in at any time.
- **Signing out and deleting**: **Sign out** in the World menu removes the token from your browser. **Delete my saved progress** removes your Discord user ID and saved progress from our server. Your progress on your own devices is not affected. If you cannot use the menu, contact us (see [Contact](/contact)) and we will delete your data. You can also remove DevCol World from your Discord account under Settings, then Authorized Apps.
- **Retention**: saved progress is kept until you delete it, and is deleted if it has not been updated for 12 months.
