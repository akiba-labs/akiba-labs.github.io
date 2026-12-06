/* Review Reply Polisher rules. Runs in the browser; nothing is sent or stored. */
(function(root){
var PRIV_EN=/\b(treatment|treated|treating|appointments?|visit(s|ed)?|procedures?|fillings?|crowns?|root canals?|extractions?|extracted|implants?|cleanings?|x-?rays?|tooth|teeth|molars?|wisdom|cavity|cavities|braces|invisalign|veneers?|whitening|dentures?|gums?|insurance|copay|co-pay|billing|your (chart|records?|file|care|exam|surgery|dentist|hygienist|hygiene|procedure|session|bill)|(when|after|since) you (came|were) in|you came in|as (our|a) patient|you('re| are| were) (a |our )?patient|our patient|our patients? (like you|records)|our records|(mon|tues|wednes|thurs|fri|satur|sun)day|(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.? \d{1,2}(st|nd|rd|th)?|\d{1,2}\/\d{1,2}(\/\d{2,4})?)\b/i;
var PRIV_EN_OK=/\bvisit (our|the) (website|site|page)\b/i;
var PRIV_JA=/(治療|来院|ご来院|診察|診療|患者様|患者さん|ご予約|予約|保険|抜歯|虫歯|インプラント|クリーニング|歯石|根管|詰め物|被せ物|親知らず|レントゲン|施術|処置|矯正|入れ歯|ホワイトニング|カルテ|受診|\d{1,2}月\d{1,2}日)/;
var ROBO=[
 [/we (truly |really |greatly )?value (your|all) (feedback|input|comments?)/i,'"we value your feedback"'],
 [/(we )?apologi[sz]e for any inconvenience/i,'"we apologize for any inconvenience"'],
 [/thank you for taking the time/i,'"thank you for taking the time"'],
 [/\bat [A-Z][^,.!?\n]{0,40},? we (strive|pride ourselves|are committed|aim)/,'"At [practice], we strive..."'],
 [/we (always )?(strive|pride ourselves)/i,'"we strive / we pride ourselves"'],
 [/your (satisfaction|comfort|experience) is our (top |number one |#1 )?priority/i,'"your satisfaction is our top priority"'],
 [/we('re| are) sorry to hear (about )?(your|that)/i,'"we\'re sorry to hear about your experience"'],
 [/(we )?hope to see you (again|soon)/i,'"we hope to see you again"'],
 [/(this|that) is not the (experience|standard) we/i,'"this is not the experience we aim for"'],
 [/貴重なご意見/,'貴重なご意見'],
 [/ご不便(を|を)?おかけ/,'ご不便をおかけし'],
 [/ご迷惑をおかけ(いた)?しましたことを/,'ご迷惑をおかけしましたことを'],
 [/(今後の)?サービス(の)?向上に(努め|つとめ)/,'サービス向上に努めます'],
 [/スタッフ一同/,'スタッフ一同'],
 [/心よりお待ち(して|いた)/,'心よりお待ちしております'],
 [/真摯に受け止め/,'真摯に受け止め (overused)']
];
var DEF_EN=/\b(actually|contrary to|false|untrue|lies?|lying|liar|never happened|you failed|you didn'?t|you did not|you refused|you were (rude|late|told|informed)|fake review|clearly stated|as stated|our policy (clearly|states)|we disagree|misunderstanding|inaccurate|unfair review|we did nothing wrong|not our fault|if you had|you should have|for the record|to be clear)\b/i;
var DEF_JA=/(事実と異なる|事実無根|虚偽|嘘|誤解|ご理解いただけ|当院の方針|規則ですので|お客様の方|そのような事実は|ご自身の|遅刻|無断キャンセル)/;
var CONTACT=/(\bcall\b|\bphone\b|\bcontact\b|\breach (out|us)\b|\bemail us\b|\bget in touch\b|\bspeak with\b|\[phone\]|\(?\d{2,4}\)?[-\s.]\d{2,4}[-\s.]\d{3,4}|お電話|電話|ご連絡|お問い合わせ|お問合せ)/i;
var THANKS=/(\bthank|\bthanks\b|\bappreciate|ありがと|感謝|御礼|お礼)/i;
var TEMPLATE_EN='Thank you for your review. We take all feedback seriously; please contact our office directly at [phone] so we can help.';
var TEMPLATE_JA='ご投稿いただきありがとうございます。いただいたご意見はしっかり受け止めております。お手数ですが、[電話番号]まで当院へ直接ご連絡いただけますと幸いです。';
function cjk(s){return (s.match(/[\u3040-\u30ff\u3400-\u9fff\uff66-\uff9f]/g)||[]).length}
function isJa(s){var n=s.replace(/\s/g,'').length;return n>0&&cjk(s)/n>0.3}
function words(s){return (s.replace(/[\u3040-\u30ff\u3400-\u9fff]/g,' ').match(/[A-Za-z0-9'’-]+/g)||[]).length}
function sentences(s){return s.split(/(?<=[.!?。！？])\s*|\n+/).map(function(x){return x.trim()}).filter(Boolean)}
function esc(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
function guessName(reply){var m=reply.match(/^\s*(?:[Dd]ear|[Hh]i|[Hh]ello|[Hh]ey)\s+([A-Z][\w'’-]*(?:\s+[A-Z][\w'’.-]*)?)\s*[,!]/)||reply.match(/^\s*([^\s、。,]{1,12}?)(?:様|さん)/);return m?m[1].trim():''}
function hits(re,s){var g=new RegExp(re.source,re.flags.indexOf('g')<0?re.flags+'g':re.flags),out=[],m;while((m=g.exec(s))){out.push(m[0]);if(m[0]==='')g.lastIndex++}return out}
function check(review,reply,name){
 review=review||'';reply=(reply||'').trim();name=(name||'').trim();
 var flags=[],score=100,ss=sentences(reply),drop={};
 if(!reply)return {score:0,flags:[{id:'empty',sev:'high',title:'No reply to check',why:'Paste the drafted reply in box 2.'}],cleaned:'',ja:false};
 var ja=isJa(reply);
 // privacy
 var priv=[];ss.forEach(function(s,i){if(PRIV_EN_OK.test(s)&&!PRIV_JA.test(s)&&!PRIV_EN.test(s.replace(PRIV_EN_OK,'')))return;var h=hits(PRIV_EN,s.replace(PRIV_EN_OK,'')).concat(hits(PRIV_JA,s));if(h.length){drop[i]=1;priv=priv.concat(h)}});
 if(priv.length){score-=35;flags.push({id:'privacy',sev:'high',title:'Privacy risk: reply confirms a patient relationship or care details',why:'Words like '+uniq(priv).slice(0,6).map(q).join(', ')+' confirm the reviewer was a patient or reveal what happened. Even if the reviewer said it first, a public reply should not confirm it (HIPAA in the US; APPI / 個人情報保護法 in Japan). Talk about your policies in general, not about them.'})}
 // name + health
 var nm=name||guessName(reply);
 if(nm&&nm.length>1&&new RegExp(esc(nm),'i').test(reply)&&priv.length){score-=25;flags.push({id:'name',sev:'high',title:'Uses the reviewer\'s name together with health details',why:'The reply names "'+nm+'" and also mentions care details. Name + treatment in one public post is the classic privacy complaint. Drop the name or (better) all care details.'});ss.forEach(function(s,i){if(new RegExp(esc(nm),'i').test(s)&&/^(dear|hi|hello|hey)\b|様|さん/i.test(s)&&s.length<40)drop[i]=1})}
 // echo of review health words
 if(review){var rv=uniq(hits(PRIV_EN,review).concat(hits(PRIV_JA,review)).map(function(x){return x.toLowerCase()}));var echo=rv.filter(function(w){return reply.toLowerCase().indexOf(w)>=0});if(echo.length){flags.push({id:'echo',sev:'high',title:'Repeats care details from the review',why:'The reply echoes '+echo.slice(0,5).map(q).join(', ')+' from the patient\'s review. Repeating it confirms it. (Counted in the privacy score above.)'})}}
 // robotic
 var robo=[];ss.forEach(function(s,i){ROBO.forEach(function(r){if(r[0].test(s)){robo.push(r[1]);drop[i]=1}})});
 if(robo.length){score-=Math.min(15,5*robo.length);flags.push({id:'robotic',sev:'med',title:'Robotic stock phrases',why:uniq(robo).join(', ')+' read like a template (or AI). Readers skim past them and they make the reply longer without saying anything.'})}
 // defensive
 var def=[];ss.forEach(function(s,i){var h=hits(DEF_EN,s).concat(hits(DEF_JA,s));if(h.length){def=def.concat(h);drop[i]=1}});
 if(def.length){score-=20;flags.push({id:'defensive',sev:'high',title:'Arguing or defensive tone',why:'Words like '+uniq(def).slice(0,5).map(q).join(', ')+' argue with the reviewer in public. Future patients read the reply, not the argument; take the details offline.'})}
 // length
 var wc=words(reply),cc=cjk(reply);
 if(wc>120||cc>300){score-=10;flags.push({id:'long',sev:'med',title:'Too long',why:(cc>300?cc+' Japanese characters (aim for under 300)':wc+' words (aim for under 120)')+'. Long replies look defensive and add more chances to leak details. 2-4 sentences is plenty.'})}
 // contact
 if(!CONTACT.test(reply)){score-=10;flags.push({id:'contact',sev:'med',title:'No offline-contact line',why:'Invite them to call or contact the office directly (e.g. "please call us at [phone]" / お電話ください). That moves the details out of public view.'})}
 // thanks
 if(!THANKS.test(reply)){score-=10;flags.push({id:'thanks',sev:'low',title:'Doesn\'t thank the reviewer',why:'A short "Thank you for your review" (ご投稿ありがとうございます) sets a calm tone, even for a 1-star review.'})}
 score=Math.max(0,score);
 if(!Object.keys(drop).length&&CONTACT.test(reply)&&THANKS.test(reply))return {score:score,flags:flags,cleaned:reply,ja:ja,removed:0,unchanged:true,words:wc,cjk:cc,templateEn:TEMPLATE_EN,templateJa:TEMPLATE_JA};
 var kept=ss.filter(function(s,i){if(drop[i])return false;var short=words(s)<=20&&cjk(s)<60;if(short&&(THANKS.test(s)||CONTACT.test(s)))return false;if(/^([Dd]ear|[Hh]i|[Hh]ello|[Hh]ey)\b/.test(s)&&words(s)<=4)return false;return true});
 if(wc>120||cc>300)kept=kept.slice(0,2);
 var tpl=ja?TEMPLATE_JA:TEMPLATE_EN;
 var cleaned=(kept.length?kept.join(ja?'':' ')+'\n\n':'')+tpl;
 return {score:score,flags:flags,cleaned:cleaned,ja:ja,removed:Object.keys(drop).length,words:wc,cjk:cc,templateEn:TEMPLATE_EN,templateJa:TEMPLATE_JA};
}
function uniq(a){return a.filter(function(x,i){return a.indexOf(x)===i})}
function q(s){return '"'+s+'"'}
var api={check:check,TEMPLATE_EN:TEMPLATE_EN,TEMPLATE_JA:TEMPLATE_JA};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RRP=api;
})(this);
