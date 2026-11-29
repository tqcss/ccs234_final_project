# EcoLearn Dashboard: UI Direction Spec

## 1. Design Intent

A calm, editorial, productivity-and-learning dashboard. A **stark black sidebar** frames a **bright white workspace** that uses a **single soft lavender accent**. Small hits of mint and blush pink mark status and people. Everything is rounded, airy, and low-density, with no borders or heavy shadows. Black is reserved for the things that matter most: the sidebar, active toggles, tooltips, the primary CTA, and checked items.

**Keywords:** minimal, soft, rounded, monochrome plus pastel, generous whitespace, friendly.

---

## 2. Design Tokens

### Color

| Role          | Value (approx.) | Use                                                                      |
| ------------- | --------------- | ------------------------------------------------------------------------ |
| Ink / Black   | `#000000`       | Sidebar, primary text, CTA, active toggle, tooltip                       |
| Surface       | `#FFFFFF`       | Main canvas and right rail                                               |
| Lavender 500  | `#B7B3F2`       | Chart line, "Projects" icon tile, highlighted chart day                  |
| Lavender 300  | `#D9D7F8`       | Secondary icon tiles, "+" buttons, inactive chart-day dots, slider track |
| Lavender 100  | `#F3F3FB`       | Dropdown pills, course cards                                             |
| Mint          | `#B8F5C6`       | Active nav dot, online indicator, inbox badge, "Life" legend             |
| Blush pink    | `#FAD6D6`       | "Invite" and call pills, "Work" legend                                   |
| Gray text     | `#7B7B88`       | Subtitles, dates, inactive labels                                        |
| Sidebar muted | `#9A9AA3`       | "Back" link, handle text                                                 |

### Typography

- **Family:** a geometric or humanist grotesque sans (Plus Jakarta Sans, Manrope, DM Sans, or Satoshi).
- **Scale:**
  - Page title ("May 2023"): 22–24px, bold
  - Section headings ("Learning performance", "Courses"): 20px, semibold
  - Small section labels ("Events Timeline", "Todo List", "Team Meeting"): 15–16px, medium
  - Item titles: 15–16px, medium
  - Body and list text: 13–14px, regular
  - Meta text (subtitles, dates, legends): 11–13px, regular, gray
- Tight, clean tracking. Hierarchy comes from weight and gray-versus-black contrast, not from size jumps.

### Shape and Spacing

- **8px grid.** Main content padding is about 30px. Gaps between sections are about 40px.
- **Radius scale:**
  - Checkboxes: 3px
  - Pills and dropdowns: 8–10px
  - Icon tiles: 12–14px
  - Cards: 16–20px
  - Avatars, "+" buttons, and the CTA: fully round
- **Elevation:** almost none. The one exception is the soft, diffused glow under the work-life donut. Cards are flat tinted fills, not outlined or shadowed.

### Iconography

Thin outline icons (about 1.5px stroke, rounded caps), black on white or white on black. Avatars and logos use abstract black-and-white line-art marks (scribbles, spirals, lines) to give a graphic, art-school flavor.

---

## 3. Page Layout

Three vertical zones on a ~1150px wide desktop frame:

1. **Left sidebar:** fixed, about 21% of the width (~240px), full height, black.
2. **Main column:** about 52% of the width (~600px), on white.
3. **Right rail:** about 25% of the width (~255–280px), on white and visually grouped as "today" content.

The main column and right rail share the same white background. They are separated only by whitespace, not by a divider.

---

## 4. Component Specs

### 4.1 Left Sidebar (black)

- **Logo lockup (top):** a circular ring of white dots (flower or loader motif) plus the wordmark "EcoLearn" in white, semibold, about 18px.
- **Back link:** a small chevron-left plus "Back" in muted gray (~13px), placed under the logo.
- **Active item ("Dashboard"):**
  - A mint-green filled dot (~14px) replaces the icon.
  - White text, larger than the other items (~18px, medium).
  - It sits in its own space, separated from the list below.
- **Navigation list:** My details, Profile, Appearance, Inbox, Resources, Settings.
  - Each row is an outline icon (white, ~20px), a gap of about 16px, then white 14px text.
  - Row spacing is generous, about 40–44px.
  - No visible background on rows. The sidebar has no hover or active fills in the static design. Add a subtle `rgba(255,255,255,0.08)` hover.
- **Inbox badge:** a mint pill, right-aligned in the row, with a black bold "10", about 24×20px, fully rounded.
- **User block (bottom):**
  - A round photo avatar (~52px) with a white ring and a mint online dot at its bottom-right.
  - To its right: the name in white (13px, medium) and the handle "@stasa" in gray (11px).

### 4.2 Page Header

- **Left cluster:**
  - A round black avatar (~46px) with a white abstract line mark.
  - "May 2023" in bold ~22px.
  - A light slash divider.
  - "W20" in bold with a chevron-down (a week picker).
  - Then two outline arrow buttons (← →) for prev and next, with no background.
- **Right cluster:**
  - Pencil (edit) and chat-bubble outline icons.
  - A **lavender filled circle (~34px) with a black "+"** as the primary add action.

### 4.3 Quick-Access Row (Projects, Tasks, Reports)

- Three horizontally arranged items, evenly spaced.
- Each item has a **48px rounded-square icon tile** and a text block to its right:
  - Title in 16px medium black.
  - Subtitle in gray (e.g. "10 items", "12 documents", "15 documents").
- The tiles use descending lavender saturation (strong, medium, pale). Each holds a bold black geometric glyph (an infinity or pill shape, a triangle cluster, a rounded-square clover).
- A small lavender circle "+" button sits at the far right, top-aligned, for adding a new item.

### 4.4 Events Timeline

- A small heading ("Events Timeline") sits above a horizontal strip of event items.
- **Event item:**
  - A 34px black circular avatar with white scribble art.
  - Title in 16px medium.
  - Beneath it, "Upcoming Event" in gray 13px.
  - The date ("May 19") sits right-aligned in gray.
- **Dividers:** a thin (~1.5px) black vertical line between events.
- The third item is cropped at the edge to signal horizontal scroll.
- **Scrubber:** below the strip, a centered slider about 190px wide.
  - The filled part on the left is black.
  - The knob is a solid black circle (~14px).
  - The unfilled remainder is pale lavender.
  - It acts as a position indicator or scroll control.

### 4.5 Learning Performance (line chart)

- **Header row:** the title on the left (20px semibold). On the right is a **"Week" dropdown pill** with a lavender-100 fill, a chevron-down, and 12–13px text.
- **Chart:**
  - A single, **smooth bezier line** in lavender 500 (~2.5px).
  - It has soft peaks and valleys, rising overall toward the right.
  - **No axes, gridlines, or numeric ticks.**
  - A **selected data point** is a small solid black dot on the line.
  - Above that dot is a **black rounded tooltip** (radius ~6px) with a small pointer. It has white text in two lines: bold "12h" and a smaller "Feb 27".
- **X-axis:** day-of-week letters (M T W R F S U) inside small lavender circles (~18px) with white letters. The active or selected day (W) is a deeper lavender, and the others are faded.

### 4.6 Work-Life Balance (donut or radial)

- **Header:** the title, with a "Day" dropdown pill beneath it (same pill style).
- **Visual:** a large white circle (~90–100px) acting as a **floating badge**.
  - A thin or invisible ring.
  - A soft, diffuse blush-pink glow on the lower edge.
  - A centered bold "54%".
  - Treat it as a neumorphic-lite radial gauge.
- **Legend:** tiny (~9px) text, right-aligned beneath, each entry with a small square swatch:
  - Pink for "54% Work".
  - Mint for "46% Life".

### 4.7 Courses

- **Header row:** "Courses" (20px semibold) on the left. A **"Recent" dropdown pill** sits on the right.
- **Grid:** four equal cards in a row (~135×130px each) with about 12–16px gaps.
- **Card style:**
  - A flat lavender-100 fill.
  - Radius ~16px.
  - No border and no shadow.
  - Generous padding (~16px).
- **Card anatomy:**
  - Top-left: a gray 2×2 dot grid (drag handle).
  - Top-right: a **toggle switch**.
    - On: black track with a white knob on the right.
    - Off: light gray track with a white knob on the left.
  - Bottom-left: the course name (14px semibold black) and, beneath it, the category in gray (13px). Examples: "HTML / CSS" and "Design".
- **State logic:** active (on) courses use black toggles, and inactive ones use gray, so the card grid doubles as a settings list.

### 4.8 Todo List (right rail)

- **Header:** "Todo List" (16px medium) with the column label "due" right-aligned in small gray. Beneath it is a "Today" dropdown pill.
- **Rows:**
  - A custom checkbox (~14px square, radius 3px, 1.5px black outline).
  - **Checked** = solid black fill.
  - The task text is 13px.
  - The time ("09h00") is right-aligned, in gray-black, tabular-looking.
  - Row spacing is about 24px, with no dividers.
- **Footer row:** a "+ To do" add affordance (a plus inside a square outline icon) on the left, and an underlined "View all" link (small) on the right.

### 4.9 Team Meeting Card

- **Header:** the title "Team Meeting" (16px medium) with a vertical three-dot overflow menu in gray on the right.
- **Time:** "1 pm - 02 pm" in small text beneath.
- **Participants:** an overlapping avatar stack (~32px circles, white 2px borders) ending in a lavender "+5" circle.
- **Actions row:**
  - Left: an underlined text link, "Copy share link".
  - Right: a **pink pill "Invite"** (small text, a deeper red or pink label) and a **pink circular phone-icon button**.

### 4.10 Knowledge Base Card

- A tall rounded card (radius ~20px) with a pale lavender fill.
- A large decorative **spiral and organic blob pattern** in white and light lavender, bleeding off the edges as an illustrative background.
- The label "Knowledge base" in bold ~18px black at the bottom-left, with a diagonal ↘ arrow at the bottom-right.
- It reads as a link or entry-point tile.

### 4.11 Support Button

- A full-width **black pill** (~44px tall, fully rounded).
- Centered white bold "Support" text.
- A small mascot or avatar icon (e.g. a tiny character) sits to the right of the label.
- It is the strongest solid-black element in the right rail and anchors the bottom.

---

## 5. Hierarchy and Composition Rules

1. **Black = emphasis.** The sidebar, primary CTA, tooltip, active toggles, and the checked box are the only solid black masses, so the eye lands on them.
2. **Lavender = interface chrome and data.** Use it for controls, tiles, charts, and dropdown backgrounds.
3. **Mint and pink = people and status.** These mean online, inbox count, and legend or meeting actions. Never use them for large areas.
4. **Dropdown pills are consistent** everywhere: lavender-100 fill, small text, chevron-down, radius ~8px.
5. **Section titles sit left, controls sit right** on the same baseline.
6. **No dividers between sections.** Use whitespace (32–40px) plus the headings to separate content.
7. **Mix large and small type** sparingly. The two or three large headings give rhythm, and everything else stays at 13–16px.

---

## 6. Interaction Suggestions (not shown, but implied)

- **Hover:** lighten or darken fills by about 4%. Show a pointer on cards, pills, and tiles. Add a subtle white translucent background on sidebar rows.
- **Chart:** the tooltip follows the cursor along the line, with the black dot snapping to data points. Clicking a day-of-week dot highlights it in deeper lavender.
- **Toggles:** a 150–200ms ease slide. The track color transitions between gray and black.
- **Checkbox:** a quick fill-in with a white check mark, and optionally a strikethrough on the task text.
- **Timeline scrubber:** draggable, scrolling the event strip horizontally.
- **Cards:** a slight lift (translateY -2px) with a very soft shadow on hover.

---

## 7. Responsive Direction

- **≥1280px:** the full three-column layout as described.
- **~1024px:** keep the sidebar but collapse it to icon-only. The right rail can drop below the main column.
- **Tablet and mobile:** the sidebar becomes a top bar or bottom tab bar. Stack the quick-access tiles, scroll the courses grid horizontally, and move the todo list and team meeting card into a stacked feed. Keep the black "Support" pill as a sticky or footer action.

---

## 8. Quick-Start CSS Tokens

```css
:root {
  --ink: #000;
  --surface: #fff;
  --lav-500: #b7b3f2;
  --lav-300: #d9d7f8;
  --lav-100: #f3f3fb;
  --mint: #b8f5c6;
  --pink: #fad6d6;
  --gray: #7b7b88;

  --radius-sm: 8px;
  --radius-md: 14px;
  --radius-lg: 20px;
  --radius-full: 999px;

  --font: "Plus Jakarta Sans", "Manrope", "DM Sans", system-ui, sans-serif;
}
```

---
