/* AI Clinic Check rules. Runs in the browser; nothing is sent or stored. */
(function(root){
var GROUPS=['Google Business Profile','Google reviews','Website','Phone'];
var ITEMS=[
 {id:'gbp_claimed',g:0,w:12,q:'Your Google Business Profile is claimed and verified by the clinic',fix:'Claim and verify your Google Business Profile (business.google.com). Until it is verified you cannot control hours, photos, categories or reply to reviews.'},
 {id:'gbp_category',g:0,w:8,q:'Primary category is "Dentist" (or your exact specialty, e.g. "Orthodontist")',fix:'Set the primary category to "Dentist" (or your main specialty) and add secondary categories only for services you really offer.'},
 {id:'gbp_hours',g:0,w:7,q:'Opening hours are correct, including holiday / special hours',fix:'Update opening hours and add special hours for upcoming holidays, so maps and assistants do not send patients to a closed door.'},
 {id:'gbp_photos',g:0,w:5,q:'Profile has recent real photos (outside, reception, rooms, team)',fix:'Upload a handful of recent, real photos: the entrance from the street, reception, a treatment room and the team.'},
 {id:'gbp_services',g:0,w:6,q:'Services are listed on the profile (cleaning, implants, whitening, kids...)',fix:'List your main services on the profile with a one-line description each, using the words patients actually search for.'},
 {id:'gbp_booking',g:0,w:5,q:'Profile has a booking / appointment link',fix:'Add an appointment link (your online booking page or contact page) to the profile so people can act without calling.'},
 {id:'rev_count',g:1,w:8,q:'50 or more Google reviews',fix:'Ask happy patients for a Google review as a routine (a short link or QR code at checkout). Aim to pass 50 reviews.'},
 {id:'rev_recent',g:1,w:7,q:'At least one new Google review in the last 30 days',fix:'Get a steady trickle of new reviews: ask every week, not in one burst. A profile with no recent reviews looks inactive.'},
 {id:'rev_replies',g:1,w:8,q:'The clinic replies to most reviews (good and bad)',fix:'Reply to most reviews, briefly and without confirming anyone is a patient or mentioning treatment. Check drafts with the free Review Reply Polisher.',link:'../review-reply/'},
 {id:'rev_rating',g:1,w:6,q:'Average Google rating is 4.5 or higher',fix:'Work on the rating calmly: fix the issues that keep appearing in low reviews (wait times, phone manner, billing) and keep asking satisfied patients to review.'},
 {id:'web_nap',g:2,w:8,q:'Website shows the same name, address and phone number as the Google profile',fix:'Make the clinic name, address and phone number on your website match the Google profile exactly (same spelling, same number), ideally in the footer of every page.'},
 {id:'web_schema',g:2,w:5,q:'Website has Dentist / LocalBusiness schema.org markup',fix:'Add schema.org "Dentist" (a type of LocalBusiness) structured data with name, address, phone, hours and URL. Most site builders have a plugin or field for this.'},
 {id:'web_pages',g:2,w:5,q:'Website has a page per main service plus insurance / payment info',fix:'Add a short page for each main service and one page on insurance and payment options. These are the questions patients ask first.'},
 {id:'web_mobile',g:2,w:4,q:'Website loads fast and reads well on a phone',fix:'Test the site on your own phone over mobile data. If it is slow or hard to tap, compress images and simplify the homepage.'},
 {id:'phone_after',g:3,w:6,q:'After-hours calls are answered, or missed calls get a text back',fix:'Make sure after-hours and missed calls get a response: an answering service, a voice assistant, or at least an automatic text back with your booking link.'}
];
var VAL={yes:1,unsure:0.3,no:0};
function grade(s){return s>=85?'A':s>=70?'B':s>=50?'C':s>=30?'D':'F'}
function label(g){return {A:'Strong',B:'Good, a few gaps',C:'Mixed',D:'Weak',F:'Very weak'}[g]}
function score(ans,clinic,city){
 ans=ans||{};var total=0,max=0,lost=[],counts={yes:0,no:0,unsure:0};
 ITEMS.forEach(function(it,i){var a=ans[it.id];if(!(a in VAL))a='unsure';counts[a]++;var v=VAL[a];max+=it.w;total+=it.w*v;if(v<1)lost.push({it:it,i:i,a:a,loss:it.w*(1-v)})});
 var s=Math.round(total/max*100);lost.sort(function(x,y){return y.loss-x.loss||x.i-y.i});
 var top=lost.slice(0,3).map(function(l){return {id:l.it.id,answer:l.a,points:Math.round(l.loss),fix:l.it.fix,link:l.it.link||''}});
 var g=grade(s),name=(clinic||'').trim()||'Your clinic',where=(city||'').trim();
 var lines=['AI Clinic Check: '+name+(where?' ('+where+')':''),'Score: '+s+'/100, grade '+g+' ('+label(g)+')','Answers: '+counts.yes+' yes, '+counts.no+' no, '+counts.unsure+' unsure/blank',''];
 if(top.length){lines.push('Top fixes:');top.forEach(function(t,k){lines.push((k+1)+'. '+t.fix)})}else lines.push('No gaps found. Re-check every few months.');
 lines.push('','General information only, not marketing or legal advice. Free checklist: https://akiba-labs.github.io/ai-clinic-check/');
 return {score:s,grade:g,label:label(g),counts:counts,top:top,summary:lines.join('\n')};
}
var api={ITEMS:ITEMS,GROUPS:GROUPS,score:score,grade:grade};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ACC=api;
})(this);
