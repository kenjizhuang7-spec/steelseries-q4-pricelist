// Where the live prices come from.
// Set sheetId to read a Google Sheet each time someone opens the site.
// While it is empty, the site shows the saved prices in fallback.js.
// Anyone can read this file, so only use a sheet that is safe to share in full.
// Rows whose PROMO_FLAG_COLUMN says PROMO_FLAG are shown; everything else is ignored.
window.CONFIG = {
  sheetId: "",
  sheetName: "SS Dealer PL - Select ",   // tab name, including its trailing space
  promoFlagColumn: "A",                  // "Anouncement" column
  promoFlag: "Q4 PROMO",
  columns: {                             // sheet column letters
    pn: "B", status: "C", code: "D", std: "E", srp: "F", msrp: "K", offer: "L"
  },
  title: "Q4 Promotion pricelist",
  source: "SS-MT Q4 Promo – Select dealer list"
};
