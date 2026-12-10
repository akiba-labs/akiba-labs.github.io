/* Japan 2027 arrival changes checker. Runs in the browser; nothing is sent or stored.
   Every item points to numbered sources (see SOURCES). Last checked 2026-12-10 (JST).
   Tags: CONFIRMED = enacted or in force per an official source; PROPOSED = official draft, not yet in force;
   FALSE RUMOR = claim debunked by fact-checkers / official statements. */
(function(root){
var LAST_CHECKED='2026-12-10';
var SOURCES=[
 {id:1,name:'Immigration Services Agency (出入国在留管理庁): 令和８年入管法等改正法について (Act No. 32 of 2026, effective dates)',url:'https://www.moj.go.jp/isa/01_00643.html'},
 {id:2,name:'Immigration Services Agency: 令和８年入管法等改正について (JESTA overview)',url:'https://www.moj.go.jp/isa/policies/bill/05_00001.html'},
 {id:3,name:'House of Councillors, 立法と調査 No. 489 (2026-12-01): 入管法の令和８年改正 (JESTA, FY2028 target)',url:'https://www.sangiin.go.jp/jpn/shiryo/chousa/rippou_chousa/backnumber/2026pdf/20261201129.pdf'},
 {id:4,name:'e-Gov public comment, ISA draft ordinance overview: new entry-card question 「日本の法令を遵守する意思はありますか？」 (promulgation Dec 2026, effect Jan 2027 planned)',url:'https://public-comment.e-gov.go.jp/pcm/download?seqNo=0000323090',url2:'https://public-comment.e-gov.go.jp/pcm/download?seqNo=0000323088'},
 {id:5,name:'Yomiuri Shimbun (2026-12-04): 訪日外国人に「法令守る」意思の有無確認、来年１月から入国審査で',url:'https://www.yomiuri.co.jp/politics/20261204-GYT1T00128/'},
 {id:6,name:'Asahi Shimbun (2026-11-30): 「日本の法令、守る意思ある？」入国カードに新質問',url:'https://www.asahi.com/articles/ASVCV1VRNVCVUTIL01XM.html'},
 {id:7,name:'National Tax Agency (国税庁) Tax Answer No. 7195: 国際観光旅客税のあらまし (3,000 yen from 2026-07-01)',url:'https://www.nta.go.jp/taxes/shiraberu/taxanswer/inshi/7195.htm'},
 {id:8,name:'Japan Tourism Agency (観光庁, MLIT) leaflet: 国際観光旅客税の税率が3,000円に引き上げられます',url:'https://www.mlit.go.jp/kankocho/content/001996464.pdf'},
 {id:9,name:'NHK (2026-07-01): “出国税” きょうから引き上げ 1人当たり1000円が3000円に',url:'https://news.web.nhk/newsweb/na/na-k10015165101000'},
 {id:10,name:'Japan Tourism Agency (観光庁) tax-free shop site, page for travellers: リファンド方式とは',url:'https://www.mlit.go.jp/kankocho/tax-free/page01_000001_00021.html'},
 {id:11,name:'Japan Customs (税関): 外国人旅行者向け免税制度について (refund after customs check)',url:'https://www.customs.go.jp/kaigairyoko/taxrefund/jpn.htm'},
 {id:12,name:'National Tax Agency: 輸出物品販売場制度のリファンド方式への見直し',url:'https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/format/002.htm'},
 {id:13,name:'Ministry of Foreign Affairs (外務省): Visa Fees (revised for applications from 2026-07-01)',url:'https://www.mofa.go.jp/j_info/visit/visa/procedure/fee.html'},
 {id:14,name:'NHK World (2026-06-21): Japan to hike visa fees for foreigners fivefold from July',url:'https://www3.nhk.or.jp/nhkworld/en/news/20260621_11/'},
 {id:15,name:'The Japan Times (2026-06-20): Japan to raise visa fees for foreign nationals in first revision in 48 years',url:'https://www.japantimes.co.jp/news/2026/06/20/japan/japan-raise-visa-fees/'},
 {id:16,name:'Ministry of Foreign Affairs: Exemption of Visa (Short-Term Stay), list of visa-exempt countries and regions',url:'https://www.mofa.go.jp/j_info/visit/visa/short/novisa.html'},
 {id:17,name:'Immigration Services Agency: 令和８年１０月１日付け在留許可手数料の額の改定等について',url:'https://www.moj.go.jp/isa/01_00644.html',url2:'https://www.moj.go.jp/isa/content/001469201.pdf'},
 {id:18,name:'Japan Fact-check Center (2026-08-28): Did Japan Enact an Anti-Islam Law Banning Mosques and Burqas? [FACT CHECK]',url:'https://www.factcheckcenter.jp/english/religion/japan-has-not-enacted-anti-islamic-laws-en/'},
 {id:19,name:'Full Fact (2026-09-28): No, Japan has not introduced ‘anti-Islam’ laws',url:'https://fullfact.org/world/Japan-anti-Islam-laws-false/'},
 {id:20,name:'AFP Fact Check (2026-08-27): posts falsely claim Japan passed ‘anti-Islam’ laws',url:'https://factcheck.afp.com/doc.afp.com.C6HM8WF'}
];
var MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
var WHO={visitor:'Short-term visitor (tourist, business trip, family visit)',resident:'Foreign resident of Japan coming back (residence card holder)'};
var VISA={exempt:'Visa-exempt nationality (e.g. US, UK, EU, Australia, Korea, Taiwan)',visa:'I need a visa for Japan'};
var LEAVE={air:'Leaving Japan by plane or ship (normal)',transit:'Transit only: leaving within 24 hours of entering',under2:'Traveller is under 2 years old'};
function norm(a){a=a||{};return{who:WHO[a.who]?a.who:'visitor',visa:VISA[a.visa]?a.visa:'exempt',month:Math.min(12,Math.max(1,parseInt(a.month,10)||1)),shop:a.shop==='yes'?'yes':'no',leave:LEAVE[a.leave]?a.leave:'air',oldTicket:a.oldTicket==='yes'?'yes':'no'}}
var ITEMS=[
 {id:'entry-card',tag:'PROPOSED',title:'New entry-card question: “Do you intend to comply with Japanese laws?” (日本の法令を遵守する意思)',effective:'Planned January 2027 (draft ordinance; promulgation planned December 2026)',src:[4,5,6],
  applies:function(a){return true},
  detail:function(a){var m=MONTHS[a.month-1]+' 2027';return 'The Immigration Services Agency published a draft ordinance adding a yes/no question to the foreigner entry card (外国人入国記録), the form every foreign national hands in at immigration, on paper or via Visit Japan Web. Planned start: January 2027; the exact date was not yet announced on '+LAST_CHECKED+'. '+(a.month===1?'Your January arrival may or may not fall after the start date.':'If it starts as planned, your '+m+' arrival would include it.')+' Yomiuri reports that answering “no” leads the officer to ask about intent or a mistake, entry is refused if there is no intent to comply, and the online form will not let you continue with “no”.'+(a.who==='resident'?' It also covers residents re-entering after a trip abroad.':'')}
  ,action:'Answer the new question on Visit Japan Web or the paper card; it is a simple yes/no.'},
 {id:'jesta',tag:'CONFIRMED',title:'JESTA electronic travel authorization (電子渡航認証制度): law passed, start date not set',effective:'Law promulgated 2026-06-05; starts on a date set by cabinet order, no later than 2029-03-31 (government target: fiscal 2028, April 2028 to March 2029)',src:[1,2,3],
  applies:function(a){return a.who==='visitor'&&a.visa==='exempt'},
  detail:function(a){return 'Act No. 32 of 2026 creates JESTA: visa-exempt short-stay visitors will have to get online authorization before travel. It is not running in 2027: the start date is set by cabinet order by 2029-03-31 and the government targets fiscal 2028. For a '+MONTHS[a.month-1]+' 2027 trip there is nothing to apply for. There is no JESTA application yet.'},
  na:function(a){return a.visa==='visa'?'JESTA is for visa-exempt travellers; you still need a visa.':'JESTA targets visa-exempt short-stay visitors (plus cruise and some transit passengers), not residence-card holders.'},
  action:'Nothing to do for 2027. Watch the Immigration Services Agency site for the start date.'},
 {id:'visa-fee',tag:'CONFIRMED',title:'Visa issuance fees raised about fivefold (査証手数料)',effective:'Applications accepted on or after 2026-07-01',src:[13,14,15,16],
  applies:function(a){return a.who==='visitor'&&a.visa==='visa'},
  detail:function(a){return 'MOFA revised visa fees for applications from 1 July 2026. NHK and The Japan Times report single-entry rising from 3,000 to 15,000 yen and multiple-entry from 6,000 to 30,000 yen. Fees are paid in local currency at the embassy or consulate, and some nationalities pay nothing or a different amount, so check your embassy page.'},
  na:function(a){return a.visa==='exempt'?'You are visa-exempt for short stays (check the MOFA list), so no visa fee.':'Residents re-enter on their residence status; see the residence-fee item instead.'},
  action:'Budget the new fee and check your Japanese embassy or consulate fee page before applying.'},
 {id:'residence-fee',tag:'CONFIRMED',title:'Residence permit fees raised (在留許可手数料: change, extension, permanent residence)',effective:'Applications received on or after 2026-10-01',src:[17,1,15],
  applies:function(a){return a.who==='resident'},
  detail:function(a){return 'Since 1 October 2026, changing status or extending a stay costs 10,000 yen (3 months or less) up to 75,000 yen (5 years) at the counter, or 10,000 to 65,000 yen online. Permanent residence went from 10,000 to 200,000 yen. Applications received by 30 September 2026 pay the old fee.'},
  na:function(a){return 'Only for people living in Japan on a residence status.'},
  action:'Check the ISA fee table before your next renewal.'},
 {id:'departure-tax',tag:'CONFIRMED',title:'Departure tax (国際観光旅客税, “出国税”) raised from 1,000 to 3,000 yen',effective:'Departures from 2026-07-01 (tickets issued by 2026-06-30 under certain contracts keep 1,000 yen)',src:[7,8,9],
  applies:function(a){return a.leave==='air'},
  detail:function(a){return 'Every passenger leaving Japan by plane or ship pays 3,000 yen per departure, foreigners and Japanese alike. It is normally built into the ticket price by the airline or cruise line, so you do not pay at the airport.'+(a.oldTicket==='yes'?' Your ticket was issued by 30 June 2026, so the transitional 1,000 yen rate may apply.':'')},
  na:function(a){return a.leave==='transit'?'Not taxed: transit passengers leaving within 24 hours of entering Japan are exempt.':'Not taxed: children under 2 are exempt.'},
  action:'Check the tax line on your fare; no separate payment is needed.'},
 {id:'tax-free',tag:'CONFIRMED',title:'Tax-free shopping became a refund system (免税制度のリファンド方式)',effective:'Purchases from 2026-11-01',src:[10,11,12],
  applies:function(a){return a.shop==='yes'&&a.who==='visitor'},
  detail:function(a){return 'You now pay the full tax-inclusive price in the shop and get the consumption tax refunded after customs checks the goods as you leave. The rules: buy at least 5,000 yen (tax-excluded) per store per day; get the customs check at the departure-lobby kiosk within 90 days of purchase, with every item on you before you check bags; anything eaten or used in Japan is not refunded. At Narita, Haneda, Kansai, Chubu, Fukuoka, New Chitose and Naha, short-stay visitors can do the check online via Visit Japan Web. Ask the shop how the refund is paid.'},
  na:function(a){return a.shop==='no'?'You said no tax-free shopping.':'Tax-free shopping is for non-residents (e.g. short-stay status), not residence-card holders.'},
  action:'Keep receipts and goods in your carry-on until the customs kiosk, and arrive at the airport early.'},
 {id:'halal-ban',tag:'FALSE RUMOR',title:'“Japan banned halal food, mosques, burqas and the call to prayer”',effective:'No such law exists (checked '+LAST_CHECKED+')',src:[18,19,20,6],
  applies:function(a){return true},
  detail:function(a){return 'False. Fact-checkers (Japan Fact-check Center, Full Fact, AFP) found no such law, and Article 20 of the Constitution guarantees freedom of religion. The religious affairs division of the Agency for Cultural Affairs (文化庁宗務課) told them it does not ban religious activity and knew of no bill to ban mosques or burqas. The viral clip shows the lower house being dissolved on 23 January 2026. The real 2027 change is the entry-card law question above, which the Immigration Services Agency says is not aimed at any religion (Asahi).'},
  action:'Halal food and mosques are still there; no special preparation needed.'}
];
function check(input){
 var a=norm(input),rel=[],other=[];
 ITEMS.forEach(function(it){var o={id:it.id,tag:it.tag,title:it.title,effective:it.effective,src:it.src.slice()};
  if(it.applies(a)){o.detail=it.detail(a);o.action=it.action;rel.push(o)}else{o.detail=it.na?it.na(a):'';other.push(o)}});
 var counts={CONFIRMED:0,PROPOSED:0,'FALSE RUMOR':0};rel.forEach(function(r){counts[r.tag]++});
 var lines=['Japan 2027 arrival changes: '+WHO[a.who]+', '+(a.who==='visitor'?VISA[a.visa]+', ':'')+'arriving '+MONTHS[a.month-1]+' 2027','Last checked '+LAST_CHECKED,''];
 rel.forEach(function(r,i){lines.push((i+1)+'. ['+r.tag+'] '+r.title+' | '+r.effective);lines.push('   '+r.detail);if(r.action)lines.push('   To do: '+r.action)});
 lines.push('','Check official sources before travel; not legal advice. https://akiba-labs.github.io/japan-2027-arrival/');
 return {input:a,items:rel,other:other,counts:counts,summary:lines.join('\n')};
}
var api={check:check,ITEMS:ITEMS,SOURCES:SOURCES,MONTHS:MONTHS,WHO:WHO,VISA:VISA,LEAVE:LEAVE,LAST_CHECKED:LAST_CHECKED};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.JAC=api;
})(this);
