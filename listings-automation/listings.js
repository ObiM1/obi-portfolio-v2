/* ============================================================
   Contact details used on the listing pages.
   Listings themselves now come from listings.json, which the
   "Update listings" GitHub Action refreshes from Rawson every
   hour. You never need to edit listings by hand.

   To add something the robot should NOT remove (for example a
   sold property or a non-Rawson listing), add it to listings.json
   with "manual": true.
   ============================================================ */
window.AGENT = {
  name: "Obi",
  whatsapp: "27764710436",        // digits only, with country code
  phone: "+27650637804",
  phoneAlt: "+27764710436",
  email: "oberon.meyer@rawson.co.za",
  rawson: "https://rawson.co.za/agents/oberon-meyer"
};
