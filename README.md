# SteelSeries Q4 Promo Pricelist

A dealer pricelist website for the SteelSeries Q4 promotion, hosted on GitHub Pages.

## How prices update
**Live prices are currently off** (`sheetId` in `config.js` is empty), so the site shows the saved prices in `fallback.js`.
With a sheet connected, it works like this:

Prices are read **live from the Google Sheet** "SS-MT Q4 Promo - Select" each time the page opens.
Any row with `Q4 PROMO` in column A (Anouncement) is shown, using:

| Site field      | Sheet column |
|-----------------|--------------|
| Part no.        | B            |
| Status (NEW)    | C            |
| Item code       | D            |
| Standard PL     | E            |
| PL SRP          | F            |
| Q4 Promo SRP    | K            |
| Q4 Promo Offer  | L            |

To change a price, edit the sheet. To add or remove a promo item, add or clear `Q4 PROMO` in column A.
The sheet must stay shared as "Anyone with the link can view" for the site to read it.

If the sheet can't be reached, the site shows the saved copy in `fallback.js`.

## Files
- `config.js`: which sheet, tab and columns to read
- `catalog.js`: product names, specs, sizes, weights, colours and EAN codes (a promo SKU not listed here still shows, under "Other")
- `fallback.js`: the saved prices
- `photos/<part number>.webp`: product photos
- `index.html`, `style.css`, `app.js`: the page

## Features
- **Search**: model, colour, part no., item code or EAN, in any word order.
- **Dealer prices** switch: turning it off gives a customer view with only PL SRP and Q4 Promo SRP,
  on the page, in quotes and in print. It only hides the dealer prices on screen. Anyone with the
  link can switch them back on.
- **Sort**: catalogue order, promo offer low/high, highest dealer margin, biggest saving vs standard PL
  (promo SRP and biggest discount in customer view).
- **Saving vs PL** column: standard PL minus the Q4 promo offer.
- **Order builder**: + / − on any item. The order is kept on the device, shows a running total,
  and can be copied as text (for Messenger, Viber or email), shared, or downloaded as CSV.
  With "Dealer prices" off, it becomes a customer quote at the Q4 promo SRP.
- **Margin checker**: pick an item and enter a selling price to see profit, margin and markup.
  It warns when the price is below the Q4 promo SRP or below cost, works out the price for a
  target margin, and shows a price ladder (10–30% margin, promo SRP, PL SRP).
- **Price-change alert**: each device remembers the prices it last saw. When they differ on a later
  visit, a banner lists what moved (promo offer, promo SRP, standard PL, PL SRP), what was added and
  what left the promotion, with ▲/▼ amounts. Changed items get a badge and a "Changed" filter.
  "Got it, mark as seen" clears it. Dealer-only changes are hidden when "Dealer prices" is off.
- **Print / PDF**: a compact A4 pricelist with EAN codes, grouped by category, with the price date. It follows the
  current view: dealer or customer prices, and any category, search or filter in use.
  On a tablet, choose "Save as PDF" in the print screen to share it.
