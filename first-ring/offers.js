/* First Ring go-live config.
   Edit only the values below. Leave "" or priceUsd 0 to keep that
   button, price, or email off the page. refundText is the public
   refund sentence. */
var FIRST_RING_OFFERS = {
  contactEmail: "",
  refundText: "Refund terms are confirmed in writing before you pay.",
  audit: {
    name: "Front-Desk Missed-Call Audit",
    priceUsd: 0,
    checkoutUrl: ""
  },
  voice: { checkoutUrl: "" },
  reviews: { checkoutUrl: "" },
  bundle: { checkoutUrl: "" }
};

if (typeof window !== "undefined") window.FIRST_RING_OFFERS = FIRST_RING_OFFERS;
if (typeof module !== "undefined" && module.exports) module.exports = FIRST_RING_OFFERS;
