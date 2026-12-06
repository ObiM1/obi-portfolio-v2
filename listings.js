/* ============================================================
   YOUR LISTINGS. To add a listing, copy one block, paste it in
   the list below, and change the details. Its page is created
   automatically at listing.html?id=<the id you choose>.

   - id        short, lowercase, no spaces (used in the web address)
   - status    "For sale", "To rent" or "Sold"
   - images    file paths, first one is the cover. Put photos in
               assets/listings/ (example: "assets/listings/house1.jpg")
   - rawson    the exact listing link on rawson.co.za (leave out to use
               your general Rawson profile)
   - sample    delete this line from real listings
   ============================================================ */

window.AGENT = {
  name: "Obi",
  whatsapp: "27650637804",        // digits only, with country code
  phone: "+27650637804",
  phoneAlt: "+27764710436",
  email: "oberon.meyer@rawson.co.za",
  rawson: "https://rawson.co.za/agents/oberon-meyer"
};

window.LISTINGS = [
  {
    id: "sample-family-home",
    sample: true,
    title: "Sample family home in Die Hoewes",
    status: "For sale",
    price: "R 0 000 000",
    suburb: "Die Hoewes",
    city: "Centurion",
    type: "House",
    beds: 3, baths: 2, garages: 2,
    floor: 220, erf: 800,
    ref: "SAMPLE-001",
    description: "This is a sample listing that shows how your listing pages will look. Replace it with a real property by editing listings.js. Write two or three short paragraphs about the home, the neighbourhood and who it suits.",
    features: ["Open-plan living", "Built-in cupboards", "Double garage", "Garden", "Alarm system", "Close to schools"],
    images: [],
    rawson: ""
  }
];
