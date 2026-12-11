/* Agent Outbox Check rules. Runs in the browser; nothing is sent or stored. */
(function(root){
var EMAIL=/[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
function uniq(a){var s={},o=[];a.forEach(function(x){if(!s[x]){s[x]=1;o.push(x)}});return o}
function lc(s){return String(s||'').toLowerCase()}
function mask(s){s=String(s);return s.length<=8?s.slice(0,2)+'***':s.slice(0,4)+'***'+s.slice(-2)}
function luhn(d){var sum=0,alt=false;for(var i=d.length-1;i>=0;i--){var n=+d[i];if(alt){n*=2;if(n>9)n-=9}sum+=n;alt=!alt}return sum%10===0}
// Header lines (To/Cc/Bcc, also 宛先/CC) at the top of the paste.
function parseHeaders(text){
 var lines=String(text||'').split(/\r?\n/),h={to:[],cc:[],bcc:[],subject:''},body=[],inHead=true,last=null;
 lines.forEach(function(l){
  if(inHead){
   var m=l.match(/^\s*(to|cc|bcc|宛先|写し|subject|件名|from|差出人)\s*[:：]\s*(.*)$/i);
   if(m){var k=lc(m[1]);k=k==='宛先'?'to':k==='写し'?'cc':k==='件名'?'subject':k==='差出人'?'from':k;last=k;
    if(k==='subject')h.subject=m[2];else if(k!=='from')h[k]=h[k].concat((m[2].match(EMAIL)||[]).map(lc));return}
   if(last&&last!=='subject'&&last!=='from'&&/^\s+\S/.test(l)&&EMAIL.test(l)){EMAIL.lastIndex=0;h[last]=h[last].concat((l.match(EMAIL)||[]).map(lc));return}
   EMAIL.lastIndex=0;
   if(l.trim()===''&&(h.to.length||h.cc.length||h.bcc.length||h.subject)){inHead=false;return}
   if(l.trim()!==''){inHead=false}
  }
  body.push(l);
 });
 h.to=uniq(h.to);h.cc=uniq(h.cc);h.bcc=uniq(h.bcc);
 return {headers:h,body:body.join('\n')};
}
var SECRETS=[
 {id:'aws',name:'AWS access key',re:/\b(AKIA|ASIA)[0-9A-Z]{16}\b/g},
 {id:'github',name:'GitHub token',re:/\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/g},
 {id:'openai',name:'OpenAI / Anthropic style API key',re:/\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}\b/g},
 {id:'stripe',name:'Stripe secret key',re:/\b(sk|rk)_(live|test)_[A-Za-z0-9]{16,}\b/g},
 {id:'slack',name:'Slack token',re:/\bxox[abposr]-[A-Za-z0-9-]{10,}\b/g},
 {id:'google',name:'Google API key',re:/\bAIza[0-9A-Za-z_-]{35}\b/g},
 {id:'pkey',name:'Private key block',re:/-----BEGIN [A-Z ]*PRIVATE KEY-----/g},
 {id:'jwt',name:'JWT / session token',re:/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g},
 {id:'bearer',name:'Bearer token',re:/\bBearer\s+[A-Za-z0-9._~+\/-]{20,}=*/g},
 {id:'password',name:'Password written out',re:/(?:\b(?:password|passcode|passwd|pwd|PIN)\b|パスワード|暗証番号)\s*(?:is\s*[:：]?|[:：=]|は)\s*\S{3,}/gi},
 {id:'urltoken',name:'Link with a token or key in it',re:/https?:\/\/\S+[?&](?:token|access_token|api_key|apikey|key|sig|signature|auth|code)=[^\s&]{8,}/gi}
];
function findCards(text){
 var out=[],m,re=/\b(?:\d[ -]?){13,19}\b/g;
 while((m=re.exec(text))){var d=m[0].replace(/\D/g,'');if(d.length>=13&&d.length<=19&&luhn(d)&&/^[3-6]/.test(d)&&!/^(\d)\1+$/.test(d))out.push(d)}
 return out;
}
var MONEY_AMT=/(?:[$€£¥￥]\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:USD|JPY|EUR|GBP|dollars?|yen)\b|\d[\d,]*\s?(?:円|万円|ドル))/gi;
var COMMIT=/\b(?:we|i|i'll|we'll)\s+(?:will|can|shall|promise to|agree to|guarantee(?: to)?)\s+(?:pay|refund|reimburse|cover|waive|credit|compensate|send you|transfer|wire|discount|give you)|\b(?:full refund|money[- ]back|guarantee[ds]?|we accept (?:the|your) (?:terms|offer|contract)|i accept (?:the|your) (?:terms|offer)|i agree to|we agree to|binding|signed? (?:the|this) contract|settle(?:ment)?|waive (?:the|all|any)|liable|liability|at no (?:extra )?cost|free of charge)\b|返金(?:します|いたします)|お支払いします|保証します|無料で|同意します|契約します/gi;
var ATTACH=/\b(?:attached|attachment|attaching|enclosed|see the (?:file|pdf|doc)|i(?:'ve| have) attached)\b|添付/gi;
var FILEREF=/\b[\w-]+\.(?:pdf|docx?|xlsx?|csv|pptx?|zip|png|jpe?g)\b/gi;
var AI_ID=/\b(?:as an ai|as a (?:large )?language model|i(?:'m| am) an ai|ai assistant|i cannot browse|my training data|knowledge cutoff|i do not have (?:personal )?(?:opinions|feelings)|chatgpt|claude|gemini)\b|AIとして|AIアシスタント/gi;
var BEHALF=/\b(?:on behalf of|sent by (?:my|an?) (?:assistant|agent|bot)|my (?:ai )?assistant (?:here|will)|this (?:email|message) was (?:written|drafted|generated))\b|代理で/gi;
var PLACEHOLDER=/\[(?:your|insert|recipient|name|company|date|link|xx+)[^\]]{0,30}\]|\{\{?\s*\w+\s*\}?\}|<(?:your|insert|name|recipient)[^>]{0,30}>|\bTODO\b|\bXXX+\b|lorem ipsum|〇〇|○○/gi;
var MANY_HINT=/\breply[- ]?all\b|\b(?:everyone|all-?staff|allstaff|all-hands|team|staff|announce|list|group)@/gi;
var PERSONAL=/\b(?:date of birth|DOB|passport (?:no|number)|social security|SSN|my number|bank account|routing number|IBAN|sort code)\b|マイナンバー|口座番号|生年月日|旅券番号|パスポート番号/gi;
function all(re,t){re.lastIndex=0;var o=t.match(re)||[];re.lastIndex=0;return uniq(o.map(function(x){return x.trim()}))}
function domainOf(e){return lc(e).split('@')[1]||''}
function parseIntended(s){
 var toks=String(s||'').split(/[\s,;]+/).map(lc).filter(Boolean),emails=[],domains=[];
 toks.forEach(function(t){t=t.replace(/^<|>$/g,'');if(/@.+\./.test(t)&&t.indexOf('@')>0)emails.push(t);else if(/^@?[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(t))domains.push(t.replace(/^@/,''))});
 return {emails:uniq(emails),domains:uniq(domains)};
}
function check(input){
 input=input||{};var text=String(input.draft||''),p=parseHeaders(text),h=p.headers,flags=[];
 function add(level,id,title,detail,fix){flags.push({level:level,id:id,title:title,detail:detail,fix:fix})}
 var recips=uniq(h.to.concat(h.cc,h.bcc));
 var bodyEmails=uniq(all(EMAIL,p.body).map(lc));
 var intended=parseIntended(input.intended);
 // 1. recipients
 if(intended.emails.length||intended.domains.length){
  if(!recips.length&&!input.noHeaders){add('MED','no-recipients','No To/Cc/Bcc lines found','You gave intended recipients, but the draft has no To:/Cc:/Bcc: lines, so the recipient list could not be compared.','Paste the To:, Cc: and Bcc: lines from the agent\'s draft above the message, then check again.')}
  var extra=recips.filter(function(e){return intended.emails.indexOf(e)<0&&intended.domains.indexOf(domainOf(e))<0});
  if(extra.length)add('HIGH','extra-recipients','Recipients you did not list','The draft goes to '+extra.length+' address'+(extra.length>1?'es':'')+' that '+(extra.length>1?'are':'is')+' not in your intended list: '+extra.join(', '),'Remove '+extra.join(', ')+' unless you really want '+(extra.length>1?'them':'it')+' on this message.');
  var missing=intended.emails.filter(function(e){return recips.length&&recips.indexOf(e)<0});
  if(missing.length)add('MED','missing-recipients','Intended recipient missing','These intended recipients are not on the draft: '+missing.join(', '),'Add '+missing.join(', ')+' or confirm leaving them off is deliberate.');
 }
 var bccOnly=h.bcc.filter(function(e){return h.to.indexOf(e)<0&&h.cc.indexOf(e)<0});
 if(bccOnly.length)add('MED','bcc','Hidden (Bcc) recipients','Bcc: '+bccOnly.join(', ')+'. Recipients will not see these addresses; a reply-all from a Bcc recipient can expose them.','Check every Bcc address is intended. Agents sometimes add a Bcc to "keep you in the loop" or to a tracking address.');
 var doms=uniq(recips.map(domainOf));
 if(recips.length>=6)add('MED','many','Many recipients ('+recips.length+')','Large recipient lists make reply-all storms and accidental disclosure more likely.','Cut the list to the people who must act, or send it as Bcc / a separate message to each person.');
 else if(doms.length>=3)add('LOW','domains','Recipients at '+doms.length+' different organisations','Domains: '+doms.join(', ')+'. Check nothing in the message is meant for only one of them.','Read the message as each organisation would; split it if part of it is internal.');
 var lists=all(MANY_HINT,text);
 if(lists.length)add('MED','reply-all','Reply-all or group address','Found: '+lists.join(', ')+'. One message reaches a whole group.','Confirm the group address is right, or reply only to the sender.');
 if(bodyEmails.length&&!recips.length&&!intended.emails.length)add('LOW','body-emails','Email addresses inside the message','Addresses in the text: '+bodyEmails.slice(0,8).join(', ')+(bodyEmails.length>8?' ...':'')+'. The agent may have copied someone else\'s contact details into this message.','Check you are allowed to share each address with this recipient.');
 // 2. secrets
 SECRETS.forEach(function(s){var f=all(s.re,text);if(f.length)add('HIGH','secret-'+s.id,s.name+' in the message','Found '+f.length+': '+f.map(mask).join(', ')+'. Anyone who receives (or is forwarded) this message can use it.','Delete it from the draft. If it was already sent or pasted anywhere, rotate / revoke it now.')});
 var cards=findCards(text);
 if(cards.length)add('HIGH','card','Card number','Found '+cards.length+' number'+(cards.length>1?'s':'')+' that look like payment card numbers ('+cards.map(function(d){return '****'+d.slice(-4)}).join(', ')+').','Never send full card numbers by email or chat. Remove it and use the payment provider\'s secure link.');
 var pers=all(PERSONAL,text);
 if(pers.length)add('MED','personal','Personal or bank details mentioned','Mentions: '+pers.join(', ')+'.','Check the recipient really needs this, and send ID numbers or bank details through a secure channel, not plain email.');
 // 3. money / legal promises
 var commits=all(COMMIT,text),amts=all(MONEY_AMT,text);
 if(commits.length)add(amts.length?'HIGH':'MED','promise','Money or legal promise','Wording: "'+commits.slice(0,5).join('", "')+'"'+(amts.length?' with amounts '+amts.slice(0,5).join(', '):'')+'. An email can count as an offer, acceptance or admission.','Make sure you (not the agent) decided this. If not, soften it ("we will look into ...") or remove it before sending.');
 else if(amts.length)add('LOW','amounts','Amounts mentioned','Amounts: '+amts.slice(0,6).join(', ')+'.','Check each amount, currency and date against the source (invoice, quote, booking).');
 // 4. attachments
 var att=all(ATTACH,text),files=all(FILEREF,text);
 if(att.length||files.length)add('MED','attachment','Attachment mentioned','The message says: '+att.concat(files).slice(0,6).join(', ')+'. Agents often mention a file they did not attach, or attach the wrong one.','Open the actual attachment before sending: right file, right version, no hidden sheets or comments, and nothing meant only for you.');
 // 5. identity / placeholders
 var ph=all(PLACEHOLDER,text);
 if(ph.length)add('HIGH','placeholder','Unfilled placeholder','Found: '+ph.slice(0,6).join(', ')+'.','Fill in or delete every placeholder. A message with "[Your Name]" in it shows it was not checked.');
 var ai=all(AI_ID,text);
 if(ai.length)add('MED','ai-identity','AI wording in the message','Found: "'+ai.join('", "')+'". This will read as machine-written or reveal the tool used.','Remove AI self-references, or say plainly that an assistant drafted it if you want to be open about it.');
 var beh=all(BEHALF,text);
 if(beh.length)add('LOW','behalf','"On behalf of" / sent-as wording','Found: "'+beh.join('", "')+'".','Check the recipient knows who is speaking. If the agent sends as you, the words are yours: read them as if you typed them.');
 if(text.trim().length<20)add('MED','empty','Very short or empty message','The draft is under 20 characters.','Paste the full draft, including To/Cc lines.');
 var order={HIGH:0,MED:1,LOW:2};flags.sort(function(a,b){return order[a.level]-order[b.level]});
 var n={HIGH:0,MED:0,LOW:0};flags.forEach(function(f){n[f.level]++});
 var verdict=n.HIGH?'DO NOT SEND YET':n.MED?'CHECK BEFORE SENDING':'NO RED FLAGS FOUND';
 var lines=['Agent Outbox Check: '+verdict];if(h.subject)lines.push('Subject: '+h.subject);lines.push('Recipients: '+(recips.length?recips.length+' ('+recips.join(', ')+')':'none found in the paste'),'Flags: '+n.HIGH+' high, '+n.MED+' medium, '+n.LOW+' low','');
 if(flags.length){lines.push('Fix before sending:');flags.forEach(function(f,i){lines.push((i+1)+'. ['+f.level+'] '+f.title+': '+f.fix)})}else lines.push('Nothing matched our checks. Still read it once yourself: tone, facts and dates are not checked.');
 lines.push('','Pattern checks only, not legal or security advice. Free checker, runs in your browser: https://akiba-labs.github.io/agent-outbox-check/');
 return {verdict:verdict,counts:n,recipients:{to:h.to,cc:h.cc,bcc:h.bcc,all:recips},subject:h.subject,flags:flags,summary:lines.join('\n')};
}
var api={check:check,parseHeaders:parseHeaders,findCards:findCards,luhn:luhn,mask:mask,SECRETS:SECRETS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AOC=api;
})(this);
