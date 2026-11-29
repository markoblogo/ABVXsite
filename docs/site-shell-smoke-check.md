# Public shell smoke check

Use this after layout, navigation, metadata, or global styling changes.

## Automated check

Run against a local production build or the public site:

```bash
npm run smoke:shell
npm run smoke:shell -- https://abvx.xyz/
```

The check verifies the primary navigation, ABVX brand mark, homepage positioning, primary actions, footer navigation, and machine-readable index links.

## Visual check

Run the existing desktop and mobile route sweep:

```bash
npm run qa:visual
```

Confirm that the header and footer remain readable, the primary actions are visible, focus states are clear, and no card or media block overlaps at the supported viewports.

## Color themes

The square sun/moon button at the right of the header switches the shared light
and dark palettes. Light is the default, independent of the operating system;
`abvx-theme` stores an explicit choice and synchronizes it between tabs. The
existing nonce allows the theme bootstrap before paint without relaxing CSP.

Paper, ink, linework, surfaces and shadows use palette tokens. Bright badges
keep dark lettering. Images and video retain their original colors; never apply
a page inversion filter. Brand artwork stays on its light backing. Floating
geometry retains its colors and motion, with lower overlay opacity in dark mode;
its effect resamples on theme changes and preserves cleanup and reduced motion.

After a production build, run `node scripts/theme-qa.mjs` (or set `QA_BASE_URL` to
an existing preview). It checks default/saved preference, keyboard activation,
cross-tab sync, unchanged media styles, reduced motion, runtime errors and ten
representative routes at 390/768/1440px. Inspect the screenshots under ignored
`exports/theme` for composition and contrast as well.

Vercel explicitly uses `npm run build -- --webpack`, matching the local theme
acceptance build. The initial Turbopack deployment on Next 16.4.6 served the old
CSS while the updated header and engine fingerprint were already live. Verify
actual served styles and interactions after deployment; a READY status alone
does not prove that the stylesheet matches the reviewed source.
