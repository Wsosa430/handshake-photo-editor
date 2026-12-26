# A clearer photo editor for Handshake

A prototype by Wellington Sosa for Handshake's "Build Your Take on a Handshake Feature" mission. It isn't an official Handshake page, and every person and number in it is made up.

## The problem

When I added my profile picture, I couldn't work out how to zoom or choose which part went in the circle, the way I can on LinkedIn or Instagram.

A closer look showed that Handshake's editor does have zoom buttons, and you can drag the photo. But nothing on screen says you can drag, you can't see what's being cut off, and you don't see the result anywhere until you save. A feature people miss might as well not be there.

I picked this because your photo affects how you present yourself to recruiters, students and faculty.

## What it does

Click the profile photo to open the editor.

- The whole photo stays visible, with the part outside the circle dimmed
- A "Drag to reposition" hint shows until you move the photo
- Zoom with a slider, buttons, scroll or pinch, and rotate or reset
- "What others see" previews the photo at three sizes as you edit
- It works by keyboard: arrow keys move the photo, + and - zoom
- It has empty, loading and error states, a blurry-photo warning, undo after saving, and a phone layout

**See today's editor** in the bottom bar opens a recreation of the current one, so you can compare them.

## Run it

There's nothing to install or build.

    python3 -m http.server 8000

Then open http://localhost:8000. Run the tests with `npm test` (Node 20 or later).

## How I used AI

I used Claude, in Chrome. I brought the problem and the reason it matters. Claude looked at the real editor with me, wrote the code, the sample illustration and the first draft of this README, and tested it in a browser.

My rules when working with an agent: I review every diff and every push, and I set hard rules it has to follow. On this project those included made-up data only, and nothing published until I'd reviewed it.

**One thing we threw out:** the first version of the idea was "Handshake doesn't let you zoom or crop." Claude tested the live editor and found that it does. We dropped that claim and designed for the real problem, which is that the controls are easy to miss.

## One choice in the code

A crop is saved as four numbers beside the original photo: x, y, zoom and quarter turns. Position is measured in circle widths instead of pixels, so the same four numbers draw correctly in the 240px editor and in a 26px avatar. It also means you can reopen the editor and pick up where you left off, because the original is never cut.

The tradeoff is that every avatar loads the full photo. A real version would have the server make small copies from the same four numbers.

The math is in `crop.js`, with no page code in it, so it can be tested alone. `app.js` handles the screen.

## Assumptions

- Nothing is sent anywhere. Photos you choose stay in your browser and are gone when you reload.
- The inbox and feed preview sizes (40px and 26px) are my estimates.
- The pencil badge on the profile photo is my addition.
- The font is Schibsted Grotesk, an open-source stand-in for Handshake's own. The logo is a placeholder.

## How I'd tell if it works better

Compare the two editors on how many students adjust the photo before saving, and how many come back to change it within a day. The first should go up and the second should go down.
