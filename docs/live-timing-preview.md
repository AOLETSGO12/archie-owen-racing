# Archie Owen Racing live timing preview

Scope: a separate race centre page using the existing #40 logo and red/white/black helmet palette, with green trim drawn from current repository helmet photographs. No changes to sponsorship, payment links or production publication.

Base: main at 6bd7aea003ee813309bb9d471915fed5db42de0d.

## Sources verified 10 December 2026

- Existing logo: images/logo-40.svg (red #fd0003).
- Helmet colour reference: images/bahrain-garage.jpg and images/bahrain-p1-parc-ferme.jpg. Approximate display colours are not a manufacturer's paint specification.
- Championship-linked timing: https://www.its-live.net/live/f4sac/2026
- Official R5 results board: https://www.its-results.com/f4sac/2026/0f49751d-ac2f-4931-b3ca-1c9f0e05bd81
- ITS custom live feed product: https://www.itschrono.com/en/products/its-monitoring
- Provider documents a dedicated API key/licence for custom data access. No keys are embedded, no paid feed is scraped and no subscription is created.

## Preview and publication

Use the existing manual cloudflare-preview.yml workflow with a preview- alias. Production publication requires Archie's accept after reviewing this exact version.

Session reports must identify source documents and distinguish official classification from calculated statistics. Lap position is shown only when supported by complete data with a documented definition. Never fill missing laps, positions, or feed status with sample data.

## Timetable safeguards

- Source: Saudi F4 Lusail Schedule V1 (organiser PDF), checked 10 December 2026. SHA256 b662b35fc7a8a421db238866669c20130bbba67c74349af63a7d6944fd8cf1f0.
- Original PDF times are interpreted as Asia/Qatar using the timing provider’s explicit timezone label for Rounds 5 and 6 at https://www.its-live.net/live/f4sac/2026.
- The UK timetable subtracts three hours and labels every time column GMT (UTC+0). The dates do not cross midnight during conversion.
- Race time means formation lap start. Published race distance remains 13 laps / 25 minutes; the 30-minute scheduled slot is not relabelled as race duration.
- The user confirmed on 10 December that their earlier discrepancy was a mix-up and requested UK times.

## FP1 report and uncertainty

- Official provisional classification: Archie #40 P2 of 13, 9 laps, best 1:57.794 on lap 5, 0.049 seconds behind Isaac Seah.
- The complete source extraction is retained in docs/race-reports/lusail-r5-fp1-2026-12-10.json. The published page includes all nine Archie records, sector splits, pit markers, UK crossing times, full 13-driver classification, CSV export and browser print.
- The initial elapsed-time entry and pit entries are excluded from the lap-time chart. The full table retains them exactly; a pit-in text cell is never silently replaced with an inferred lap time.
- Historical practice leaderboard rank remains UNKNOWN. Final publication lists deleted laps without decision timestamps, preventing an exact reconstruction. This page must not call the final P2 the position on each lap or treat practice rank as physical race order.
- Individual lap validity is UNKNOWN except lap 5, accepted as the provisional best. CSV retains UNKNOWN instead of defaulting missing flags to true.
- The 1:57.706 ideal is the sum of the best published sectors from different laps; it is explicitly a calculation and not an actual lap.
- New session coverage requires verified source data and a reviewed content update. No automatic capture or report publication is configured in this preview.

The deployed preview initially reached a connection error on the non-www provider host. The provider’s www /2026 route and Round 5 FP1 timing screen /2026/round5/10 were visually verified in the browser on 10 December 2026. The page uses the verified www event selector.

## User-supplied branded dashboard — 10 December 2026

- The user supplied https://archie-owen-live.owen-hq.workers.dev/ as the intended live-timing design and approved that direction. This preview embeds that existing app unchanged in the full-width timing panel; it does not copy or restyle its data feed.
- The app provides actual event/session selectors, timing rows, Archie lap history and charts. The parent review compared the Q1 headline to the official provisional classification: P3, 11 laps, 1:56.991 on lap 7 and +0.161 to the leader. The app's lap-position history has not been independently verified as official historical rank.
- The wrapper clearly labels dashboard clocks as Qatar UTC+3. The three-hour UK conversion is limited to the December Lusail dates, when the UK is on GMT. Historical sessions may fall under a different UK daylight-saving offset.
- The official ITS timing fallback and official results link remain visible. The overlay remains labelled unofficial and timing provisional.
- The Worker source, hosting ownership and backend feed permissions have not been established by this repository change. No Worker configuration, API, credentials, licensing or feed integration is changed or reused.
- Replays, the UK timetable and existing FP1 report content remain unchanged. Production still requires accept after review of this exact new preview.
