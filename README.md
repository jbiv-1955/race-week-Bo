# race-week-Bo
Race Week Bo Butner Racing

The race-week website for **The 2027 New Year's Resolution Race** at Bradenton Motorsports Park
(Dec 27, 2026 – Jan 2, 2027). Anyone can open it on a phone with no app or login:

- **Home**: countdown, today's schedule, latest update, the four $50K races, entries and payouts, track rules, contact.
- **Schedule**: every day of race week, with today highlighted.
- **Parking**: the parking map. Racers type their name or car number to find their spot.
- **Updates**: news posted by staff during race week, plus an optional red alert banner.
- **Sponsors**: sponsor and partner cards with logos and links.

Staff sign in with a PIN (link at the bottom of any page) and can then tap anything to edit it.
Everything is saved to a Google Sheet that your dad owns.

---

## Part 1: Turn on the website (5 minutes, done once)

1. On GitHub, open this repository and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick **main** and **/ (root)**, then **Save**.
3. Wait a minute and refresh. The site's address appears at the top, something like
   `https://jbiv-1955.github.io/race-week-Bo/`. That's the link to share and put on a QR code.

At this point the site already shows the schedule, payouts, rules and sponsors. Parking lookups and
staff editing switch on after Part 2.

## Part 2: Connect the Google Sheet (about 10 minutes, done once)

Do this signed in to the Google account that should own the race data (your dad's).

1. Go to [sheets.new](https://sheets.new) to make a new Google Sheet. Name it **Race Week 2027**.
2. In the sheet, choose **Extensions → Apps Script**. A code editor opens.
3. Delete everything in the editor, then copy all of [`apps-script/Code.gs`](apps-script/Code.gs)
   from this repository and paste it in. Click the **Save** icon.
4. In the toolbar, make sure the function dropdown says **setup**, then click **Run**.
   Google asks for permission: click **Review permissions**, choose the account, then
   **Advanced → Go to (project name) → Allow**. (This is your own script asking to edit your own sheet.)
5. Go back to the sheet tab and reload it. You'll see tabs named **Info, Schedule, Updates,
   Sponsors, Parking**, already filled in with the race details, and a new **Race site** menu.
6. Choose **Race site → Set staff PIN** and pick a PIN of at least 6 characters.
   Share it only with staff who should edit.
7. Back in the Apps Script editor, click **Deploy → New deployment**. Click the gear next to
   "Select type" and choose **Web app**. Set:
   - **Execute as:** Me
   - **Who has access:** Anyone

   Click **Deploy**, then copy the **Web app URL** (it ends in `/exec`).
8. In this GitHub repository, open [`js/config.js`](js/config.js), click the pencil to edit, and paste
   the URL between the quotes:
   ```js
   API_URL: "https://script.google.com/macros/s/XXXXXXXX/exec"
   ```
   Click **Commit changes**. The site updates within a minute or two.

"Anyone" access means the website can read the sheet's race info without anyone logging in.
Nobody can change anything without the staff PIN, and the sheet itself stays private to you.

## Using it during race week

- **Sign in:** tap **Staff sign in** at the bottom of any page and enter the PIN. Check
  "Keep me signed in" on your own phone.
- **Parking:** on the Parking page tap any space, type who's parked there, their class/group and a note, and Save.
  Each space has a **Copy link** button, so you can text someone a link that opens right on their spot.
- **Updates:** **Post an update** for news (pin important ones to the top). **Set alert banner** puts a red
  banner across every page, good for weather delays. Clear it when the delay ends.
- **Schedule and sponsors:** tap any item to edit or delete it, or use the add buttons.
- **Sponsor logos:** paste a web link to the logo image (right-click a logo on their website and
  choose "Copy image address"), or leave it empty to show their initials.
- You can also edit the Google Sheet directly. The site picks up changes within about 30 seconds.

**Add to home screen:** on iPhone open the site in Safari, tap Share, then **Add to Home Screen**.
On Android open it in Chrome, tap the ⋮ menu, then **Add to Home screen**. It then opens like an app.

## If something needs changing later

- **New PIN:** sheet menu **Race site → Set staff PIN**.
- **Changed the script code?** In Apps Script use **Deploy → Manage deployments → Edit (pencil) →
  Version: New version → Deploy**. The URL stays the same.
- **Payout amounts, entry prices or track rules** are in [`js/data.js`](js/data.js) under `RACE_DETAILS`.
- **Parking space names:** rows A (OO–37, by the entrance road), B (1–112, below the track),
  G (G1–G27), V (vendor 1–39), plus the grey areas. The layout matches the original
  `Parking_Map_2026.xlsx`.

## Files

| File | What it is |
| --- | --- |
| `index.html`, `css/site.css` | The page and its look |
| `js/app.js` | Pages, search, staff editing |
| `js/map.js` | The parking map drawing |
| `js/data.js` | Built-in event details (used until the sheet is connected) |
| `js/config.js` | The Google Sheet web app link |
| `apps-script/Code.gs` | The script that goes in the Google Sheet |
