# Chat scroll instability — v41 fix

## Root cause

The screen recording is consistent with several independent sources of motion in the same chat view:

1. The core `render()` function set `#mb.scrollTop = #mb.scrollHeight` after every full-page render. This forced the reader to the bottom whenever a message, read state, or realtime refresh caused a render.
2. The Telegram post-render hook repeated the same forced jump from a 30 ms timer. That could override a user scroll shortly after the DOM was replaced.
3. The post-render hook restarted the whole `#ct` entrance animation on every render, including message updates inside the same conversation. The translation/opacity animation made the chat appear to shake even when its scroll position had not changed.
4. The variable-height virtual list compensated measurement changes only for window-scrolled lists. The chat uses an element scroller (`#mb`), so when a bubble/image changed measured height above the viewport, the visible message could move.
5. The shared polish stylesheet used `content-visibility:auto` with an intrinsic-size estimate on message bubbles. When the browser replaced the estimate with the real row height, it could introduce another layout correction.

## Changes

- Removed both unconditional bottom-scroll resets.
- Added per-conversation scroll snapshots. Returning to an existing conversation restores its prior position; a first visit opens at the latest message. If the reader was already near the bottom, newly appended messages continue to follow the bottom; otherwise the reading position is preserved.
- Added anchor preservation for both element-scrolled and window-scrolled virtual lists. Height changes preserve the first visible row's viewport offset. `setItems()` and `ResizeObserver` now apply adjustments after spacer/content layout is updated.
- Same-route renders no longer replay the page entrance animation. A transition runs only when the route or conversation changes.
- Disabled delayed `content-visibility` intrinsic-size swaps for chat rows.
- Removed the lock and notification icons from the composer. Their management actions remain in **Me → Privacy & Security**.

## Verification

- `node scripts/check-js.mjs`: passed (29 JavaScript modules and 3 inline blocks).
- `node scripts/verify-build.mjs`: passed after rebuilding `dist`.
- E2EE primitive round-trip test: passed.
- Chromium/Playwright variable-height anchor regression: passed; a row above the viewport was increased from 48 px to 150 px and the visible anchor row moved by 0 px.

## Remaining runtime verification

The browser regression covers the virtual-list anchoring algorithm, not a live authenticated session. The final check still needs to be made on the deployed Apple Book instance with a real Supabase session and the same long conversation from the recording.
