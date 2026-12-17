/* Turns offers.js into audit, plan, and email markup.
   No network calls. Empty checkout URLs stay plain text. */
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}

function clean(value) {
  return String(value == null ? "" : value).replace(/[\r\n]/g, "").trim();
}

function httpsUrl(value) {
  var url = clean(value);
  if (!/^https:\/\/[^\s"'<>]+$/.test(url)) return "";
  if (url.length < 12) return "";
  return url;
}

function emailAddress(value) {
  var email = clean(value);
  if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)) return "";
  return email;
}

function priceAmount(value) {
  if (typeof value === "number" && isFinite(value) && value > 0) return value;
  if (typeof value === "string" && /^[0-9]+(\.[0-9]{1,2})?$/.test(value.trim())) {
    var n = Number(value.trim());
    if (n > 0) return n;
  }
  return 0;
}

function formatUsd(n) {
  if (Math.round(n * 100) === Math.round(n) * 100) return "$" + String(Math.round(n));
  return "$" + n.toFixed(2);
}

var DEFAULT_REFUND = "Refund terms are confirmed in writing before you pay.";

function normalize(offers) {
  var src = offers || {};
  var audit = src.audit || {};
  var refundText = clean(src.refundText);
  return {
    contactEmail: emailAddress(src.contactEmail),
    refundText: refundText || DEFAULT_REFUND,
    audit: {
      name: clean(audit.name),
      priceUsd: priceAmount(audit.priceUsd),
      checkoutUrl: httpsUrl(audit.checkoutUrl)
    },
    voice: { checkoutUrl: httpsUrl(src.voice && src.voice.checkoutUrl) },
    reviews: { checkoutUrl: httpsUrl(src.reviews && src.reviews.checkoutUrl) },
    bundle: { checkoutUrl: httpsUrl(src.bundle && src.bundle.checkoutUrl) }
  };
}

function button(href, label) {
  return '<a class="btn" href="' + esc(href) + '" rel="noopener">' + esc(label) + "</a>";
}

function slot(kind, offers) {
  var o = normalize(offers);
  if (kind === "audit-name") return esc(o.audit.name || "Front-Desk Missed-Call Audit");
  if (kind === "audit-price") {
    if (!o.audit.priceUsd) return "";
    return esc(formatUsd(o.audit.priceUsd)) + '<span class="visually-hidden"> US dollars</span>';
  }
  if (kind === "audit") {
    if (!o.audit.checkoutUrl) return "Audit opens soon";
    return button(o.audit.checkoutUrl, "Book the audit");
  }
  if (kind === "voice") {
    if (!o.voice.checkoutUrl) return "Voice opens soon";
    return button(o.voice.checkoutUrl, "Continue to Voice checkout");
  }
  if (kind === "reviews") {
    if (!o.reviews.checkoutUrl) return "Reviews opens soon";
    return button(o.reviews.checkoutUrl, "Continue to Reviews checkout");
  }
  if (kind === "bundle") {
    if (!o.bundle.checkoutUrl) return "Bundle opens soon";
    return button(o.bundle.checkoutUrl, "Continue to Bundle checkout");
  }
  if (kind === "contact") {
    if (!o.contactEmail) return "Email opens soon";
    return '<a href="mailto:' + esc(o.contactEmail) + '">Email ' + esc(o.contactEmail) + "</a>";
  }
  if (kind === "refund") return esc(o.refundText);
  return "";
}

function render(html, offers) {
  var src = String(html == null ? "" : html);
  return src.replace(
    /<([a-zA-Z][\w:-]*)(\s[^>]*?\bdata-offer="([a-z0-9-]+)"[^>]*)>[\s\S]*?<\/\1>/g,
    function (full, tag, attrs, kind) {
      return "<" + tag + attrs + ">" + slot(kind, offers) + "</" + tag + ">";
    }
  );
}

var api = {
  render: render,
  slot: slot,
  normalize: normalize,
  httpsUrl: httpsUrl,
  emailAddress: emailAddress
};

if (typeof window !== "undefined") window.FirstRingRender = api;
if (typeof module !== "undefined" && module.exports) module.exports = api;
