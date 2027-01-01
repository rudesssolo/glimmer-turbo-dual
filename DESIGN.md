# Two inks, one print

**Idea.** A two-colour print needs two passes and comes out black only where the inks meet. This model needs two cards and becomes a word only after
both. Blue is always the first card, vermilion always the main card, black is the work of both. Nothing else on the page may use the two colours.
**Picture.** The word GLIMMER as 52 slabs: one slab, one layer. Scrolling tilts the word, opens it and hands the two parts to the two cards. The cut
can be dragged, and the whole page follows it: the word, the memory drawing, the ruler at the side, the poster at the end.
**Palette.** Blue `#1238FF`, vermilion `#FF4A1C`, their overprint `#12101C`, paper `#F4F5F2`. llama.cpp is pencil grey: it is a reference, not a card.
**Type.** "Fifty-Two", a display face drawn for this page: capitals 52 units high, one for each layer. Text in the system sans, commands in the system mono.
**The moment.** Hearing the speed. 62 tokens a second is a low B, 131.9 is the C an octave and a half step above it.
**Motion.** Each movement is a step of the machine: a pass through the layers, a branch that falls, a crane that lifts nothing.

**How it is built.** Plain HTML, CSS and JavaScript: no library, no build step, no request to other sites. `js/stack.js` cuts the letters of
`js/letters.js` into slabs and draws them with WebGL 2; the shade of the sides is a halftone screen. Without WebGL the word is flat, without JavaScript
it is a picture (`word.svg`), and with reduced motion nothing moves by itself.
