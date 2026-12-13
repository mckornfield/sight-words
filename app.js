(function(){
var $=s=>document.querySelector(s);
var LISTS=WQ.LISTS;
var SAME=[["to","two","too","2"],["for","four","4","fore"],["one","won","1"],["see","sea","c"],["blue","blew"],["i","eye","aye","hi"],["here","hear"],["no","know"],["be","bee","b"],["red","read","reed","wed","rad","ret","rid","bred"],["the","thee","thuh","tha","da","duh","de","dee","zuh"],["yellow","yello","yella","yelo","hello","jello","mellow","fellow"],["you","u","ewe"],["ate","eight","8"],["there","their","they're"],["by","buy","bye"],["we","wee"],["new","knew"],["our","hour","are"],["are","r"],["so","sew","sow"],["would","wood"],["right","write"],["three","3"],["a","uh","ah","ay","eh","hey"],["why","y"],["oh","o"],["i","ai","high"],["in","inn","n","en"],["we","wii"],["you","yu","yo"]];
var NAMES={unicorn:["Sparkle","Moonbeam","Clover","Twinkle","Pebble","Starla","Honeydew","Glimmer","Bluebell","Comet","Taffy","Willow"],hero:["Captain Zoom","Bolt Girl","Iron Owl","Night Kitty","Rocket Rex","Tidal Tess","Blaze","Captain Comet","Shadow Fox","Mega Mo","Pixel Pal","Thunder Jo"],critter:["Flambit","Splashtail","Leafkin","Zappy","Pebblet","Frostling","Bloomby","Gusto","Ember","Mossy","Sparkit","Puddlo"]};
var st={words:{},world:"critter",lists:["pre"],custom:"",stickers:[],streak5:0,auto:true,tricks:[]};
var adv=null,cur="",last="",judged=false,sortBy="trouble";

/* ---------- storage ---------- */
var LK="wordquest-v1";
try{const s=JSON.parse(localStorage.getItem(LK)||"null");if(s)st=Object.assign(st,s)}catch(e){}
function saveLocal(){try{localStorage.setItem(LK,JSON.stringify(st))}catch(e){}}
var key=w=>"w_"+w.toLowerCase().replace(/[^a-z0-9]/g,"_");
function saveWord(w){saveLocal()}
function saveMeta(){saveLocal()}

/* ---------- word pool ---------- */
function pool(){
  let p=[];st.lists.forEach(k=>LISTS[k]&&(p=p.concat(LISTS[k].w.split(" "))));
  p=p.concat(st.custom.split(/[\s,]+/).filter(Boolean));
  return [...new Set(p)].length?[...new Set(p)]:LISTS.pre.w.split(" ");
}
function rec(w){return st.words[w]||(st.words[w]={word:w,right:0,wrong:0,streak:0,last:0,box:0,due:0})}
/* Spaced repetition (Leitner boxes). Each word has box 0-6 and a due time. Right: up one box, and it comes back later
   (1 min, 10 min, 1 day, 3 days, 1 week, 3 weeks). Wrong: back to box 0, due now. Box 3+ is "Got it".
   Saves from before this have no box, so it is worked out from the old streak. */
var GAPS=[0,6e4,6e5,864e5,2592e5,6048e5,18144e5];
function bx(r){
  if(r.box===undefined){r.box=r.streak>=3?3:Math.min(r.streak||0,2);r.due=r.last?r.last+GAPS[r.box]:0}
  return r.box;
}
function pick(){
  const now=Date.now(),all=pool(),p=all.filter(w=>w!==last||all.length<2);
  const due=p.filter(w=>{const r=st.words[w];return !r||(bx(r),r.due<=now)});
  if(!due.length){ // nothing is due yet: take the one that is due soonest
    return p.slice().sort((a,b)=>st.words[a].due-st.words[b].due)[0];
  }
  const wt=due.map(w=>{const r=st.words[w];if(!r)return 1.6;
    const late=Math.min(2,(now-r.due)/864e5); // longer overdue = more likely
    return 1+r.wrong*.4+(r.box===0?1:0)+late});
  let t=wt.reduce((a,b)=>a+b,0)*Math.random();
  for(let i=0;i<due.length;i++){t-=wt[i];if(t<=0)return due[i]}
  return due[0];
}
// Missed words come back after a few other words (this session only; long-term weighting is in pick()).
var redo=[];
function dueRedo(){
  redo.forEach(r=>r.n--);
  const ok=pool(),r=redo.find(r=>r.n<=0&&ok.includes(r.w)&&r.w!==cur);
  if(r)redo=redo.filter(x=>x!==r);
  return r&&r.w;
}
function next(){
  clearTimeout(adv);stopListening();last=cur;cur=dueRedo()||pick();judged=false;
  const el=$("#word");el.textContent=cur;el.classList.remove("pop","shake");
  $("#fb").textContent="";$("#heard").textContent="";
  $("#jlab").textContent="Grown-up: did she read it?";
  autoListen(700);
}
// Hands-free: start the mic on its own, once she has tapped Say it! herself (browsers need that first tap).
var autoT=null,micUsed=false;
function autoListen(ms){
  clearTimeout(autoT);if(!st.handsFree||!micUsed||!SR)return;
  autoT=setTimeout(()=>{if(!listening&&!recog&&$("#prize").style.display!=="grid"&&!speechSynthesis.speaking)listen(false)},ms);
}

/* ---------- judging ---------- */
var norm=s=>s.toLowerCase().replace(/[^a-z0-9' ]/g," ").split(/\s+/).filter(Boolean);
function lev(a,b){const d=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){let p=d[0];d[0]=i;for(let j=1;j<=b.length;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]==b[j-1]?0:1));p=t}}return d[b.length]}
function matches(text,w){
  var t=w.toLowerCase(),g=[t];
  SAME.forEach(x=>{if(x.indexOf(t)>=0)g=g.concat(x)});
  var toks=norm(text),cands=toks.length>1?toks.concat([toks.join("")]):toks; // "yell low" also tried as "yelllow"
  var tol=t.length>=6?2:t.length>=5?1:0; // longer words forgive more slips
  return cands.some(h=>g.indexOf(h)>=0||(tol>0&&lev(h,t)<=tol));
}
function score(ok){
  if(judged)return;judged=true;
  const r=rec(cur);r.last=Date.now();redo=redo.filter(x=>x.w!==cur);
  let learned=false;
  bx(r);
  if(ok){r.right++;r.streak++;st.streak5++;r.box=Math.min(r.box+1,GAPS.length-1);r.due=Date.now()+GAPS[r.box];learned=r.box>=3&&unlockTrick(cur)}
  else{r.wrong++;r.streak=0;r.box=0;r.due=Date.now();redo.push({w:cur,n:3})}
  saveWord(cur);
  const el=$("#word");
  if(ok){
    el.classList.add("pop");$("#fb").textContent=pickOne(["Awesome!","You got it!","Super reader!","Yes!","Amazing!","Way to go!"]);
    $("#fb").style.color="var(--ok)";ding(true);burst(40);petCheer();
    if(learned){const w0=cur;
      if(isMod(w0))$("#fb").textContent="New helper word: “"+w0+"”! It changes a trick.";
      else{$("#fb").textContent="New pet trick: “"+w0+"”!";if(st.streak5>=need())pendingTrick=w0;else setTimeout(()=>doTrick(w0),1000)}}
    $("#jlab").textContent="Counted right. Tap ✗ if it was really a miss.";
    dots();
    if(st.streak5>=need()){st.streak5=0;setTimeout(prize,900)}else adv=setTimeout(next,1600);
  }else{
    el.classList.add("shake");$("#fb").textContent="Nice try! This word is “"+cur+"”.";
    $("#fb").style.color="var(--no)";ding(false);
    $("#jlab").textContent="Counted as a miss. Tap ✓ if she really got it.";
    if(st.auto)setTimeout(()=>{if(!listening)say()},900); // give iOS time to release the mic
    adv=setTimeout(next,st.auto?3200:2200); // move on; ✓ cancels this if she really got it
  }
  saveMeta();renderParent();
}
function undo(ok){ // grown-up override after an automatic call
  const r=rec(cur);clearTimeout(adv);
  if(ok){r.wrong=Math.max(0,r.wrong-1);judged=false;score(true)}
  else{r.right=Math.max(0,r.right-1);st.streak5=Math.max(0,st.streak5-1);judged=false;score(false);dots()}
}
var pickOne=a=>a[Math.floor(Math.random()*a.length)];

/* ---------- speech ---------- */
var startNote=null,netTries=0,heard="",timer=null,watchdog=null,listening=false,gotIt=false,deadline=0,errMsg=null;
var SR=window.SpeechRecognition||window.webkitSpeechRecognition;var recog=null;
var DEBUG=/debug/.test(location.hash);
function dbg(m){if(!DEBUG)return;const el=$("#dbg");el.hidden=false;el.textContent=(new Date().toLocaleTimeString()+"  "+m+"\n"+el.textContent).slice(0,5000)}
function micUI(on){listening=on;const b=$("#say");b.classList.toggle("live",on);b.setAttribute("aria-pressed",on);b.querySelector("span").textContent=on?"Listening…":"Say it!"}
function listen(tap){
  if(tap){micUsed=true;clearTimeout(autoT)}
  if(!SR){const m=/OS (\d+)[_.](\d+)/.exec(navigator.userAgent);$("#heard").textContent=m?"This device's Safari (iOS/iPadOS "+m[1]+"."+m[2]+") is too old to listen. It needs 14.5 or newer: Settings → General → Software Update. Meanwhile a grown-up can open Grown-ups and tap ✓ / ✗.":"This browser can't listen. Try Safari or Chrome. Grown-ups can open Grown-ups and tap ✓ / ✗.";return}
  if(listening&&recog){finish();return} // second tap = "I'm done talking"
  try{if(speechSynthesis.speaking)speechSynthesis.cancel()}catch(e){}
  heard="";gotIt=false;errMsg=null;netTries=0;deadline=Date.now()+7000;
  $("#heard").textContent="Starting the mic… (tap Allow if asked)";
  if(!start())$("#heard").textContent="Mic couldn't start. Tap again.";
  clearTimeout(startNote);startNote=setTimeout(()=>{if(!listening&&recog&&!heard)$("#heard").textContent="Still waiting for the mic. If no Allow box appeared: Settings → Safari → Microphone should be Ask or Allow, and Settings → General → Keyboard → Enable Dictation should be on."},5000);
}
function start(){
  const r=recog=new SR();r.lang="en-US";r.interimResults=true;r.maxAlternatives=5;r.continuous=false;
  r.onstart=()=>{if(r!==recog)return;dbg("start");clearTimeout(startNote);micUI(true);$("#heard").textContent="Listening… read the word!"};
  r.onresult=e=>{
    if(r!==recog)return;
    let disp="",alts=[],fin=false;
    for(const x of e.results){disp+=x[0].transcript+" ";fin=fin||x.isFinal;for(let k=0;k<x.length;k++)alts.push(x[k].transcript)}
    dbg((fin?"final: ":"interim: ")+alts.join(" | "));
    heard=disp.trim();if(heard)$("#heard").textContent="I heard: “"+heard+"”";
    if(!gotIt&&alts.some(a=>matches(a,cur))){gotIt=true;stopListening();hit()}
  };
  r.onerror=e=>{
    if(r!==recog)return;dbg("error: "+e.error);
    const m={"not-allowed":"Mic permission is off. Allow the microphone for this site in your browser settings, or tap ✓ / ✗.","service-not-allowed":"Speech recognition is off. On iPhone/iPad, turn on Dictation in Settings → General → Keyboard.","no-speech":"","aborted":"","audio-capture":"No microphone found.","network":"The speech service couldn't be reached. Check the internet, turn off any VPN or content blocker for this site, and make sure Siri & Dictation are on. Grown-ups can tap ✓ / ✗."}[e.error];
    if(e.error==="network"&&netTries++<1){dbg("network: retrying once");return} // often a one-off blip
    if(m)errMsg=m;else if(m===undefined)errMsg="Mic error: "+e.error;
  };
  r.onend=()=>{if(r!==recog)return;dbg("end");ended()};
  try{r.start()}catch(e){dbg("start failed: "+e.message);recog=null;return false}
  clearTimeout(timer);timer=setTimeout(finish,Math.max(500,deadline-Date.now()));
  return true;
}
// Stop listening and judge what was heard. Some browsers (iOS) occasionally never fire "end", so force it.
function finish(){
  if(!recog)return;const r=recog;deadline=0;clearTimeout(timer);
  try{r.stop()}catch(e){}
  clearTimeout(watchdog);watchdog=setTimeout(()=>{if(r===recog){dbg("no end event, forcing");recog=null;try{r.abort()}catch(e){};idle()}},1500);
}
// The recognizer ended by itself. Safari and Chrome stop after a short pause, often before a
// young reader has started, so keep listening until the deadline if nothing was heard yet.
function ended(){
  clearTimeout(watchdog);
  if(!heard.trim()&&!errMsg&&Date.now()<deadline-800){dbg("restart");if(start())return}
  recog=null;idle();
}
// Drop the current recognizer without judging (new word, or the app is about to talk).
function stopListening(){
  if(!recog)return;const r=recog;recog=null;deadline=0;
  clearTimeout(timer);clearTimeout(watchdog);micUI(false);
  try{r.abort()}catch(e){}
}
function idle(){
  micUI(false);clearTimeout(timer);clearTimeout(watchdog);clearTimeout(startNote);
  if(gotIt)return;
  if(errMsg){$("#heard").textContent=errMsg;return}
  if(!heard.trim()){$("#heard").textContent="I didn't hear anything. Try again, a little louder!";return}
  if(judged){$("#fb").textContent="So close! Tap Hear it, then try again.";return}
  score(false);
}
function hit(){
  if(!judged){score(true);return}
  // Got it on a retry after a miss: cheer, but leave the scores as they were.
  const el=$("#word");el.classList.remove("shake");el.classList.add("pop");
  $("#fb").textContent="Yes! That's it!";$("#fb").style.color="var(--ok)";ding(true);burst(20);
  clearTimeout(adv);adv=setTimeout(next,1600);
}
// iOS only lets sound and speech start from a tap, so warm both up on the first touch.
var unlocked=false;
function unlockAudio(){
  try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state!=="running")ac.resume()}catch(e){}
  if(unlocked)return;unlocked=true;
  try{const u=new SpeechSynthesisUtterance(" ");u.volume=0;speechSynthesis.speak(u)}catch(e){}
  try{voice.muted=true;voice.src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";const p=voice.play();if(p&&p.catch)p.catch(()=>{});voice.onended=null;setTimeout(()=>{voice.pause();voice.muted=false},120)}catch(e){}
}
document.addEventListener("pointerdown",unlockAudio,{capture:true});

/* ---------- voice ---------- */
// Recorded voice: audio/<word>.mp3 files listed in audio/manifest.json (made with tools/record.py). Missing words use the computer voice.
var recorded={v:0,files:[]},voice=new Audio();
fetch("audio/manifest.json").then(r=>r.ok?r.json():null).then(j=>{if(j&&j.files)recorded=j}).catch(()=>{});
function say(retry){
  stopListening(); // or the recognizer hears the app read the word and counts it
  const w=cur,an=WQ.audioName(w);
  if(recorded.files.indexOf(an)>=0){
    try{speechSynthesis.cancel()}catch(e){}
    let fell=false; // load error and play() rejection can both fire: fall back once only
    const fallback=(why,forget)=>{if(fell)return;fell=true;dbg(why);if(forget)recorded.files=recorded.files.filter(f=>f!==an);if(cur===w)speakAloud(w,retry)};
    voice.onerror=()=>fallback("recording failed, using computer voice",true);
    voice.src="audio/"+an+".mp3?v="+recorded.v;
    const p=voice.play();dbg("play recording: "+an);
    if(p&&p.catch)p.catch(e=>fallback("recording blocked: "+e.name,e.name!=="NotAllowedError"));
    return;
  }
  speakAloud(w,retry);
}
function speakAloud(w,retry){
  try{
    const ss=speechSynthesis;
    if(ss.speaking||ss.pending)ss.cancel(); // iOS can drop speak() right after an unneeded cancel()
    if(ss.paused)ss.resume();
    const u=new SpeechSynthesisUtterance(w);u.lang="en-US";u.rate=.8;u.volume=1;
    let started=false;
    u.onstart=()=>{started=true;dbg("speak: start")};
    u.onend=()=>dbg("speak: end");
    u.onerror=e=>dbg("speak: error "+e.error);
    ss.speak(u);dbg("speak: “"+w+"”");
    // iOS sometimes swallows speech just after the mic turns off: try once more.
    if(!retry)setTimeout(()=>{if(!started&&!listening&&cur===w){dbg("speak: didn't start, retrying");ss.cancel();speakAloud(w,true)}},1500);
  }catch(e){dbg("speak failed: "+e.message)}
}

/* ---------- sounds + confetti ---------- */
var ac=null;
function ding(ok){
  try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();
    const notes=ok?[523,659,784,1046]:[330,262];
    notes.forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type="triangle";o.frequency.value=f;g.gain.setValueAtTime(.15,ac.currentTime+i*.09);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+i*.09+.3);o.connect(g).connect(ac.destination);o.start(ac.currentTime+i*.09);o.stop(ac.currentTime+i*.09+.32)})}catch(e){}
}
var cv=$("#fx"),cx=cv.getContext("2d");var parts=[];
function burst(n){
  if(matchMedia("(prefers-reduced-motion:reduce)").matches)return;
  cv.width=innerWidth;cv.height=innerHeight;
  const cs=getComputedStyle(document.body),cols=["--main","--sup","--acc"].map(v=>cs.getPropertyValue(v).trim());
  for(let i=0;i<n;i++)parts.push({x:innerWidth/2,y:innerHeight*.35,vx:(Math.random()-.5)*14,vy:-Math.random()*12-4,c:pickOne(cols),s:6+Math.random()*8,r:Math.random()*6,l:90});
  if(parts.length===n)requestAnimationFrame(tick);
}
function tick(){
  cx.clearRect(0,0,cv.width,cv.height);
  parts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.45;p.r+=.2;p.l--;cx.save();cx.translate(p.x,p.y);cx.rotate(p.r);cx.fillStyle=p.c;cx.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);cx.restore()});
  parts=parts.filter(p=>p.l>0&&p.y<cv.height+20);
  if(parts.length)requestAnimationFrame(tick);else cx.clearRect(0,0,cv.width,cv.height);
}

/* ---------- original sticker characters ---------- */
var PAL=[["#ff8fc7","#ffd23f","#7fd4ff"],["#b48cff","#ff9a3c","#7fe0b0"],["#7fd4ff","#ff6fa1","#ffe37a"],["#9be37a","#c48bff","#ffb3d1"],["#ffb86b","#6fb8ff","#ff7a7a"],["#f5f5ff","#ff8fc7","#9ad0ff"]];
function sticker(world,i){
  const [a,b,c]=PAL[i%PAL.length],v=Math.floor(i/PAL.length)+i;
  const eyes=`<circle cx="48" cy="66" r="6" fill="#2a1a33"/><circle cx="72" cy="66" r="6" fill="#2a1a33"/><circle cx="50" cy="64" r="2" fill="#fff"/><circle cx="74" cy="64" r="2" fill="#fff"/><path d="M54 78q6 6 12 0" stroke="#2a1a33" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="40" cy="76" r="5" fill="#ff7aa8" opacity=".5"/><circle cx="80" cy="76" r="5" fill="#ff7aa8" opacity=".5"/>`;
  if(world==="unicorn"){
    const mane=[b,c,"#ff8fc7","#b48cff"].map((m,k)=>`<circle cx="${34+k*4}" cy="${40+k*12}" r="12" fill="${m}"/>`).join("");
    return `<svg viewBox="0 0 120 120"><circle cx="60" cy="62" r="40" fill="${a}"/>${mane}<path d="M78 30l8-16 2 20z" fill="${a}"/><path d="M56 30l6-28 6 28z" fill="${v%2?"#ffd23f":"#fff2a8"}" stroke="#e0a800" stroke-width="1.5"/><path d="M58 20h8M57 25h10" stroke="#e0a800" stroke-width="1.5"/>${eyes}${v%3==0?`<path d="M92 92l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z" fill="${b}"/>`:""}</svg>`;
  }
  if(world==="hero"){
    return `<svg viewBox="0 0 120 120"><path d="M30 60L14 112h92L90 60z" fill="${b}"/><rect x="34" y="80" width="52" height="34" rx="14" fill="${c}"/><path d="M60 88l4 8 8 1-6 5 2 8-8-4-8 4 2-8-6-5 8-1z" fill="#ffd23f"/><circle cx="60" cy="58" r="30" fill="#ffd9b8"/><path d="M30 52q30-34 60 0v-8q-30-30-60 0z" fill="${a}"/><path d="M32 60q28-10 56 0v12q-28-8-56 0z" fill="${a}"/>${eyes.replace(/r="6" fill="#2a1a33"/g,'r="5" fill="#fff"').replace(/r="2" fill="#fff"/g,'r="2.5" fill="#2a1a33"')}</svg>`;
  }
  const ears=[`<path d="M36 40L30 10 54 32z" fill="${a}"/><path d="M84 40l6-30-24 22z" fill="${a}"/>`,`<circle cx="36" cy="32" r="14" fill="${a}"/><circle cx="84" cy="32" r="14" fill="${a}"/>`,`<path d="M60 22q-14-18 0-20q14 2 0 20z" fill="${b}"/>`][v%3];
  const tails=[`<path d="M96 80q18-6 14-28q-6 12-12 8q4 10-6 14z" fill="#ff7a3c"/>`,`<path d="M96 84q20 0 18-20q-10 4-12 0z" fill="#3ec5ff"/>`,`<path d="M96 82l10-6-4 10 12-4-14 18z" fill="#ffd23f"/>`,`<ellipse cx="104" cy="72" rx="10" ry="16" fill="#4cc36b" transform="rotate(30 104 72)"/>`][i%4];
  return `<svg viewBox="0 0 120 120">${tails}${ears}<ellipse cx="60" cy="70" rx="40" ry="36" fill="${a}"/><ellipse cx="60" cy="86" rx="22" ry="16" fill="${c}" opacity=".7"/>${eyes}</svg>`;
}
var sname=(w,i)=>NAMES[w][i%12]+(i>=12?" "+(Math.floor(i/12)+1):"");

/* ---------- render ---------- */
/* Each new friend takes a bit more: 10 right answers for the first, then 2 more each time (up to 24). */
function need(){return Math.min(24,10+2*st.stickers.length)}
function dots(){$("#dots").innerHTML=Array.apply(null,Array(need())).map(function(_,i){return i}).map(i=>`<i class="${i<st.streak5?"on":""}"></i>`).join("")}
function book(){
  const mine=st.stickers.filter(s=>s.w===st.world),pp=petSticker();
  const slots=Math.max(6,mine.length+1);
  $("#book").innerHTML=Array.from({length:slots},(_,i)=>{
    const s=mine[i];
    return s?`<button class="st${pp&&pp.w===s.w&&pp.i===s.i?" pet":""}" data-w="${s.w}" data-i="${s.i}" aria-label="Make ${sname(s.w,s.i)} my pet">${sticker(s.w,s.i)}<div>${pp&&pp.w===s.w&&pp.i===s.i?"★ My pet":sname(s.w,s.i)}</div></button>`:`<div class="st lock">${sticker(st.world,i).replace(/fill="#[0-9a-f]{3,6}"/gi,'fill="currentColor"')}<div>???</div></div>`;
  }).join("");
  $("#booknote").textContent=`${st.stickers.length} friend${st.stickers.length==1?"":"s"} found. ${need()-st.streak5} more right word${need()-st.streak5==1?"":"s"} to find the next one!`+(st.stickers.length?" Tap a friend to make it your pet.":"");
}

/* ---------- pet: a sticker that hops around under the card ---------- */
var petT=null,petX=0,lastPrize=null;
function petSticker(){const p=st.pet;if(p&&NAMES[p.w]&&st.stickers.some(s=>s.w===p.w&&s.i===p.i))return p;return st.stickers[st.stickers.length-1]||null}
function renderPet(){
  const el=$("#pet"),p=petSticker();clearTimeout(petT);
  $(".stage").classList.toggle("haspet",!!p);el.hidden=!p;
  if(!p)return;
  el.querySelector("i").innerHTML=sticker(p.w,p.i);el.title=sname(p.w,p.i);
  petT=setTimeout(petHop,600);
}
function petHop(){
  const el=$("#pet"),max=Math.max(0,el.parentElement.clientWidth-96),x=Math.round(Math.random()*max);
  el.classList.toggle("flip",x<petX);petX=x;el.style.transform=`translateX(${x}px)`;el.classList.add("moving");
  petT=setTimeout(()=>{el.classList.remove("moving");petT=setTimeout(petHop,1500+Math.random()*2500)},1350);
}
function petCheer(){const el=$("#pet");if(el.hidden)return;el.classList.remove("cheer");void el.offsetWidth;el.classList.add("cheer")}
function setPet(w,i){st.pet={w,i};saveMeta();book();renderPet()}

/* ---------- pet tricks: read a word right 3 times in a row ("Got it") to teach your pet a trick ---------- */
var TRICKS={
 run:{fx:"dash",legs:4,ms:300},go:{fx:"dash",legs:2,ms:240},come:{fx:"dash",legs:2,ms:320},
 jump:{fx:"bigjump",n:3},
 fly:{fx:"float"},up:{fx:"float"},down:{fx:"chomp"},eat:{fx:"chomp"},play:{fx:"spin"},stop:{fx:"freeze"},
 look:{fx:"look"},see:{fx:"look"},yes:{fx:"nod"},no:{fx:"shake"},please:{fx:"nod",emoji:"🙏"},
 funny:{fx:"dance",emoji:"😂"},pretty:{fx:"spin",emoji:"✨"},good:{fx:"bigjump",n:1,emoji:"👍"},thank:{fx:"nod",emoji:"💖"},
 red:{fx:"dance",color:"#ff3b3b"},blue:{fx:"dance",color:"#2f8bff"},yellow:{fx:"dance",color:"#ffd23f"},
 black:{fx:"dance",color:"#3a2a44"},brown:{fx:"dance",color:"#b5733a"},white:{fx:"dance",color:"#ffffff"}
};
/* Modifiers change a trick instead of being one: tap "three", then "run" = run three times. */
var MODS={one:{n:1},two:{n:2},three:{n:3},four:{n:4},big:{sz:1.7},little:{sz:.6}};
/* Little function words get no trick at all. */
var NOTRICK=("a an and as at am are be by for from had has he her him his i in is it me my of on or our she so that the they them then this to too we was were what when where who will with you there here but").split(" ");
var isMod=w=>MODS.hasOwnProperty(String(w).toLowerCase());
var hasTrick=w=>NOTRICK.indexOf(String(w).toLowerCase())<0;
var picked=[]; // modifiers switched on, waiting for a trick
var GENERIC=["spin","dance","bigjump","look","grow","nod","shake","chomp"]; // every other word still gets one
function trickFor(w){
  const t=TRICKS[String(w).toLowerCase()];if(t)return t;
  let h=0;for(let k=0;k<w.length;k++)h=(h*31+w.charCodeAt(k))%997;return {fx:GENERIC[h%GENERIC.length]};
}
var esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
var tricking=false,trickT=null,endT=null,pendingTrick=null;
function unlockTrick(w){if(!hasTrick(w)||st.tricks.indexOf(w)>=0)return false;st.tricks.push(w);renderTricks();return true}
function seedTricks(){ // words already at "Got it" in an older save count too
  if(!Array.isArray(st.tricks))st.tricks=[];
  Object.keys(st.words).forEach(w=>{if(bx(st.words[w])>=3&&hasTrick(w)&&st.tricks.indexOf(w)<0)st.tricks.push(w)});
  st.tricks=st.tricks.filter(hasTrick);
}
function renderTricks(){
  $("#tricksec").hidden=!st.tricks.length;
  const acts=st.tricks.filter(w=>!isMod(w)),mods=st.tricks.filter(isMod);
  picked=picked.filter(w=>mods.indexOf(w)>=0);
  $("#tricknote").textContent=picked.length?"“"+picked.join(" ")+"” is on. Now tap a trick!":st.tricks.length+" learned. Tap a word to see your pet do it! "+(mods.length?"Helper words (dashed) change the next trick: tap one, then a trick. ":"")+"Read a word right 3 times, on different visits, to teach a new one.";
  $("#tricks").innerHTML=acts.map(w=>`<button class="chip" data-w="${esc(w)}">${esc(w)}</button>`).join("")+
    mods.map(w=>`<button class="chip mod${picked.indexOf(w)>=0?" on":""}" data-w="${esc(w)}" aria-pressed="${picked.indexOf(w)>=0}">＋ ${esc(w)}</button>`).join("");
}
function pickMod(w){ // one count word and one size word at a time
  const same=x=>("n" in MODS[x])===("n" in MODS[w]);
  const was=picked.indexOf(w)>=0;picked=picked.filter(x=>!same(x));if(!was)picked.push(w);renderTricks();
}
function spark(e){const el=$("#pet"),s=document.createElement("span");s.className="fl";s.textContent=e;s.style.left=(8+Math.random()*60)+"px";el.appendChild(s);setTimeout(()=>s.remove(),1300)}
function doTrick(w,mods){
  const el=$("#pet");if(el.hidden||tricking)return false;
  mods=mods||[];let cnt=1,sz=1;mods.forEach(m=>{const d=MODS[m];if(d.n)cnt=d.n;if(d.sz)sz=d.sz});
  const t=Object.assign({},trickFor(w));if(cnt>1||mods.some(m=>MODS[m].n))t.n=cnt;let total=1900;
  tricking=true;el.style.setProperty("--sz",sz);clearTimeout(petT);clearTimeout(trickT);clearTimeout(endT);
  el.setAttribute("data-fx",t.fx);el.style.setProperty("--n",t.n||2);
  el.style.setProperty("--glow",t.color||"transparent");el.classList.toggle("glow",!!t.color);
  el.querySelector("b").textContent=(mods.length?mods.join(" ")+" ":"")+w+"!";el.classList.remove("moving","cheer");el.classList.add("trick");
  if(t.fx==="bigjump")total=(t.n||2)*700+400;
  else if(cnt>1&&t.fx!=="dash"){ // run the whole trick again, count times
    const one=({float:1900,grow:1900,shrink:1900,freeze:1900,look:1900,spin:1900,nod:1900,shake:1700})[t.fx]||1500;total=one*cnt;
    for(let k=1;k<cnt;k++)setTimeout(()=>{if(!tricking)return;el.removeAttribute("data-fx");void el.offsetWidth;el.setAttribute("data-fx",t.fx)},k*one);
  }
  if(t.fx==="dash"){
    const ms=t.ms||300,legs=(t.legs||4)*cnt,max=Math.max(0,el.parentElement.clientWidth-96);let k=0,x=petX>max/2?0:max;
    total=legs*(ms+30)+500;el.style.transitionDuration=ms/1000+"s";el.style.transitionTimingFunction="linear";
    (function leg(){if(!tricking||k>=legs)return;el.classList.toggle("flip",x<petX);petX=x;el.style.transform="translateX("+x+"px)";x=max-x;k++;trickT=setTimeout(leg,ms+30)})();
  }
  if(t.emoji)for(let k=0;k<4;k++)setTimeout(()=>spark(t.emoji),k*300);
  endT=setTimeout(endTrick,total);return true;
}
function endTrick(){
  const el=$("#pet");tricking=false;clearTimeout(trickT);
  el.classList.remove("trick","glow","moving","cheer");el.removeAttribute("data-fx");el.style.removeProperty("--sz");el.style.transitionDuration="";el.style.transitionTimingFunction="";
  clearTimeout(petT);if(!el.hidden)petT=setTimeout(petHop,900);
}
function afterPrize(){$("#prize").style.display="none";next();if(pendingTrick){const w=pendingTrick;pendingTrick=null;setTimeout(()=>doTrick(w),900)}}
function prize(){
  const i=st.stickers.filter(s=>s.w===st.world).length;
  st.stickers.push({w:st.world,i,t:Date.now()});lastPrize={w:st.world,i};saveMeta();renderPet();
  $("#pimg").innerHTML=sticker(st.world,i);$("#pname").textContent=sname(st.world,i);
  $("#prize").style.display="grid";dots();book();burst(120);ding(true);
  setTimeout(()=>$("#pok").focus(),50);
}
function setWorld(w){
  st.world=w;document.body.dataset.world=w;
  document.querySelectorAll(".worlds button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.w===w));
  book();
}
function ago(t){if(!t)return "never";const m=(Date.now()-t)/6e4;if(m<60)return Math.max(1,Math.round(m))+" min ago";if(m<1440)return Math.round(m/60)+" hr ago";return Math.round(m/1440)+" days ago"}
function renderParent(){
  if($("#parent").hidden)return;
  const p=pool(),rows=p.map(w=>{const r=st.words[w]||{word:w,right:0,wrong:0,streak:0,last:0,box:0,due:0};const n=r.right+r.wrong;
    const status=!n?"New":bx(r)>=3?"Got it":r.wrong>r.right?"Tricky":"Learning";
    return {...r,word:w,n,pct:n?r.right/n:-1,status}});
  const tot=rows.reduce((a,r)=>[a[0]+r.right,a[1]+r.wrong],[0,0]);
  const today=rows.filter(r=>Date.now()-r.last<864e5).length;
  $("#stats").innerHTML=[[rows.filter(r=>r.status=="Got it").length+" / "+p.length,"words she's got"],[rows.filter(r=>r.status=="Tricky").length,"tricky words"],[tot[0]+tot[1]?Math.round(100*tot[0]/(tot[0]+tot[1]))+"%":"–","read right overall"],[today,"words practiced today"]].map(([b,s])=>`<div><b>${b}</b>${s}</div>`).join("");
  const ord={Tricky:0,Learning:1,New:2,"Got it":3};
  rows.sort(sortBy==="trouble"?(a,b)=>ord[a.status]-ord[b.status]||b.wrong-a.wrong:sortBy==="word"?(a,b)=>a.word.localeCompare(b.word):sortBy==="status"?(a,b)=>ord[a.status]-ord[b.status]:(a,b)=>b[sortBy]-a[sortBy]);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
  $("#tbl tbody").innerHTML=rows.map(r=>`<tr><td><b>${esc(r.word)}</b></td><td>${r.right}</td><td>${r.wrong}</td><td>${r.n?`<div class="bar" title="${Math.round(r.pct*100)}%"><span style="width:${r.pct*100}%"></span></div>`:""}</td><td><span class="tag ${r.status=="Got it"?"m":r.status=="Tricky"?"t":""}">${r.status}</span></td><td>${ago(r.last)}</td></tr>`).join("");
}
function renderLists(){
  $("#lists").innerHTML=Object.entries(LISTS).map(([k,l])=>`<label><input type="checkbox" value="${k}" ${st.lists.includes(k)?"checked":""}> ${l.name}</label>`).join("");
  $("#custom").value=st.custom;$("#optAuto").checked=st.auto;$("#optHands").checked=!!st.handsFree;
}

/* ---------- events ---------- */
document.querySelectorAll(".worlds button").forEach(b=>b.onclick=()=>{setWorld(b.dataset.w);saveMeta()});
$("#grown").onclick=()=>{const p=$("#parent");p.hidden=!p.hidden;document.body.classList.toggle("grown",!p.hidden);renderLists();renderParent();if(!p.hidden)p.scrollIntoView({behavior:"smooth"})};
$("#say").onclick=()=>listen(true);
$("#hear").onclick=()=>say();
$("#skip").onclick=next;
$("#yes").onclick=()=>judged?undo(true):score(true);
$("#nope").onclick=()=>judged?undo(false):score(false);
$("#pok").onclick=afterPrize;
$("#ppet").onclick=()=>{if(lastPrize)setPet(lastPrize.w,lastPrize.i);afterPrize();setTimeout(petCheer,700)};
$("#tricks").onclick=e=>{const b=e.target.closest(".chip");if(!b)return;const w=b.dataset.w;
  if(isMod(w)){pickMod(w);return}
  if($("#pet").hidden){$("#tricknote").textContent="Find your first friend and it will do this trick!";return}
  if(doTrick(w,picked)){picked=[];renderTricks()}};
$("#book").onclick=e=>{const b=e.target.closest("button.st");if(b)setPet(b.dataset.w,+b.dataset.i)};
$("#pet").onclick=petCheer;
$("#saveList").onclick=()=>{st.lists=[...document.querySelectorAll("#lists input:checked")].map(i=>i.value);st.custom=$("#custom").value.trim();saveMeta();$("#listMsg").textContent=pool().length+" words in the mix.";next();renderParent()};
$("#optAuto").onchange=e=>{st.auto=e.target.checked;saveMeta()};
$("#optHands").onchange=e=>{st.handsFree=e.target.checked;saveMeta();if(!st.handsFree)clearTimeout(autoT)};
$("#reset").onclick=()=>$("#confirm").style.display="inline-flex";
$("#resetNo").onclick=()=>$("#confirm").style.display="none";
$("#resetYes").onclick=()=>{
  st.words={};st.stickers=[];st.streak5=0;st.tricks=[];st.pet=null;
  saveMeta();$("#confirm").style.display="none";dots();book();renderPet();renderTricks();renderParent();
};
$("#tbl thead").onclick=e=>{const s=e.target.dataset.s;if(s){sortBy=sortBy===s?"trouble":s;renderParent()}};
document.addEventListener("keydown",e=>{if(e.target.tagName==="TEXTAREA"||e.target.tagName==="INPUT")return;if(e.key==="ArrowRight")next();if(e.key==="y")$("#yes").click();if(e.key==="n")$("#nope").click()});

/* ---------- boot ---------- */
dbg("browser: "+navigator.userAgent+" | online="+navigator.onLine+" | homescreen="+!!navigator.standalone);
seedTricks();setWorld(st.world);dots();renderPet();renderTricks();next();
$("#micNote").textContent=SR?"Mic is on: she taps Say it! and reads. While the Grown-ups panel is open, ✓ / ✗ buttons show on the card so you can overrule any call. On iPhone/iPad, Dictation must be on (Settings → General → Keyboard).":"This browser can't do speech checking (try Safari or Chrome). The ✓ / ✗ buttons work everywhere.";
if(!SR){$("#say").style.opacity=".55";document.body.classList.add("nospeech")}
$("#exp").onclick=()=>{const b=new Blob([JSON.stringify(st,null,1)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="word-quest-progress-"+new Date().toLocaleDateString("en-CA")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
$("#imp").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!d.words)throw 0;st=Object.assign(st,d);seedTricks();saveLocal();setWorld(st.world);dots();renderPet();renderTricks();renderLists();renderParent();next();$("#impMsg").textContent="Progress loaded."}catch(x){$("#impMsg").textContent="That file didn't look like Word Quest progress."}e.target.value=""};
window.__wq=1;
})();
