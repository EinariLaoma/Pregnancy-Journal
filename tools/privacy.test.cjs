const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const assert=require("node:assert/strict"),test=require("node:test");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const html=read("index.html"),sw=read("sw.js");
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const part=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j)};
const noop=()=>{}, day=86400000, stamp=Math.floor((Date.now()+8*3600000)/day)*day-60*day;
const iso=t=>new Date(t).toISOString().slice(0,10);
const d=new Date(stamp);
const fixture=[
  "const LMP = Date.UTC("+[d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()]+");",
  'const AI_DEFAULT_PROFILE="SYNTHETIC";',
  'const HB_SEED=[{d:"",hb:123,rbc:4.5,note:"discard"}];',
  'throw Error("Cached code must never run");'
].join("\n");
function env(data={},source=fixture){
  const db=new Map(Object.entries(data)),nodes={};
  const $=id=>nodes[id]??={value:"",checked:false,hidden:true,style:{},classList:{add:noop,remove:noop},querySelectorAll:()=>[],checkValidity:()=>true};
  const caches={keys:async()=>["pk-diary-1.7.0"],open:async()=>({match:async()=>source&&({text:async()=>source})})};
  const c=vm.createContext({$,db,URL,window:{caches},caches,location:{href:"https://example.invalid/app/"},
    document:{getElementById:$,documentElement:{removeAttribute:noop},querySelectorAll:()=>[]},
    localStorage:{getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k),
      get length(){return db.size},key:i=>[...db.keys()][i]},
    LS:"pk2",ls:{get:(k,def)=>db.has("pk2"+k)?JSON.parse(db.get("pk2"+k)):def,set:(k,v)=>db.set("pk2"+k,JSON.stringify(v))},
    confirm:()=>true,navigator:{},toast:noop,setTimeout:noop,fmtYMD:iso,bjToday:()=>stamp,APP_VERSION:"test"});
  c.p=vm.runInContext(scripts[1]+"\njournalPrivacy",c);
  return c;
}
const seen={pk2seen_ver:'"1.7.0"'};
async function migrate(c){
  await c.p.open();assert.equal(c.$("pjLegacy").hidden,false);
  assert(!c.db.has("pk2lmp"));c.$("pjUse").checked=true;c.$("pjUse").onchange();c.$("pjSave").onclick();
}
test("scripts, versions, PWA identity and empty defaults",()=>{
  scripts.forEach(s=>new vm.Script(s));new vm.Script(scripts.join("\n"));new vm.Script(sw);
  assert.equal(html.match(/const APP_VERSION="(.+?)"/)[1],sw.match(/const VERSION = "(.+?)"/)[1]);
  const m=JSON.parse(read("manifest.webmanifest"));
  for(const k of ["scope","start_url","id"])assert.equal(m[k],"./");
  assert.doesNotMatch(html,/^const (LMP\s*=\s*Date.UTC|HB_SEED=|AI_DEFAULT_PROFILE="[^"])/m);
});
test("new device ignores cached defaults, validates date and can edit",async()=>{
  const c=env();await c.p.open();assert(c.$("pjLegacy").hidden);assert(!c.p.valid("2021-02-29"));
  c.$("pjSave").onclick();assert.equal(c.db.size,0);
  c.$("pjDate").value=iso(stamp+280*day);c.$("pjSave").onclick();assert.equal(c.p.saved(),iso(stamp));
  assert.equal(c.db.size,1);await c.p.open(true);assert(!c.$("pjSave").disabled);
});
test("opt-in migration of allowlisted fields and date",async()=>{
  const c=env(seen);await migrate(c);assert.equal(c.p.saved(),iso(stamp));
  assert.equal(c.ls.get("ai_profile"),"SYNTHETIC");assert.equal(c.ls.get("hb_logs")[0].rbc,4.5);
  assert(!c.db.get("pk2hb_logs").includes("discard"));
});
test("never overwrite edits, empty fields, reminders or diary",async()=>{
  for(const v of ['""','"EDIT"']){
    const data={...seen,pk2ai_profile:v,pk2hb_logs:"[]",pk2rem_cfg:'{"on":true}',pk2diary:'"original"'};
    const c=env(data);await migrate(c);for(const [k,x] of Object.entries(data))assert.equal(c.db.get(k),x);
  }
});
test("missing cache supports manual setup, then no repeated prompt",async()=>{
  const c=env(seen,null);await c.p.open();assert(c.$("pjLegacy").hidden);
  c.$("pjMode").value="start";c.$("pjDate").value=iso(stamp);c.$("pjSave").onclick();
  assert.equal(c.p.saved(),iso(stamp));await c.p.open();assert(c.$("pjSetup").hidden);
});
test("interrupted writes roll back without deleting old conversations",async()=>{
  const data={...seen,pk2ai_c_1:"[]"},c=env(data);
  c.localStorage.setItem=(k,v)=>{if(k==="pk2lmp")throw Error("quota");c.db.set(k,v)};
  await migrate(c);assert.deepEqual(Object.fromEntries(c.db),data);assert(!c.$("pjSave").disabled);
});
test("backup excludes AI configuration and import preserves it",()=>{
  const c=env({pk2ai_cfg:'{"key":"SENTINEL"}',pk2lmp:JSON.stringify(iso(stamp)),unrelated:'"skip"'});
  vm.runInContext(part("function backupText(","async function copyText(")+part("function importText(",'$("bkExport").onclick'),c);
  const {text}=c.backupText();assert.doesNotMatch(text,/SENTINEL|skip|ai_cfg/);
  const b=JSON.parse(text);b.data.pk2ai_cfg='{"key":"changed"}';b.data.pk2ai_profile='"edited"';
  c.importText(JSON.stringify(b));assert.equal(c.ls.get("ai_cfg").key,"SENTINEL");assert.equal(c.ls.get("ai_profile"),"edited");
  b.data.pk2lmp='"bad"';assert.throws(()=>c.importText(JSON.stringify(b)));
});

function ai(){
  const c=env({pk2ai_cfg:'{"ctx":true,"key":"TEST","base":"mock","model":"mock"}'});
  const h=[{r:"user",c:"OLD_MSG",att:[{id:"OLD_FILE"}]}];
  Object.assign(c,{AbortController,aiBusy:false,pend:[],aiHist:()=>h,aiSaveHist:noop,drawAtt:noop,
    ensureConv:noop,aiSetBusy:noop,drawChat:noop,chatBottom:noop,requestAnimationFrame:noop,cancelAnimationFrame:noop,
    aiData:()=>({text:"PERSONAL_DATA"}),aiContext:()=>"PERSONAL_PROFILE",memAdd:()=>{c.mem=true},
    userContent:(m,full,text)=>text+(full?JSON.stringify(m.att):""),cleanAns:x=>x,
    aiCall:async(cfg,msgs,fn)=>{c.sent=JSON.stringify(msgs);fn("response【记忆】test")},
    recBusy:false,wantSel:[],recCnt:2,TABOO_BASE:[],renderDishes:noop,recHeader:noop,bindDish:noop,
    setInterval:noop,clearInterval:noop,esc:String,recContext:()=>"PERSONAL_MENU"});
  vm.runInContext([part("const AI_PRESETS=","function aiEndpoint("),html.match(/^const NO_DATA_RE=.*$/m)[0],
    part("async function aiSend(",'$("aiSend").onclick'),part("async function recAi(",'$("recAiBtn").onclick')].join("\n"),c);
  c.allow=()=>{c.$("aiCtx").checked=true;c.saveAiCfg(c.aiCfg())};
  return c;
}
test("old sharing setting needs renewed consent, failed writes disable sharing",()=>{
  const c=ai();assert(!c.aiCfg().ctx);assert.equal(c.aiCfg().key,"TEST");c.allow();assert(c.aiCfg().ctx);
  c.localStorage.setItem=()=>{throw Error("quota")};c.$("aiCtx").checked=false;
  assert.equal(c.saveAiCfg(c.aiCfg()),false);assert(!c.aiCfg().ctx);
});
test("private chats exclude record data, old messages, attachments and new memory",async()=>{
  const c=ai();await c.aiSend("PRIVATE_QUESTION");
  assert.match(c.sent,/PRIVATE_QUESTION/);assert.doesNotMatch(c.sent,/PERSONAL_|OLD_/);assert(!c.mem);
  c.allow();await c.aiSend("不参考我的数据");assert.doesNotMatch(c.sent,/PERSONAL_|OLD_/);assert(!c.mem);
  await c.aiSend("question");assert.match(c.sent,/PERSONAL_PROFILE/);assert.match(c.sent,/OLD_FILE/);
  assert.doesNotMatch(c.sent,/PRIVATE_QUESTION/);assert(c.mem);
});
test("recommendations do not consult private sources when off or explicitly opted out",async()=>{
  const c=ai();c.$("wantIn").value="REQUEST";await c.recAi(true);assert.match(c.sent,/REQUEST/);
  assert.doesNotMatch(c.sent,/PERSONAL_/);assert(c.ls.get("rec_ai").privateTurn);
  c.allow();c.$("wantIn").value="不要参考我的记录";await c.recAi(true);assert.doesNotMatch(c.sent,/PERSONAL_/);
});
test("only clean old app caches after setup succeeds in this scope",async()=>{
  const handlers={},deleted=[],scope="https://example.invalid/app/",names=["pk-diary-1.7.0","pk-diary-1.7.1","other"];
  vm.runInNewContext(sw,{self:{registration:{scope},addEventListener:(k,f)=>handlers[k]=f,clients:{claim:noop}},
    caches:{keys:async()=>names,delete:async k=>deleted.push(k)}});
  let work;const event={waitUntil:p=>{work=p},data:{type:"pj-local-ready"},source:{url:scope}};
  handlers.activate(event);await work;assert.equal(deleted.length,0);
  handlers.message({...event,source:{url:"https://example.invalid/other/"}});await work;assert.equal(deleted.length,0);
  handlers.message(event);await work;assert.deepEqual(deleted,["pk-diary-1.7.0","pk-diary-1.7.1"]);
});

