# Four portals and the Travel Blogger partner programme

## Portals

A member's portal is `members.profile_category`:

| Portal | Value | Earns through |
|---|---|---|
| Traveler (travelled the world, or a local) | `traveler` | Paid consultancy |
| Travel Blogger | `travel_blogger` | Partner programme (below), consultancy |
| Travel Agent | `travel_agent` | Consultancy, enquiries, priority listing |
| Tourism Company | `tourism_company` | Direct bookings/enquiries, CBT listing, priority listing |

Public explainer: `/portals`. Dashboard: "My portal" (everyone) and "Creator Studio" (bloggers).
Register with a portal preselected: `/register?portal=travel_blogger`.

## How money flows (all ZAR)

1. A blogger joins in Creator Studio and gets a code (`join_creator_program`).
2. Links carry `?ref=CODE`. `ReferralCapture` stores the code in the browser for 30 days.
3. Booking buttons for a referred visitor go through `/go/<partner>?ref=CODE`, which calls
   `log_affiliate_click` and forwards to the blogger's own Travelpayouts sub_id link (if an admin
   saved one) or to TravelogueX's normal link.
4. When the visitor becomes a member, `claim_creator_referral` links them to the blogger.
   Joining a group the blogger hosts does the same (`trg_group_join_referral`).
5. Income becomes `affiliate_commissions` rows (pending):
   - Travelpayouts commissions: admin records them monthly (Admin → Blogger Partners).
   - Premium / priority payments by referred members (first 12 months): created automatically.
6. Admin approves → blogger's share goes into their wallet (`consultant_wallets`), notification sent.
   Withdrawals use the existing wallet flow.

## Share

Bookings: the creator gets 80% of the commission and TravelogueX keeps 20%, at every tier
(`creator_booking_share_pct()` in SQL, `BOOKING_SHARE_PCT` in `src/lib/creatorProgram.ts`).

Plans and priority listings bought by referred members: the tier share below.

Tier = highest tier whose reach AND 90-day income minimums are both met
(`creator_tier_info`; the same rules are mirrored in `src/lib/creatorProgram.ts`).

| Tier | Reach | Income (90 days) | Share of plans and listings |
|---|---|---|---|
| Starter | 0 | 0 | 30% |
| Rising | 5K | R1,000 | 40% |
| Pro | 50K | R5,000 | 50% |
| Elite | 250K | R20,000 | 60% |

Reach = admin-verified social followers + 10 per member the blogger brought in.
Co-branding (TravelogueX Partner badge + link in bio) adds 5 points to that share, never above 60%. The share is fixed on each
commission when it is recorded, so later tier changes don't rewrite history.

## Chat and groups

- Partner bloggers host and post in community groups without Premium (`is_active_creator`).
- Other members read groups free and need Premium to post, so active groups drive upgrades,
  and upgrades by a blogger's community pay that blogger.
- Private messaging stays Premium; paid consultancy keeps its 2.5% fee.

## Monthly admin routine

1. Admin → Blogger Partners → verify new follower counts.
2. Travelpayouts → Reports → Performance, last month, group by SubID. Record each blogger's
   confirmed commission (converted to ZAR) with a unique reference like `TP-2026-11-ana`.
3. Approve pending rows (also the automatic Premium/priority ones once the payment is final).

## Database

Migration `supabase/migrations/20261209230000_portals_creator_program.sql`. It is safe to run
once; it drops and recreates two CHECK constraints (profile categories, notification kinds).
