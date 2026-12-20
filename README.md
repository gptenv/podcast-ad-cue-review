# Podcast Ad Cue Review

Compare booked podcast ad placements with observed cue records. Flag missing, unbooked, duplicate, shifted, duration-mismatched, creative-mismatched and overlapping placements. Export JSON and CSV evidence.

## Use

Open the [live app](https://podcast-ad-cue-review.pages.dev/). Review up to 100 records locally or import booked and observed CSV files. Columns are \`episode,slot,campaign,start,duration,creative\`, with creative optional. Times are seconds from episode start. Matching uses episode, slot and campaign. Default timing tolerance is two seconds.

Paid batches support up to 1,000 records and 256 KiB of metadata for US$30. Requests send the supplied metadata to the service. The ZIP includes a checksummed LoaF with verified PNGSpeak or gptgif carriers. gptgif has a smaller capacity and oversized reports are rejected before payment.

## API

POST JSON with \`booked\` and \`observed\` arrays to \`/v1/preview\` for free review or \`/v1/pack\` for the x402 challenge. GET \`/payments\` for payment options. Stripe requires the server-side \`STUDIO_STRIPE_SECRET_KEY\` secret. Manual transfers require delivery arrangements.

The MCP endpoint provides cue review, CSV parsing, carrier verification, evidence export and payment options.

A matching cue record does not establish a billable impression, download or actual playback. Review source audio and campaign terms separately. The [IAB podcast buyer-seller checklist](https://www.iab.com/wp-content/uploads/2023/10/IAB_Podcasting_Buyer-Seller_Checklist_2023.pdf) discusses campaign measurement and reconciliation.

## Development

Run \`npm ci\`, \`npm test\` and \`npm run build:pages\`. Deploy \`pages\` with Cloudflare Pages advanced mode. LoaF and visual format code is reused from the [MIT media lab](https://github.com/gptenv/loaf-gptgif-pngspeak-media-lab). Never commit credentials.

MIT licensed.
