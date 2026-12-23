# Prompt cookbook

Start with the closest request. Replace bracketed text with a file, goal or decision. Paste the prompt into a host that has loaded FigtoBlox UI. A host without a live connector can prepare a handoff and list the remaining checks. Keep the [project records](../records.md) with your project.

## 1 · Start from an idea · W1–W4

> My game is [one sentence]. Players need to [action] on [devices]. Read [brief or GDD]. Ask what I want it to look like if I haven't supplied a reference. If I have no style in mind, show two or three small examples of the same action. Give me a one-page brief, prioritized screens, success, failure and return routes, and questions that affect the design. Stop before final colors or components.

Expect a goal you can test, a list of assumptions and an opportunity to pick a style. A screenshot or a few words is enough.

## 2 · Audit a reference · W3

> Study [reference] alongside [current UI]. Measure the reading order, shape language, spacing, type, lighting and safe margins. Identify the three differences that matter most for [action]. Separate measured facts from estimates and suggest original replacement art. Return an annotated comparison and stop. Leave files unchanged.

Expect each observation to name a visible detail and its effect on a player.

## 3 · Generate alternatives · W4–W6

> Use [chosen mood]. Sketch the main path and recovery in grayscale. Render three layout images with the same player, 24 items, Reef Blade selected, ATK 18 to 24, SPD 12 to 10, Equip and Back. Compare a portrait-led layout, a grid and a world-space bench. Explain the eye path, mobile compromise, art cost and export risk for each. Wait for my choice.

Expect three compositions. If rendering is unavailable, ask for labeled sketches and image briefs. Keep the choice open.

## 4 · Choose a hybrid · W6–W7

> I choose [layout] with [detail] from [alternative] because [reason]. Keep [constraint] and drop [detail]. Save the decision and derive only the foundation roles, button, item and panel in [target]. Show the source and one bound specimen at full size and thumbnail. Stop for review.

Expect a decision ID, reusable parts and a list of compromises. A preference for a mood alone leaves the layout open.

## 5 · Continue an approved file · W7–W8

> Continue [file and frame] using [decision ID]. Confirm the exact document, inspect existing variables and instances, and build one editable [screen] from those parts. Reuse the existing page map. Compare the result to the approved reference at source size and 25%. Report what changed. Stop before expanding to devices.

Expect a screen ID, component links, a side-by-side check and any mismatches. Keep unrelated frames intact.

## 6 · Revise one component · W7–W8

> In [file], fix only [component and state]. The issue is [observed impact]. Check which instances inherit the change. Preserve overrides, focus, text and interaction targets. Show before and after with the longest label and one small viewport. Stop after retesting this component.

Expect a scoped diff, affected uses, a rollback method and evidence of the retest.

## 7 · Prototype and test · W8–W9

> Adapt [approved screen] for desktop, phone landscape and portrait, tablet and TV. Keep linked scenes together. Wire open, filters, scroll, select, lock, confirm, cancel, reject, retry, success and Back. Label simulated responses. Check focus and scroll after dismissal. Switch input without resizing. Read back reactions and play the path in Present. Report browser, Figma and device evidence separately. Stop before export.

For an existing dialog family, try this [overlay polish pass](../figma/overlays.md).

> Compare Shop, Settings and Equip in Hi-Fi and Prototype. Match the Close master, hit area and corner inset. Reuse the header gradient, backdrop and shadow styles. Fade in and out on every route, including errors and results. Keep the source screen visible. Test X from each opener, rapid reopen and reduced motion. Show before and after. Report which paths you actually played. Stop before export.

Expect a playable starting point, a route matrix and findings with severity and retest status.

## 8 · Preview and deliver · W10

> Inspect [exact file and node] and preview its editable blueprint. List missing art, raster boundaries, native buttons, fonts, scroll and motion warnings. Stop before sending or uploading.

When the test destination has been chosen, use a separate delivery request.

> Import [reviewed node] into [test place and receiver] using merge, with image uploads off. Check the receipt and tree. Compare captures at the same size. Exercise controls in Play, add a harmless developer marker, reimport once and confirm the marker survives. Remove the test marker. Report remaining runtime work and stop before publishing.

Expect separate preview, receipt, hierarchy, visual and Play evidence. Follow the [connection guide](../roblox/connection.md). A queued transfer is still pending.

## 9 · Resume a handoff · W1–W10

> Read [brief], [decision log], [screen list] and [last verification]. Summarize the last approved choice and first unfinished check. Revalidate any live target. Continue only [task]. Keep earlier alternatives and unverified items intact. Update the evidence and stop at [boundary].

Expect the new artifact, tested scope and next open decision. Reuse recorded decisions unless a constraint has changed.
