# ScopeCheck UI redesign plan

Implementation note — the first iteration uses a split hero with a layered 3D checkmark. The four-step walkthrough follows below. Tall desktop screens use sticky scroll transitions and smaller screens use manual controls. Native scrolling keeps touch and keyboard behavior intact. The original storyboard follows for reference.

## Reference review

[Active Theory](https://activetheory.net/) pairs a reflective rotating symbol with narrow trails of light, sparse particles and a small floating navigation capsule. Scrolling changes the viewing angle while the navigation stays legible. Borrow the single focal point and depth. Keep a visible product headline and immediate actions.

[Lusion](https://lusion.co/) places concise type and small controls above a broad rounded stage. Glossy cobalt, white and black shapes shift as the stage moves beneath the header. Borrow the scale, contrast and transition from wide shot to detail. Skip the numerical preloader, sound and studio reel. Create original geometry and copy.

## First screen

Keep graphite (#101114), soft white (#ededed), cobalt (#356bff) and a warm amber accent reserved for changes. Use the existing Inter face for headings, prices and metrics. Reserve mono for short technical labels. Use one calm light source, beveled edges and a subtle contact shadow. No dot lattice or decorative grid.

- Header — ScopeCheck at left, Workflow and Pricing anchors, Contact, Sign in and one **Try free demo account** action. Reuse the existing demo handler. At narrow widths move secondary links into a keyboard-accessible menu and keep a single demo entry.
- Headline — **Know what changed.**
- Supporting line — **Turn client messages into a checklist. Lock the scope. Track every extra request.**
- Actions — **Register free** links to /signup. **Sign in** links to /login. Both work immediately, even before 3D loads.
- Desktop layout — 12-column grid with generous margins. Place the title and actions in a short horizontal band above a wide, rounded 3D stage occupying about half the viewport. On phones stack headline, actions and a portrait crop. Keep both actions above the fold.

## Motion storyboard

Use one fictional project throughout. Render labels as accessible HTML synchronized with the geometry. No customer data or provider calls.

| Moment | Visual and interaction | Meaning |
| --- | --- | --- |
| First paint | Show a complete static composition. Three floating graphite strips carry fragments of “Need a homepage, login and contact form.” A blue check catches light. | Show the input immediately. No count, progress bar, forced wait or intro gate. |
| Draft | The strips rotate gently into alignment and become three readable rows. The first interaction starts a short 600 ms settling motion. | Three deliverables emerge from one message. |
| Lock | As the visitor scrolls, a cobalt frame closes around the three rows. A small lock clicks into place. | The agreed baseline stays intact. |
| Change | “Add dark mode” arrives on a separate amber strip outside the frame. Show “+4 h” and keep the first three rows still. | Extra work is easy to spot. |
| Delivery | The camera settles front-on. The same rows become a workspace preview showing three done and one open, 75% readiness. | Show exactly how progress and added work relate. |

Use a short sticky scene on desktop with direct Draft, Lock, Change and Delivery controls. Reverse cleanly on scroll up. A click or keyboard selection jumps to the corresponding scene. Never intercept wheel or keyboard navigation. Use a maximum four-degree pointer tilt on fine pointers. Touch uses native scrolling and simple step changes. End motion at rest.

## Remaining landing page

1. Let the final frame become the interactive workflow preview in landing-showcase.tsx. Offer a before/after comparison and a sample sign-off view. Avoid repeating the same explanation in feature tiles.
2. Compare Free and Pro in aligned columns. Show three projects and five successful AI drafts for Free, and ₹99 with templates, change approvals and exports for Pro. Keep checkout availability accurate. Use Register free and Sign in. Remove the landing upgrade dialog entry and all repeated demo links from hero, pricing and footer. Keep authenticated upgrade behavior intact.
3. Replace Common questions with contextual answers. Put AI limits by pricing, browser-local storage beside the preview, and export options by sign-off.
4. Close with **Ready to start?** and Register free / Sign in. Footer contains Privacy, Terms & Conditions, Contact us and [GitHub source](https://github.com/Neha-Bhoir/ScopeCheck).

## Supporting routes

- /contact — “Get in touch” with a mailto link to nbhoir565@gmail.com, copy-email action with success/error feedback and a source link. Use General, Feedback and Report a bug as preset subjects. No invented phone number, street address or response promise.
- /terms — draft plain-language sections on accounts, acceptable use, user content, AI review, local storage and backups, plan availability, account deletion and contact. Check consistency with /privacy and actual checkout status. Review wording before publication.
- Share a compact header and footer across public pages. Include Privacy and Terms links on signup. Keep sign-in, registration and recovery forms fast and distraction-free.

## Dashboard polish

Carry the typography, cobalt focus ring and surface treatment through Projects, Templates, Changes, Analytics and Settings. Keep the sidebar, account plan, notification bell and primary action stationary. Show project health, delivery date and progress in consistent positions. Reuse the amber treatment for additional work with a text label. Keep open, dropped and missed states distinct without relying on color. Use 140–200 ms transitions for selection and dialogs. Preserve the mobile bottom bar, safe areas, account permissions, storage and existing workflows. Keep WebGL confined to the landing page.

## Build order and acceptance

1. Replace the landing structure in src/app/page.tsx. Scope new styles to the public shell. Build the static hero and responsive navigation first. Test the single demo action, anchors, registration and login links.
2. Replace the lattice in src/components/landing-motion.tsx with one lazy Three.js scene. Coordinate GSAP ScrollTrigger and the preview through one progress value. Retain Lenis only where it preserves native anchor and focus behavior. Dispose of resources on route change. Test scene mapping and sample totals with Vitest.
3. Add contact, terms, public footer and pricing. Verify mailto, clipboard fallback, GitHub URL, privacy and deep links. Then polish the dashboard separately so workspace regressions are easy to isolate.
4. Test 320, 390, 768 and 1440 px widths, keyboard navigation, zoom, touch, back navigation and installed standalone mode. Under reduced motion or missing WebGL use the static preview with direct controls. Pause offscreen and hidden tabs. Cap pixel ratio at 1.5 and reduce effects on slow devices. Target LCP below 2.5 s and CLS below 0.1. Measure before claiming success.
5. Run npm test, npm run build and git diff --check. Review console errors, repeated navigation, Free and demo flows, mobile scrolling and first paint on a throttled connection. Update README and CHANGELOG when the implementation ships.
