# My Garden Builder — V1 QA Checklist

## Build-first preview gates
- [ ] On a fresh phone-sized browser, start with dimensions without creating an account or providing a birthday.
- [ ] Enter and confirm a usable outdoor space. A scaled layout appears before any crops are selected.
- [ ] Reload on the same browser. The guest draft remains on this device and cannot be seen in a separate browser profile.
- [ ] Skip or deny camera access and finish using manual dimensions.
- [ ] With a non-sensitive photo, confirm the usable boundary and mark an obstacle. Compare with the manual layout: no planned feature should overlap the marked obstacle or fall outside the confirmed area.
- [ ] Change an upstream dimension, review the revised layout, and regenerate the materials. Old quantities must not appear as current.
- [ ] A single one-course 5 × 5 ft raised bed needs four 8 ft stock boards for four continuous sides.
- [ ] A 4 × 8 ft bed filled 12 in deep reports 32 cu ft of total fill; changing bag sizes updates the bag count.
- [ ] Print or save the layout and checklist as a PDF; verify the layout, quantities, and cuts are legible without navigation or account controls.
- [ ] In a staging environment, sign up with a dedicated adult test account by choosing cloud sync. Save the guest plan, sign into the same account in an independent browser profile, and confirm the same dimensions and materials load. Check account isolation with a second dedicated test account.
- [ ] Verify an under-18 test registration is rejected, and that the feed stays unavailable to signed-out visitors.
- [ ] Before enabling broad promotion of the feed, verify the entire build-first flow on physical iOS Safari and Android Chrome, including capture/picker behavior and cross-device sync.
- [ ] Check the deployment's health endpoint. Test online plant lookup and AI photo analysis only with their respective server-side keys configured; manual planning must remain usable with either service unavailable.

## Fresh start
- [ ] App loads without console-breaking errors
- [ ] The optional onboarding tour does not block guest planning on a fresh browser profile
- [ ] Onboarding Skip works
- [ ] Onboarding Next/Back works
- [ ] Keyboard focus remains inside onboarding
- [ ] Settings → How to Use reopens onboarding

## Account and feedback
- [ ] Confirm the welcome tutorial is optional, can be dismissed on the first visit, and can be reopened without signing in.
- [ ] Follow the tutorial into the designer, through a local save, and into the printable materials list.
- [ ] With a disposable adult account, change the display name twice. Ensure the feed and settings show the new name but the sign-in email stays the same.
- [ ] Confirm the signup name and submitting the current name do not count. The third change in a rolling 12 months must be blocked by the database, even from another browser.
- [ ] Confirm unrelated profile edits still work after the rename quota is reached and that the app explains when the next change is available.
- [ ] Send a test suggestion from an adult account, verify it is visible to the owner in `public.garden_suggestions`, and verify it is unavailable to visitors and other accounts.
- [ ] Confirm a guest can find the suggestion box but is asked to sign in before submitting. Verify duplicate retries don't create duplicate rows.

## Garden Builder
- [ ] Step 1 saves space type, dimensions, units, and surface
- [ ] Step 2 saves system, sunlight, zone, location, and frost dates
- [ ] Location denied shows a recoverable message
- [ ] Step 3 saves garden features
- [ ] Step 4 crop search and categories work
- [ ] Step 5 generates layout and seasonal planting plan
- [ ] Step 6 shows materials and quantities; Continue opens Step 7 with the build or indoor setup instructions
- [ ] Use only the keyboard for each Continue/Generate action. Confirm focus moves to the new step heading and that the heading is onscreen. Repeat with reduced motion enabled.
- [ ] Editing upstream steps invalidates stale generated results
- [ ] Regenerating an active design returns it to plan-ready state

## Garden activation
- [ ] Completed plan can be activated
- [ ] Active state persists after reload
- [ ] Rebuilt design requires reactivation

## Plants
- [ ] Perenual results load online
- [ ] Cached plant results appear when offline after prior use
- [ ] Add plant works
- [ ] Remove plant works
- [ ] Plant start method/date saves
- [ ] Growth-stage automatic estimate works
- [ ] Manual growth-stage override persists
- [ ] Returning to Automatic works

## Calendar / planting
- [ ] Seasonal planting events appear once, with no duplicates
- [ ] Start Indoors / Direct Sow / Transplant actions create or update one tracked crop
- [ ] Completed planting action remains tracked after reload
- [ ] Automatic watering events appear
- [ ] Harvest events appear

## Harvests / Journal
- [ ] Harvest can be recorded
- [ ] Repeat harvest works
- [ ] Final harvest changes plant to Harvested
- [ ] Final harvest stops future watering reminders
- [ ] Harvest creates Journal history
- [ ] Journal manual entry works
- [ ] Journal deletion works

## Weather / local climate
- [ ] Weather loads with permission
- [ ] Refresh works
- [ ] Cached weather displays offline after a successful online load
- [ ] Climate zone/frost data persists
- [ ] Manual zone/frost editing works

## Settings
- [ ] Settings button opens panel
- [ ] Supplies button remains positioned below Settings
- [ ] Dark Mode works
- [ ] Dark Mode persists after reload
- [ ] Settings traps keyboard focus
- [ ] Escape closes Settings
- [ ] Focus returns to Settings button after close
- [ ] Privacy opens
- [ ] Terms opens
- [ ] Reset requires confirmation
- [ ] Reset clears garden data

## PWA
- [ ] `npm run build` succeeds
- [ ] `npm run preview` loads
- [ ] Manifest detected by browser dev tools
- [ ] Service worker active in production preview
- [ ] Install App works where browser prompt is supported
- [ ] iPhone instructions are shown where automatic prompt is unavailable
- [ ] Installed app launches in standalone mode
- [ ] After one successful online load, app launches/reloads offline

## Responsive / device
- [ ] 320px width
- [ ] 375–430px phone width
- [ ] tablet width
- [ ] desktop width
- [ ] portrait
- [ ] landscape
- [ ] touch controls are comfortable
- [ ] no horizontal page overflow
- [ ] iPhone form controls do not trigger unwanted browser zoom

## Accessibility
- [ ] Tab through primary interactive controls
- [ ] Skip to main content works
- [ ] Focus ring is visible
- [ ] Icon-only buttons have accessible names
- [ ] Reduced Motion disables nonessential animation
- [ ] Light-mode contrast is readable
- [ ] Dark-mode contrast is readable

## Production
- [ ] Deep-link reload works on every route
- [ ] Perenual environment variable configured on host
- [ ] No secret `.env` committed
- [ ] HTTPS active
- [ ] Privacy and Terms reviewed for the intended public release
