# SteelSeries Pricelist

A dealer pricelist website for SteelSeries promotions, hosted on GitHub Pages.

## How prices update
The site reads the Google Sheet **SteelSeries Pricelist** each time someone opens it. It checks again when they
come back to the page, and about every 5 minutes while it stays open. To change anything, edit the sheet:

- **Prices** tab: one row per item, with prices, colour, NEW, Hide, EAN and item code.
  The "On website" column says whether the item is showing, and what to fix if it isn't.
- **Products** tab: product names, categories, taglines, sizes, weights and specs.
- **Website feed** tab: the only tab the site reads. It copies the other two by formula, with every cell as text.
  Google leaves cells blank in a column that mixes numbers and text, and part numbers can be either.
  Its headings must stay as they are, because the site finds each column by them.

Products and items show in the same order as the rows. An item whose product isn't on the Products tab shows under "Other".

The sheet must stay shared as "Anyone with the link: Viewer". Anyone with the link can open it, including rows
marked Hide, so keep costs, stock levels and other private numbers out of it.

If the live prices can't be loaded, the site shows the saved copy in `saved.js` and says so.

## Files
- `config.js`: which sheet and tab to read
- `saved.js`: a copy of the sheet, with the date it was taken
- `photos/<part number>.webp`: product photos (an item without one shows "No photo yet")
- `index.html`, `style.css`, `app.js`: the page

After changing a `.js` or `.css` file, change the `?v=` date in `index.html` so browsers pick up the new version.

## Features
- **Search**: model, colour, part no., item code or EAN, in any word order.
- **Dealer prices** switch: turning it off gives a customer view with only PL SRP and Promo SRP,
  on the page, in quotes and in print. It only hides the dealer prices on screen. Anyone with the
  link can switch them back on.
- **Sort**: catalogue order, promo offer low/high, highest dealer margin, biggest saving vs standard PL
  (promo SRP and biggest discount in customer view).
- **Saving vs PL** column: standard PL minus the promo offer.
- **Order builder**: + / − on any item. The order is kept on the device, shows a running total,
  and can be copied as text (for Messenger, Viber or email), shared, or downloaded as CSV.
  With "Dealer prices" off, it becomes a customer quote at the promo SRP.
- **Margin checker**: pick an item and enter a selling price to see profit, margin and markup.
  It warns when the price is below the promo SRP or below cost, works out the price for a
  target margin, and shows a price ladder (10–30% margin, promo SRP, PL SRP).
- **Price-change alert**: each device remembers the prices it last saw. When they differ on a later
  visit, a banner lists what moved (promo offer, promo SRP, standard PL, PL SRP), what was added and
  what left the promotion, with ▲/▼ amounts. Changed items get a badge and a "Changed" filter.
  "Got it, mark as seen" clears it. Dealer-only changes are hidden when "Dealer prices" is off.
- **Print / PDF**: a compact A4 pricelist with EAN codes, grouped by category, with the price date. It follows the
  current view: dealer or customer prices, and any category, search or filter in use.
  On a tablet, choose "Save as PDF" in the print screen to share it.
