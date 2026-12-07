# Ship it?

A ten-minute browser game for a lecture on ethics in e-commerce: twelve months, twelve proposals, "Ship it" or "Bin it". It is a static page that stores nothing and sends nothing.

- **Run locally:** open `index.html`. If a browser blocks local scripts, run `python3 -m http.server` here and open http://localhost:8000.
- **Deploy:** push to GitHub, then Settings > Pages > Deploy from a branch > `main`, `/ (root)`.
- **Edit the deck:** all text and numbers are in `js/content.js`. After changing a number, run `node tools/check.js`; it must print "All checks passed."
- **URL switches:** `?sting=0` removes the cookie banner and the reveal, `?reasons=0` removes the "Why?" step, `#review` opens the review page, `#review-7` opens it at card 7. `stingEnabled` and `reasonsEnabled` in `js/content.js` do the same for everyone.

## Choices the spec left open
- "Play again" goes straight to January. "One more thing" opens in place on the results screen.
- Enter and Space have no shortcut on the results and review screens, so that Space still scrolls. Tab reaches every button.
- Taps within a quarter of a second of a screen change are ignored, so a double tap cannot decide the next card.
- Device and browser names in the reveal (such as "iPhone") are detected values, so they sit in `js/ui.js`.
- With `?sting=0`, "About this game" still mentions the cookie banner, because that text in `js/content.js` is fixed.

**Later:** a printable debrief sheet, and a QR code for the projector.
