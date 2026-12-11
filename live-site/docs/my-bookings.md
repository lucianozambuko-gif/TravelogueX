# My bookings and partner booking tracking

## What members get
- **My bookings** (`/dashboard?section=bookings`, or `/bookings`): add flights, stays, tours,
  tickets, transfers and eSIMs with dates, reference and notes, attach the ticket or confirmation
  (PDF, JPG, PNG or WebP, up to 10 MB) and link it to one of their trips. Only the owner can see a
  booking or open its file (private `booking-files` bucket, one folder per member, files opened
  through one-minute links).
- On their own trip page and AI trip page, the owner sees "Your bookings for this trip".
- **From TravelogueX booking links**: partner sites they opened while signed in, with a
  "Save ticket" button that fills in the partner and type.

## How tracking works
- Signed-in members' Book buttons go through `/go/<partner>`. `log_partner_click` records the click
  and returns an anonymous code (`tx` + 16 hex characters). The visitor is sent to the Travelpayouts
  link with `?sub_id=<code>`. The code holds no name, email or member id.
- A blogger's own sub_id link (Creator Studio) still wins when the visitor came through a blogger.
- Booking.com stay links are logged without a code (they are not Travelpayouts links).
- `partner-bookings-sync` reads Travelpayouts' booking statistics API and copies each booking's state
  (in progress / confirmed / cancelled), date and price onto the matching click. It runs when a member
  opens My bookings, at most once every 15 minutes for the whole site.

## Setup (in this order)
1. Run `supabase/migrations/20261211130000_my_bookings_partner_tracking.sql` (adds tables, the private
   bucket and policies; changes nothing existing).
2. Deploy the site (Vercel does this on merge).
3. For booking states: in Travelpayouts, copy Profile > API token, then add it as the Supabase Edge
   Function secret `TRAVELPAYOUTS_API_TOKEN` and deploy the function:
   `supabase functions deploy partner-bookings-sync`.
   Without the token, members still see their clicks, just without a booking state.
