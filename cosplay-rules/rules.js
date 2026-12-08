/* Japan Cosplay Rules Check. Runs in the browser; nothing is sent or stored.
   Every rule below points to a numbered source (see SOURCES). "etiquette" = custom or a venue/event rule, not a law. */
(function(root){
var SOURCES=[
 {id:1,name:'Tokyo Metropolitan Police (警視庁): 刃物の話 (Swords and Firearms Control Law art. 22, Minor Offenses Act art. 1(2))',url:'https://www.keishicho.metro.tokyo.lg.jp/kurashi/drug/hamono/hamono.html'},
 {id:2,name:'e-Gov law text: 銃砲刀剣類所持等取締法 (Swords and Firearms Control Law) arts. 22, 22-2, 22-4; 軽犯罪法 (Minor Offenses Act) art. 1',url:'https://laws.e-gov.go.jp/law/333AC0000000006',url2:'https://laws.e-gov.go.jp/law/323AC0000000039'},
 {id:3,name:'Tokyo Metro (東京メトロ): 構内および列車内での撮影について (photography in stations and trains)',url:'https://www.tokyometro.jp/safety/attention/index.html'},
 {id:4,name:'Comic Market (Comiket): Information for Cosplayers (C109) and コスプレ＆コスプレ撮影 サポートページ',url:'https://comiket.co.jp/info-a/TAFO/C109TAFO/cosplay.html',url2:'https://www.comiket.co.jp/info-p/'},
 {id:5,name:'Ikebukuro Halloween Cosplay Fest 2025 (池ハロ): 参加ルール (participation rules)',url:'https://ikebukurocosplay.jp/2025/rule/'},
 {id:6,name:'Tokyo Metropolitan Government, Bureau of Construction: 都立公園等での撮影について (photography in Tokyo metropolitan parks)',url:'https://www.kensetsu.metro.tokyo.lg.jp/park/kouenannai/satuei'}
];
var PLACES=[
 {id:'train',label:'On a train (電車内)'},
 {id:'station',label:'In a station (駅構内)'},
 {id:'street',label:'On the street, e.g. Akihabara (路上)'},
 {id:'event',label:'At a cosplay event venue (イベント会場)'},
 {id:'park',label:'Park, garden, shrine or temple grounds (公園・神社・寺)'},
 {id:'toilet',label:'Changing or doing makeup in a public toilet (トイレで着替え)'},
 {id:'lodging',label:'Hotel or Airbnb lobby / common areas (ホテル・民泊)'}
];
var PROPS={none:'No prop weapon',soft:'Toy prop: foam, plastic, cardboard',wood:'Wooden sword (木刀) or wooden prop',metalSword:'Metal replica sword (模造刀, e.g. zinc alloy)',blade:'Real blade or knife (真剣・ナイフ)',metalGun:'Metal replica handgun (金属製モデルガン)',toyGun:'Plastic toy gun / airsoft-style replica'};
var QS=[
 {id:'travel',q:'Will you travel (train, bus, walking through town) while already wearing the costume?'},
 {id:'shoot',q:'Will you set up a photo shoot outside an event (posing session, taking over a spot, tripod, lights, selfie stick)?'},
 {id:'strangers',q:'Will you photograph strangers or other cosplayers without asking them first?'},
 {id:'event',q:'Is this part of a registered event (cosplay ticket / registration) or do you have the location\'s permission?'},
 {id:'paid',q:'Will the photos or video go on monetised / paid / sponsored content?'},
 {id:'uniform',q:'Does the costume look like a real police, military, fire or security uniform?'}
];
var S={ok:'OK',ask:'Ask first',no:'Not OK'};
function it(key,label,status,why,src,kind){return {key:key,label:label,status:status,statusText:S[status],why:why,src:src,kind:kind||'etiquette'}}
function check(a){
 a=a||{};var p=a.places||[],has=function(x){return p.indexOf(x)>=0},y=function(k){return a[k]==='yes'},prop=a.prop||'none',out=[];
 if(has('train')){
  if(y('shoot'))out.push(it('train','On a train','no','Tokyo Metro asks riders not to use tripods, selfie sticks, flash or lights on board, not to film other passengers without permission, and refuses livestreams. Shoot at an event or a permitted location instead.'+(y('travel')?' Riding in costume also breaks the "change at the venue" custom (etiquette).':''),y('travel')?[3,4]:[3],'rule'));
  else if(y('travel'))out.push(it('train','On a train','no','No law bans riding in costume, but Japanese cosplay custom is not to: Comiket bans arriving or leaving in costume and says Japanese society generally does not accept costumes in public. Ride in normal clothes, costume in a bag.',[4,5],'etiquette'));
  else out.push(it('train','On a train','ok','Riding in normal clothes with your costume packed is the standard way. Keep big bags and props out of the way of other passengers.',[4],'etiquette'));
 }
 if(has('station')){
  if(y('shoot')||y('paid'))out.push(it('station','In a station','no','Tokyo Metro: no tripods, monopods, selfie sticks or flash; keep stairs, escalators and ticket gates clear; shooting for monetised posts needs the company\'s permission, and individual livestreams are refused.',[3],'rule'));
  else if(y('travel'))out.push(it('station','In a station','ask','Passing through in costume is not illegal, but it breaks the "change at the venue" custom that Comiket and Ikebukuro Cosplay Fest write into their rules. Etiquette, not law.',[4,5],'etiquette'));
  else out.push(it('station','In a station','ok','A quick personal snapshot is fine if you stay clear of passenger flow and do not photograph other people without asking.',[3],'rule'));
 }
 if(has('street')){
  if(y('uniform'))out.push(it('street','On the street (e.g. Akihabara)','no','Wearing a real official uniform, or a look-alike, without being entitled to is a minor offence (軽犯罪法 art. 1(15)); Ikebukuro Cosplay Fest bans current police, military, fire and security uniforms.',[2,5],'law'));
  else if(y('travel')||y('shoot'))out.push(it('street','On the street (e.g. Akihabara)','ask','No law bans wearing a costume in the street, but outside events it is widely seen as bad manners in Japan, and some shops refuse entry in costume (Ikebukuro rules note this). Shooting that blocks the pavement is a nuisance. Etiquette, not law.',[4,5],'etiquette'));
  else out.push(it('street','On the street (e.g. Akihabara)','ok','Walking around Akihabara in normal clothes is obviously fine; if you photograph people, ask first.',[3,4],'etiquette'));
 }
 if(has('event')){
  if(y('event'))out.push(it('event','At a cosplay event','ok','This is the place for it. Change in the official dressing room (更衣室), keep your pass on you, and follow that event\'s costume and prop rules.',[4,5],'rule'));
  else out.push(it('event','At a cosplay event','ask','Big events need cosplay registration: Comiket charges a registration fee at the dressing room and Ikebukuro sells cosplay tickets in advance. Check the event\'s site before you go.',[4,5],'rule'));
 }
 if(has('park')){
  if(y('shoot')&&!y('event'))out.push(it('park','Park, garden, shrine or temple','no','Tokyo metropolitan parks: family snapshots need no application, but using a spot exclusively for a while (model shoots, posters, filming) needs the park office\'s permission. Shrines and temples are private grounds with their own rules; ask the office (社務所).',[6],'rule'));
  else if(y('shoot')&&y('event'))out.push(it('park','Park, garden, shrine or temple','ok','With the park office\'s or owner\'s permission (or inside an event area) a shoot is fine; keep to the agreed spot and time.',[6,5],'rule'));
  else if(y('travel'))out.push(it('park','Park, garden, shrine or temple','ask','Snapshots need no application in Tokyo metropolitan parks, but each park office sets its own conditions, so check before you go. At shrines and temples, ask the office (社務所) first. Mostly etiquette and owner rules.',[6],'etiquette'));
  else out.push(it('park','Park, garden, shrine or temple','ok','Personal and family snapshots in Tokyo metropolitan parks need no application.',[6],'rule'));
 }
 if(has('toilet'))out.push(it('toilet','Changing in a public toilet','no','Comiket and Ikebukuro Cosplay Fest both ban changing or doing makeup in toilets, and it blocks a facility other people need. Use the event dressing room.',[4,5],'rule'));
 if(has('lodging')){
  out.push(it('lodging','Hotel or Airbnb lobby','ask','Hotels and rentals are private property and set their own house rules. Change in your room, and ask the front desk or host before posing or shooting in a lobby or shared area.',[],'etiquette'));
 }
 // props
 if(prop==='blade')out.push(it('prop','Prop: real blade','no','Carrying a knife or blade over 6 cm without a work or other legitimate reason is banned (銃刀法 art. 22, up to 2 years\' imprisonment or a ¥300,000 fine); shorter ones carried hidden can fall under the Minor Offenses Act. Ikebukuro bans real knives and swords.',[1,2,5],'law'));
 if(prop==='metalSword')out.push(it('prop','Prop: metal replica sword','no','Carrying a metal replica sword (模造刀剣類) without a legitimate reason is banned (銃刀法 art. 22-4). The law text does not say whether a cosplay event counts as a legitimate reason, so the safe choice is a foam or plastic prop.',[2,5],'law'));
 if(prop==='metalGun')out.push(it('prop','Prop: metal replica handgun','no','Even owning a metal replica handgun of the type the law defines (模造拳銃) is banned (銃刀法 art. 22-2). Use a plastic prop instead.',[2],'law'));
 if(prop==='wood')out.push(it('prop','Prop: wooden sword','ask','Not a replica sword under the law (those are metal), but carrying a hidden tool that could seriously injure someone without a legitimate reason is a minor offence (軽犯罪法 art. 1(2)). Take it only to an event that allows it, packed, and out only for poses.',[1,2],'law'));
 if(prop==='soft'||prop==='toyGun')out.push(it('prop','Prop: toy '+(prop==='toyGun'?'gun':'weapon'),'ask','Toy props are not covered by the replica-weapon rules, but events require them in a bag out of sight while moving, used only for poses and never pointed at people'+(prop==='toyGun'?'; model guns must be unloaded (BB pellets removed)':'')+'.',[5],'rule'));
 if(y('strangers'))out.push(it('photo','Photographing strangers or cosplayers','no','Ask first. Comiket bans photographing someone without their consent, and Tokyo Metro asks people not to photograph other passengers or staff without permission.',[3,4],'rule'));
 else out.push(it('photo','Photographing people','ok','Asking before every photo is the rule at events and the norm everywhere else.',[3,4],'rule'));
 if(y('paid')&&!has('station'))out.push(it('paid','Monetised content','ask','Tokyo Metro refuses shooting for monetised posts without permission; Tokyo parks need an application when a shoot takes over a spot. Get the venue\'s permission first.',[3,6],'rule'));
 if(y('uniform')&&!has('street'))out.push(it('uniform','Uniform look-alike','no','Using a real official uniform or a look-alike without being entitled to is a minor offence (軽犯罪法 art. 1(15)); Ikebukuro bans them.',[2,5],'law'));
 // safe plan
 var plan=[];
 plan.push('Travel in normal clothes; carry the costume and wig in a bag or suitcase.');
 plan.push('Change only in an event dressing room (更衣室) or your own room, never in a public toilet.');
 if(prop!=='none')plan.push(prop==='blade'||prop==='metalSword'||prop==='metalGun'?'Leave the '+(prop==='blade'?'real blade':'metal replica')+' at home; bring a foam or plastic prop instead.':'Keep props in a bag while moving, use them only for poses, never point them at anyone.');
 plan.push('Ask before photographing anyone, and do not post strangers\' faces.');
 if(y('shoot')||y('paid'))plan.push('For shoots outside events, get permission first (park office, shrine office, railway company); stations and trains are not photo studios.');
 plan.push('Check the event\'s own rules page before you go; each event differs.');
 var counts={ok:0,ask:0,no:0};out.forEach(function(r){counts[r.status]++});
 var verdict=counts.no?'Change the plan: '+counts.no+' item'+(counts.no>1?'s':'')+' not OK':counts.ask?'Mostly fine: ask first on '+counts.ask+' item'+(counts.ask>1?'s':''):'Looks fine';
 var lines=['Japan cosplay rules check: '+verdict,''];
 out.forEach(function(r){lines.push('['+r.statusText+'] '+r.label+': '+r.why)});
 lines.push('','Safe plan:');plan.forEach(function(s){lines.push('- '+s)});
 lines.push('','Educational only, not legal advice. https://akiba-labs.github.io/cosplay-rules/');
 return {items:out,plan:plan,counts:counts,verdict:verdict,summary:lines.join('\n')};
}
var api={check:check,PLACES:PLACES,PROPS:PROPS,QS:QS,SOURCES:SOURCES};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CRC=api;
})(this);
