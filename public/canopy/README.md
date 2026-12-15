# Canopy: my home dashboard

A personal dashboard for my Mac: today's time and weather, what's next on my calendar, my favorite places, my daily habits, and science news (NPR first, then The New York Times). The glowing network in the middle is the "neural canopy": each habit owns a color, and its part of the sphere glows brighter as I make progress that day.

Everything I enter is saved **only in this browser on this Mac**. There are no accounts and nothing is sent to a server.

---

## How to use it

### The top
- The greeting changes with the time of day. Put your name in **Settings** (the gear, top right).
- Weather comes from Open-Meteo (free, no account). The first time, your browser asks to use your location. If you'd rather not, type a city in **Settings**.

### Habits (the **Habits** button, top right)
The four small rings on the button show today's progress at a glance. Click it to open the habit panel.

| Habit | How to log it |
|---|---|
| Water | Tap **+** for each glass. Target: 8 glasses. |
| Vitamins | Tap **Mark taken**. Tap again to undo. |
| Exercise | Tap **+5** for every 5 minutes. Target: 30 minutes. |
| Steps | Type today's total from your phone or watch into the box, or use **+ / −** (1,000 at a time). Target: 10,000. |

- The ring fills as you go. The seven dots are the last 7 days (bright = target met).
- The number in the corner is your streak: days in a row you hit the target.
- The **streaks** row under the habits shows, for each habit, how many days in a row you've hit the target, the last 14 days (bright = target met, dim = partly done), and your best streak ever.
- Change targets in **Settings → Daily targets**.
- Everything resets at midnight; your history stays.

### The talk bar
Type (or tap the gold microphone and say) things like:
- `water` or `I drank 2 glasses of water`
- `steps 6500` (sets today's total) or `steps +1000` (adds)
- `exercise 20` or `worked out for 1 hour`
- `vitamins`
- `brief me` (tells you what's left today and what's next)
- `undo water` takes one glass back

The microphone uses the browser's built-in speech recognition, which Safari and Chrome on a Mac offer. The first time, allow microphone access when asked. If the mic button looks faded, voice isn't available there: type instead.

### Next up (calendar)
- Shows a countdown to your next event, a bar for today from 7 AM to 9 PM, and your largest free stretch.
- **+ Add event** to add your own.
- Click any event (or the big "next up" title) to change it. Hover over it and click **×** to remove it. Removing a sample just hides it; **Settings → Bring back hidden samples** undoes that.
- Turn all samples off in **Settings**.
- This is not connected to Google Calendar yet (see "Connecting Google later" below).

### Favorite places
- Shows whether each place is **open now**, **opens later today**, or is **closed today**, with a colored dot.
- Click a place's name to set its weekly hours (there's a "Copy Monday to every day" shortcut). Leave a day blank if you're not sure.
- **Maps** opens the place on Google Maps so you can check its current hours.
- **+ Add place** for more; open a place and click **Delete** to remove it.
- Hours are what you type in: they don't update by themselves if a place changes its schedule.

### Choosing which cards show
**Settings → Cards to show** turns Favorite places, Inbox, News and Goals on or off (Inbox and Goals start off).

### Inbox
Off by default (turn it on in Settings). Sample only for now. The buttons open Gmail and Google Calendar in a new tab.

### News
- **NPR** (Science, Technology, Health) is the default tab. **NYT** (Science, Space, Technology) and **All** are next to it.
- Click a headline to read it on NPR's or the Times' site (your NYT subscription works there as usual).
- It refreshes every 30 minutes; **Refresh** forces it.

### Goals
Hidden by default. If you ever want countdown rings back, turn on **Goals** in **Settings → Cards to show**.

### Back up your data
**Settings → Download backup** saves a small file. **Restore backup** loads it back (for example on a new Mac or another browser).

---

## Put it in your Dock (Mac)

It needs to be online at a web address first (see "Hosting"). Then:

**Safari (macOS Sonoma or newer)**
1. Open the dashboard's address in Safari.
2. In the menu bar choose **File → Add to Dock…**
3. Click **Add**. Canopy now opens in its own window from the Dock, like an app.

**Chrome**
1. Open the address in Chrome.
2. Click the small install icon at the right end of the address bar (or **⋮ → Cast, save and share → Install page as app…**).
3. Click **Install**. It shows up in Launchpad and you can keep it in the Dock.

Tip: Data saved in the Dock app is separate from data in a normal browser tab. Pick one and stick with it (or use backup/restore to move it).

---

## Hosting
GitHub Pages can host it for free. The code becomes public, but **your data does not**: habits, events, goals and your name live only in your browser. Nothing private is in the code.

## Connecting Google later
- **Calendar and Gmail** need a one-time Google Cloud setup (a free "OAuth client ID") so the page can ask you to sign in with Google and read your calendar and inbox in your browser. Nothing would be stored on a server. Ask Claude to add it when you're ready.

## How the news works (for the curious)
Browsers usually block one website from reading another site's news feed directly. Canopy tries the feed directly first, then two free public feed readers (rss2json.com and allorigins.win). Those services only see which public feed is being requested. If all fail, the news card shows a link to NPR Science instead.

## Files
| File | What it does |
|---|---|
| `index.html` | The page |
| `styles.css` | The look |
| `js/store.js` | Saving habits, events, goals; streaks; understanding typed commands |
| `js/sphere.js` | The animated network sphere |
| `js/news.js` | NPR and NYT feeds |
| `js/app.js` | Ties the screen together |
| `sw.js`, `manifest.webmanifest`, `icons/` | Makes it installable and work offline |
| `tests/store.test.js` | Checks for the habit, streak, goal and command logic (`node tests/store.test.js`) |

No build step: these files are the whole app.
