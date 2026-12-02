# ABVXsite operations

This guide owns runtime/feed behavior, diagnostics, measurement, and code navigation. Content format belongs in [content-workflow.md](content-workflow.md); release steps belong in [editorial-seo-checklist.md](editorial-seo-checklist.md).

## Repository map

| Path | Responsibility |
| --- | --- |
| `src/app/` | App Router pages, sitemap, robots, global identity, and analytics script |
| `src/components/` | Catalogue/detail UI, writing cards, YouTube embeds, and link event classes |
| `src/content/` | Types, loaders, relationship helpers, legacy fallbacks, and service-page definitions |
| `src/lib/` | SEO/JSON-LD, feed parsing, allowed hosts, and compatibility helpers |
| `content/` | Editable public records and configuration |
| `public/media/`, `public/og/` | Public assets and social previews |
| `scripts/`, `test/` | Generators, validation, smoke checks, and behavior tests |
| `.github/workflows/` | CI, proposal review, read-only observation, and bounded ecosystem sync |
| `cortex-abv/` | Public adapter contracts and an auditable static runtime snapshot |

Global identity metadata is in `src/app/layout.tsx`; shared schema and metadata builders are in `src/lib/seo.ts`. Sitemap entries are built in `src/lib/sitemap.ts` and served by `src/app/sitemap.xml/route.ts`; robots remains `src/app/robots.ts`. The sitemap serializer emits protocol fields before hreflang extensions and escapes XML values. Robots advertises `https://abvx.xyz/sitemap.xml?v=2`, the URL successfully processed by Search Console. The query parameter does not select a frozen snapshot: this force-dynamic route reads the live Writing and catalogue sources on each request, so new public publications enter the same feed without changing its URL. Google controls refetch and indexing timing. `next.config.ts` owns redirects and the security policy. Do not change slugs or redirect targets to solve a copy-only task.

## Writing sources

`src/app/writing/page.tsx` combines current native runtime sources with retained external discovery metadata, using immutable first-addition chronology. Managed records and tombstones override the bundled baseline:

| Source | Feed/configuration | Display |
| --- | --- | --- |
| ABVX | Current runtime Writing/Working Stories plus unclaimed bundled sources | Local full articles, topic filters, keyword search and public RSS |
| Medium | `https://abvcreative.medium.com/feed` | Article cards linking to the source |
| Substack | `https://abvx.substack.com/feed` | Article cards linking to the source |
| YouTube | `content/youtube.json` | Featured player, compact recent preview, and text-only archive links |

Writing and the three existing homepage publication slots use the same mixed-source list, sorted by immutable `addedAt` (UTC) from the runtime first-addition record or bundled `content/writing-discovery.json`. Each slot can contain any source; labels and links describe their actual destinations. A native video companion opens ABVX, while imported YouTube cards open their automatic ABVX watch page. MN7R is not part of this publication list.

Feed HTTP access retains the existing host allowlists and parsers. The approximately 15-minute `writing-feed-sync.yml` workflow records first additions and refreshes public metadata with `npm run writing:sync`; a manual workflow dispatch is available. It reuses the existing `ECOSYSTEM_SYNC_TOKEN`, commits only the discovery registry and its two generated machine indexes, and triggers the normal deployment. GitHub schedule delays and deployment time mean this is not an exact delivery deadline. No change means no commit/deployment. Source failures preserve stored items, including videos that leave YouTube's 15-entry feed.

The same sync checks new YouTube records and a rotating batch of eight saved video IDs per run. Only a watch-page response explicitly stating that the uploader removed a video or made it private hides it from the mixed feed; network failures, ordinary unavailability and missing RSS entries preserve the previous state. A later verified playable response restores a hidden item without changing its first-added timestamp. The check uses public watch-page metadata, which is not a stable YouTube API; if its format or wording changes, checks fail safely and do not remove items. A complete sweep takes roughly the number of saved videos divided by eight sync intervals, plus scheduler and deployment delays.

An independent [Cloudflare backup clock](writing-sync-backup.md) can dispatch this same workflow when scheduled runs are missing. Its source is inert until separately deployed and explicitly enabled with an approved limited secret; a merged PR alone is not an active backup. It does not introduce another importer or depend on the owner's Mac.

Bundled Native Writing and Working Stories are registered by `npm run writing:register` during prebuild; commit the changed registry with a bundled source edit. Runtime publications update live membership and first-addition state directly, without a Git commit or rebuild. Rebuilds, edits, `updatedAt`, and feed retries never reset `addedAt`. Original publication/upload dates remain separate and continue to supply article/video metadata. Writing cards display the addition date; the article itself retains its original publication date. Same-time additions use original publication time, then URL as a deterministic tie-breaker.

If a feed is unavailable from the GitHub runner, sync retries through the public `/api/writing/feed/<source>` endpoint on ABVX. That endpoint accepts only Medium, Substack and YouTube, exposes public metadata rather than article bodies, and reuses the same fixed URLs, parsers and host allowlists. If both paths fail, keep the saved source. The endpoint is marked `noindex`; it is not a new editorial page or a general URL proxy.

Historical migration uses `addedAtBasis: legacy-source` where the first appearance is unknown; this is a fallback, not recovered evidence. The three October 10 pilot pages use production-ready time `16:06:30Z` (GitHub deployment 6983374035), and the flour case uses `12:17:48Z` (6980593513), marked `production`. New registrations use `observed`: the time they enter the site's committed publication registry, followed by deployment. Do not rewrite historical times on every sync or treat them as source publication dates.

### YouTube policy

- Channel: `UCwivRjryrkmZ3bMHUmNtykg`, [ABV Creative](https://www.youtube.com/@ABV_Creative).
- Cutoff: `publishedAfter` in `content/youtube.json`, initially `2026-10-09T19:52:23Z`.
- Include videos published **strictly after** the cutoff, plus `initialVideoId` (`RsxiDWDj2Rg`) as one pinned test exception. `initialVideo` stores its title, actual publication time, and summary locally. An updated timestamp does not import an older upload.
- The public channel feed provides its latest 15 entries. Subsequent discovered uploads are persisted in the Writing registry. The initial exception is retained from local metadata when absent from the feed, including during feed failure.
- Parsing validates channel, ID, title, and publication time; duplicate, invalid, and future-dated entries are ignored. Invalid cutoff configuration produces no videos. `content:validate` rejects invalid channel/feed URLs, inconsistent IDs, dates, or incomplete pinned metadata before release.
- `src/components/YouTubeEmbed.tsx` validates the watch URL and constructs a `youtube-nocookie.com` iframe. Players are lazy-loaded, responsive, inline on supported mobile browsers, and do not autoplay. They use 16:9 where space permits and a minimum height of 200 px on narrow screens. The featured publication keeps its inline player. Recent videos use the same image/body layout as articles; their preview opens a native modal with a full-size player, which is removed on close to stop playback. Archive rows contain only text and a YouTube link, without previews or players.
- No API key, webhook, paid service, or new dependency is required. Do not widen iframe permissions or allowed hosts for a routine feed change.

If a video is missing, check publication time, the configured cutoff/exception, presence in the latest-15 feed, embed availability, and cache age. Test the real player and 375/390 px layouts when changing embed UI. A displayed thumbnail is not proof of successful playback.

Discovered YouTube videos now receive `/writing/videos/<video-id>` watch pages from the committed registry: main embedded player, complete owner-written feed description when available, actual upload date, self-canonical metadata and VideoObject. They appear in sitemap, content-index and llms.txt. Short descriptions retained before this change use their stored excerpt until a successful source refresh; no transcript or authored analysis is invented. A public, live native authored companion supersedes its automatic watch page only after its publication date has passed **and** it is listed in the generated `content-index.json` companion snapshot. Runtime routes and feeds use that deployed snapshot, so a date crossing alone cannot change a redirect while the static indexes still advertise the automatic page. The existing 15-minute Writing sync regenerates the snapshot and indexes and commits a change for deployment when a scheduled companion becomes eligible; workflow/deployment delays can postpone activation. Until that deployment, the automatic page remains available. After activation, it permanently redirects to the companion and is excluded from the automatic sitemap/index set. Archive/building/private companions do not replace it. Omitted visibility uses the public default; every eligible translated companion remains in the snapshot, feeds and indexes.

The public fallback endpoint sends `no-store`; upstream Writing feed fetches for Substack, Medium and YouTube also bypass the framework data cache. MN7R feed fetches retain their 900-second revalidation cache because Focus and related work/book pages fetch them during rendering. Article/image lookups keep their existing cache. This prevents the fallback API from serving an older cached RSS response to a successful sync. The scheduler may still be late, YouTube may update its feed late, and a new discovery requires a deployment; 15 minutes is a polling cadence, not a delivery guarantee. Diagnostics are available from the existing workflow logs. No API key, transcript scraper, new service or model is introduced.

### Archive and load-more behavior

Writing initially renders one featured item, six recent items and thirty archive rows. **More posts** reveals up to thirty more rows per click. `/writing/archive` is the complete server-rendered archive for older local publications; it remains linked independently of the client interaction. `writing-window.mjs` owns the recent window and `writing-archive.mjs` owns archive selection. Keep retained video route checks distinct from assertions against the bounded recent view.

### Writing keyword search

The compact toolbar search uses `?q=` with the existing `source` filter and searches the complete public feed before windowing. Native articles (including Kitchen Notes and Working Stories) use their full visible body; linked Medium/Substack publications use retained titles/excerpts, and videos use available descriptions. Other site sections, unpublished content, tags and metadata are excluded.

The GET form works without JavaScript. Source links retain the query; Clear search retains the source. Queries are case-insensitive, limited to 200 characters, and require every space-separated term to match. Results retain the feed order and show readable prose context. Search extraction preserves visible identifiers such as `PACKAGE_NAME` and literal code while removing paired Markdown emphasis. Query pages keep the Writing canonical and are noindex/follow.

Search runs on the server without publishing a browser-side corpus or introducing a service. `writing-search.mjs` owns matching, excerpts and filter URLs; `getWritingSearchBodies()` reuses the existing public native/story readers. `test/writing-search.test.mjs` covers the data boundary and behavior. Browser QA checks full-body matches, source/clear interactions, empty results and mobile overflow. After client navigation, wait for exactly one destination canonical: [Next.js streams dynamic metadata separately from visible content](https://nextjs.org/docs/app/getting-started/metadata-and-og-images#streaming-metadata).


## Catalogue addition chronology

The homepage Focus, Systems and Books cards use immutable first-addition times from `content/catalogue-discovery.json`, rather than `updatedAt`, GitHub activity or releases of existing products. For bundled records, `npm run catalogue:register` runs before builds; commit its output with each new public work/book/series record. Runtime records supply their first-addition times from the live snapshot instead. CI rejects uncommitted registration changes. Existing timestamps survive edits, removals, re-additions and repeated builds. Equal-time additions use the existing catalogue rank/title tie-breaker.

The initial migration uses known source publication dates (`legacy-source`); undated legacy entries remain `null` (`legacy-unknown`) and do not compete for latest cards. The four Good Dogs/Jekyll book records use the verified production deployment time of PR26 (`production`, 2026-10-06T14:16:40.000Z). `--bootstrap` is migration-only; ordinary registration always records current UTC once (`observed`). Original content publication/update dates remain unchanged.

## Catalogue media operations

For video-only additions to books, projects, series and existing groups, use [runtime add-video](runtime-catalogue.md#add-a-video-to-a-book-project-series-or-catalogue-group). It resolves the current revision and safely adopts eligible bundled targets. Other managed media edits require accepted full-source updates. [The additive-media handoff](abvx-os-publishing.md#shared-additive-media-route) remains the bundled Git compatibility path. `catalogue-video.mjs` resolves sources from metadata across `content/work/`, `content/books/` and `content/series/`, including declared root series canonicals. Use the dry-run's `sourceFile` rather than assuming a route maps directly to a filename.

`src/lib/media-policy.mjs` supplies the same audio origins to CSP, preflight and QA. Individual book audio attaches its source only after a reader requests playback; its final redirect host must remain allowed. Download availability uses HEAD, including binary links in scoped QA. Project/book/series trailers share the lazy privacy-enhanced player. Routine media additions preserve placement and original publication/addition dates.

Catalogue timing is recorded privately with its own workload/version, exact base/head/merge, selected QA profile, corrections and continuous elapsed time. It is not automatically a native OS publication cycle or Cortex-qualified trial. Retain failed attempts; do not reset timers or infer causal savings from different cards or profiles.

## Footer and shared social links

`src/content/navigation.ts` owns footer navigation and social destinations, including TikTok. `SiteFooter.tsx` renders the shared list and `SocialIcon.tsx` supplies the matching accessible icon. Update the shared destination once instead of adding a second footer-only URL; preserve external-link protections. Profile links are not automatically contact or sales conversions.

## Analytics

The existing Plausible script is loaded by `src/app/layout.tsx`. Existing links carry the official CSS-based event classes; adding tracking does not require converting a server component to a client component.

| Event / dashboard goal | Class | Meaning |
| --- | --- | --- |
| `Book Link Click` | `plausible-event-name=Book+Link+Click` | Retailer, download, or book-site link click from book actions |
| `Contact Click` | `plausible-event-name=Contact+Click` | Explicit email/direct-contact action; not every social-profile link |
| `Collaboration Click` | `plausible-event-name=Collaboration+Click` | Passionfroot or Collabstr offer link click |

These three custom-event goals were configured in the authenticated Plausible dashboard on 2026-10-09. Goal configuration lives outside Git; confirm it in the dashboard when recovering or changing analytics. Existing outbound-link and AMI tracking remain separate.

The shared offers and URLs live in `content/collaborations.json` and are consumed on About and in the footer. Preserve `target="_blank"` and `rel="noopener noreferrer"` for external collaboration links.

Click events measure intent, not completed sales, delivered messages, or booked collaborations. They cannot reconstruct separated historical conversions from older outbound-link totals. Do not send automated QA events to production: intercept analytics requests during local click tests, verify event names/targets, and confirm mobile wrapping.

### Comparison procedure

Use two complete, equal 28-day windows in Europe/Paris time, excluding the current incomplete day. Compare visitors, visits, pageviews, entry pages, referrers, and each goal's unique visitors/events/conversion rate. Use the same filter and goal definitions in both windows.

The first full period after the new goals is **2026-10-10–2026-11-06**; the next is **2026-11-07–2026-12-04**. Missing historical category data is unavailable, not zero. Small samples and owner/test visits limit interpretation; Direct/None does not identify a specific source, and timing alone does not attribute growth to an edit. No recurring review automation is configured by this guide.

Pair Plausible with Search Console impressions, queries, positions, clicks, indexing, and sitemap processing. A valid public sitemap is not proof that Google processed or indexed it successfully.

### Internal traffic exclusion

All browser QA entrypoints use `scripts/qa-browser.mjs`: a context init script sets the official `localStorage.plausible_ignore` flag before the first navigation. Ordinary QA also blocks Plausible scripts and collectors through context routing, including popups. Performance QA explicitly uses only the flag: [Playwright routing disables HTTP caching](https://playwright.dev/docs/api/class-browsercontext#browser-context-route), so request interception would change the measurement. Service workers are disabled in these QA contexts. `npm run qa:analytics` verifies blocked collectors, cache reuse with the flag-only mode, and prompt fixture cleanup when the browser cannot launch; `qa:seo` runs these regressions before the existing route checks. Ordinary visitor tracking is unchanged.

For the owner's browsers, set `localStorage.plausible_ignore=true` on `https://abvx.xyz` using the [official browser exclusion procedure](https://plausible.io/docs/excluding-localstorage), then verify it after reloading. It is per browser profile and origin; clearing storage removes it. Plausible Shields can also block the current owner connection, but an IP rule must be reviewed after a network/VPN change and affects other visitors sharing that public IP. Do not exclude a whole country or delete historical data. Exclusions act prospectively; historical owner traffic cannot be reliably subtracted.

### Post-publication search checkpoints

Use the existing Codex heartbeat scheduler and authenticated Search Console browser (or a separately authorized read-only GSC donor). Do not build a Google client or add OAuth scopes merely to run these checks. One daily run discovers new local source pages from the **deployed** content index and handles due 7/14/28-day checkpoints. External Medium/Substack URLs and automatic YouTube watch pages are excluded. The journal and evidence stay under ignored `exports/publication-followup/`, outside public discovery and Git.

```sh
# First enrollment: explicitly choose how far back to include recent publications.
npm run content:follow-up -- sync --live --since 2026-10-10
# Subsequent discovery preserves the first anchor across edits and redeployments.
npm run content:follow-up -- sync --live
npm run content:follow-up -- due --limit 10
npm run content:follow-up -- record --url https://abvx.xyz/writing/example --day 7 --observation /private/path/observation.json
```

The first sync requires an explicit `--since` baseline and fails before fetching or writing if it is omitted; later syncs reuse the existing ledger without requiring that option. Initial recent pages use their declared publication date and retain `source-published-date` provenance. Future new URLs use the first date observed in the deployed index, so daily discovery may lag deployment by one day; this is not an exact deployment timestamp. Already-seen old URLs are not newly enrolled when edited. Unknown legacy dates are not invented. Checkpoint results are immutable; failed/pending attempts remain recorded and due. The bounded queue puts unattempted checkpoints first, then retries the least recently attempted ones, with due date and URL as tie-breakers. Pending early URLs therefore cannot monopolize every daily batch. Due dates and observation eligibility use the Europe/Paris calendar, including daylight saving changes. Missed checkpoints retain their original due date and actual observation timestamp, never an invented historical observation.

Each observation JSON requires `status` (`observed`, `access_failed`, or `data_pending`), `discovered` and `indexed` (boolean or null), `lastCrawlAt`, `dataThrough`, `firstImpressionDate` (date/timestamp or null), `impressions` and `clicks` (non-negative integer or null), and nonempty `evidence` strings describing the exact source, page filter and period. Record the URL Inspection discovery state, last crawl and Google-selected canonical; inspect Web performance with an **exact canonical page** filter from the anchor through the checkpoint due date. Retain that requested window and actual data cutoff in evidence. Do not infer the first impression date from a positive total; read daily data or retain null. The checkpoint stays pending until index status and impression data through its due date are available. Unknown/access-failed values remain null, never zero.

Domain-property totals include subdomains and are not the main site's totals. Sitemap monitoring is separate: only Search Console's successful processing status proves receipt/processing, and it still does not prove indexing. A submission confirmation alone is pending. The heartbeat should notify only a meaningful change, checkpoint outcome or actionable access/failure condition; unchanged sitemap processing and runs with no due work remain quiet.

## Recovery and availability

Use the [runtime recovery contract](runtime-recovery.md) for independent cloud copies, restore verification, freshness, incident notifications and credential boundaries. Private operator schedules and receipts are not repository-installed services.

## Verification and access diagnostics

Use the [release checklist](editorial-seo-checklist.md) for the complete gate. Additional targeted checks include `smoke:shell`, `qa:visual`, `qa:csp`, `qa:perf`, `feeds:check`, and `media:review`; inspect each script's options and requirements before running it. Avoid unrelated broad checks for documentation-only changes.

When dependency installation or audit fails, fix and commit the consistent `package.json`/`package-lock.json` pair before opening a PR. Never bypass the audit gate or replace `npm ci` with a mutable install in CI.

For Vercel access failures, distinguish provider/network failure, expired authentication, and protected Preview access. Use existing authorized CLI/connector access or an authenticated browser; do not weaken security or certificate validation. GitHub deployment status can corroborate the deployed SHA, but verify the canonical public route before claiming content is live.

Core site rendering requires no CMS credentials or YouTube API key. Optional site verification overrides are `GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION`; project-copy automation secrets belong only to its approved workflow. Preserve the [CortexABV boundary](../cortex-abv/README.md) and the separate [ecosystem sync allowlist](ecosystem-sync.md).

References: [Plausible custom events](https://plausible.io/docs/custom-event-goals), [outbound tracking](https://plausible.io/docs/outbound-link-click-tracking), [YouTube player parameters](https://developers.google.com/youtube/player_parameters), [Google AI features](https://developers.google.com/search/docs/appearance/ai-features).

Native video companions retain every eligible translation in the release index. Permanent watch redirects use `videoRedirects`, chosen from immutable first-addition chronology; registering a later translation or editing its date does not replace the primary. SEO QA uses deployed companion eligibility. See [the native release rules](abvx-os-publishing.md#stable-native-video-release).

### Catalogue read performance

`groupCatalogueSources` parses each merged source once per request to classify visible books, projects, series and sections. It preserves source bytes, ordering and the existing visibility policy; it introduces no cross-request cache. Live store membership and tombstones remain authoritative. Benchmark grouping separately from provider latency and browser load: CPU improvements are not page-load or Core Web Vitals results. Measure current snapshot size/history before considering storage segmentation; preserve conditional writes, revision history and withdrawal behavior.

## Public RSS subscriptions

| Feed | Public URL |
| --- | --- |
| All native Writing and Working Stories | [/rss/writing.xml](https://abvx.xyz/rss/writing.xml) |
| Psychology | [/rss/writing/psychology.xml](https://abvx.xyz/rss/writing/psychology.xml) |
| Kitchen Notes | [/rss/writing/kitchen-notes.xml](https://abvx.xyz/rss/writing/kitchen-notes.xml) |
| AI & Technology | [/rss/writing/ai-technology.xml](https://abvx.xyz/rss/writing/ai-technology.xml) |
| Business & Work | [/rss/writing/business-work.xml](https://abvx.xyz/rss/writing/business-work.xml) |
| Other | [/rss/writing/other.xml](https://abvx.xyz/rss/writing/other.xml) |
| Books | [/rss/books.xml](https://abvx.xyz/rss/books.xml) |
| Projects (Systems catalogue) | [/rss/projects.xml](https://abvx.xyz/rss/projects.xml) |

Subscribe using these URLs in an RSS reader. The public output is RSS 2.0 XML with `content:encoded` full HTML and Media RSS image metadata. This is distinct from the fixed-source JSON fallback at `/api/writing/feed/<source>`.

`/rss/writing.xml` includes native public ABVX articles and Working Stories, with full bodies and illustrations, plus Kitchen Notes recipe yield, timing, ingredient quantities, method and variations when present. Topic feeds use the existing navigation taxonomy: `/rss/writing/{psychology,kitchen-notes,ai-technology,business-work,other}.xml`. Articles assigned multiple navigation topics appear in each matching feed, once in the combined feed. External Medium/Substack archives retain their own feeds.

`/rss/books.xml` and `/rss/projects.xml` expose the public Books and Systems/Projects catalogues, including full card descriptions and covers. Existing canonical URLs are stable GUIDs. Undated entries omit pubDate; edits never reset publication dates. All feeds read the current public index and runtime sources on request with no-store responses, so withdrawals and runtime publications need no rebuild. Private, draft and future entries are excluded. Runtime storage failures propagate instead of falling back to a stale archive.

RSS links are visible on Writing, its selected ABVX topic, Kitchen Notes, Working Stories, Books and Projects. HTML alternate links advertise all eight feeds. Feed HTML uses the same Markdown block/inline grammar and illustration anchors as article pages, absolute links and ordinary image URLs. `src/lib/rss.mjs` owns the feed directory and XML; `public-rss.ts` selects current public records, and `feed-markdown.mjs` shares `markdown-blocks.mjs` with article rendering. `RssLink.tsx` supplies the visible subscription links. No tracking, external scraping or new dependency is needed. Run `node --test test/public-rss.test.mjs test/markdown-content.test.mjs`; verify XML, full text including recipe fields, image loading and topic membership alongside normal release gates.

## Likes, sharing and moderated comments

Eligible native Writing, book, project and collection pages have sharing controls,
including a copyable canonical URL. Images and themes retain their existing styles.
Likes are anonymous aggregate counts per canonical path. No account, name or visitor
identifier is stored with a like. A local browser marker prevents accidental repeats;
this is a reaction counter, not a count of verified unique people.

Comments require a display name and text, without an account. New comments remain
private until approved. Their sender can see their own pending comments in the same
browser session. Other visitors see approved comments only. Rejected comments stay
hidden. The session hash is used only for pending-comment visibility, never likes.

The owner reviews the queue at `/moderation/comments` using the existing private
moderator key. This page is excluded from indexing; the key stays in the current tab
and must never enter source control. Approval/rejection is a manual owner action.
Production uses the existing private Blob store (`comments-v1/`, `likes-v1/`) with
conditional writes. `COMMENTS_ENABLED=1`, `LIKES_ENABLED=1` and the encrypted
`COMMENTS_MODERATOR_TOKEN` enable the services. Missing configuration fails closed.
Same-origin checks, bounded requests and shared per-window rate limits protect writes.
Preview tests must use an isolated store or mocked APIs, never approve real comments.
