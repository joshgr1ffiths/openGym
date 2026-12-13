# The iPhone Shortcut for Gym & Food

The app has a private mailbox on your site (`combined/worker.js`). A Shortcut sends it what Apple
Health knows; the app collects it each time it opens (or on **Check now**).

Get your link first: gym side → **Settings → Data & backup → Apple Health → Set up the mailbox →
Copy the Shortcut link**. It ends in `key=…`; that key is the only way into your mailbox.

## "Send Health" (build once, in the Shortcuts app)

Each line the Shortcut sends is `kind|date|value…`. Format every date with **Format Date →
ISO 8601** (include time where it says so).

1. **Find Health Samples** where *Type* is **Steps** and *Start Date* is **in the last 7 days**,
   *Group By* **Day**. (Grouped by day, Health gives its own daily total, which already leaves
   out the steps the iPhone and the Zepp band both counted.)
2. **Repeat with Each** sample:
   - **Format Date** *Repeat Item → Start Date*, ISO 8601, without time.
   - **Text**: `steps|` *Formatted Date* `|` *Repeat Item → Value*
   - **Add to Variable** `Lines`.
3. The same again for **Active Energy** (Group By Day), text `kcal|` *date* `|` *Value*.
4. **Find Health Samples** where *Type* is **Workouts**, *Start Date* in the last 7 days.
   **Repeat with Each**:
   - **Format Date** *Start Date* (ISO 8601, with time) and *End Date* (ISO 8601, with time).
   - **Text**: `workout|` *Start* `|` *End* `|` *Repeat Item → Workout Type* (or *Name*) `|`
     *Repeat Item → Source* `|` *Repeat Item → Distance* (leave the last one out if it is not
     offered).
   - **Add to Variable** `Lines`.
5. **Combine Text** `Lines` with **New Lines**.
6. **Get Contents of URL**: your link, *Method* **POST**, *Request Body* **File**, the combined text.

Run it once by hand, then open the app: **Apple Health** shows today's steps and what arrived.

## A weigh-in from the Action button

Add to the start of the Shortcut: **Choose from Menu** with *Sync Health* and *Weigh in*. Under
*Weigh in*: **Ask for Input** (Number, "Weight in kg"), **Format Date** *Current Date* (ISO 8601,
with time), **Text** `weight|` *date* `|` *Provided Input* ` kg`, **Add to Variable** `Lines`.
Then **Settings → Action Button → Shortcut** and pick it.

## What happens to it

- **Steps and active calories:** per day, the newest upload wins. The food side uses them (Stage 5).
- **Workouts:** become activities in the gym log. The same sport starting within five minutes counts
  once (Zepp and Strava both saving one run). A session that overlaps a gym workout you logged here
  is left out, and so are walks, strength sessions and gym cardio (the stair machine you log in the
  workout itself).
- **Weigh-ins:** join that day in Body weight. Sending the same one twice changes nothing.

Automations: **Shortcuts → Automation → Time of Day** (say 21:00, Run Immediately) keeps it fresh
without the Action button.
