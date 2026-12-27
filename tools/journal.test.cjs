// node --test tools/*.test.cjs
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const file=p=>path.join(__dirname,'..',p),html=fs.readFileSync(file('index.html'),'utf8');
const code=html.slice(html.indexOf('const journalEdits='),html.indexOf('/* v1.8 · 发育图谱'));
const today="2025-05-20",prior="2025-03-01";
function setup(logs,fail=false){
  const store=new Map(Object.entries(logs).map(([k,v])=>['pk2'+k,JSON.stringify(v)]));
  const read=k=>JSON.parse(store.get("pk2"+k)||'null');
  const ctx={LS:"pk2",ls:{get:(k,d)=>read(k)??d},hbLogs:()=>read('hb_logs')||[],
    GUT_ST:[['ok','顺畅']],PT_G:[{k:"grain",n:"主食",u:"g"}],$:()=>null,document:{addEventListener(){}},
    todayKey:()=>today,journalPrivacy:{parse:s=>Date.parse(s)},wtProf:()=>null,r1:n=>Math.round(n*10)/10,
    localStorage:{get length(){return store.size},key:i=>[...store.keys()][i],getItem:k=>store.get(k),setItem(k,v){if(fail)throw Error();store.set(k,v)}}};
  const api=vm.runInNewContext(code+'\njournalEdits',ctx);
  const change=(r,v)=>api.commit(r,api.corrected(r,k=>v[k],k=>v[k]));
  return {...api,change,read};
}
test("weight: edit any old row, move and sort, never overwrite another day",()=>{
  const logs=Array.from({length:8},(_,i)=>['2025-03-0'+(i+1),55+i]);
  const a=setup({wt_logs:logs}),r=a.collect("weight",prior)[0];
  for(const [date,amount] of [[today,"-40"],[today,"50abc"],["2025-05-21","55"],[logs[1][0],"59"]])
    assert.throws(()=>a.change(r,{date,amount}));
  assert.deepEqual(a.read('wt_logs'),logs);
  a.change(r,{date:today,amount:"57,4"});
  assert.deepEqual(a.read('wt_logs'),[...logs.slice(1),[today,57.4]]);
  assert.throws(()=>a.change(r,{date:prior,amount:"51"}),/已变化/);
});
test("day records: preserve other items, timestamps and legacy fields",()=>{
  const d='d'+prior;const a=setup({[d]:{meals:[["早餐","A",100],["加餐","B",123]],ex:[["运动",20]],sleep:{q:"差",extra:3}},['w'+prior]:[['白水',200]],['pt'+prior]:{grain:[30]},gut_log:{[prior]:'ok'}});
  const update=(t,v,i=0)=>a.change(a.collect(t,prior)[i],v);
  update('meal',{slot:'午餐',text:'C'},1); update('ex',{text:'散步',amount:'35'});
  update('sleep',{q:'好',wk:'3+',p:['左侧卧'],bad:[]});update('water',{text:'牛奶',amount:'120'});
  update('portion',{text:'米',amount:'40'});update('gut',{state:'hard'});
  assert.deepEqual(a.read(d),{meals:[['早餐','A',100],['午餐','C',123]],ex:[['散步',35]],sleep:{q:'好',extra:3,wk:'3+',p:['左侧卧'],bad:[]}});
  assert.deepEqual(a.read('w'+prior),[['牛奶',120]]);assert.deepEqual(a.read('pt'+prior).grain,[['米',40]]);
  assert.equal(a.read('gut_log')[prior],'hard');
});
test("lab and placental entries keep extra values and support zero distance",()=>{
  const a=setup({hb_logs:[{d:prior,hb:125,rbc:4.2,note:"A"}],pl_logs:[{mm:15,wk:"16周"}]});
  a.change(a.collect("hb")[0],{date:prior,hb:"120",fer:""});
  assert.deepEqual(a.read("hb_logs"),[{d:prior,hb:120,rbc:4.2,note:"A",fer:null}]);
  a.change(a.collect('pl')[0],{wk:"17周",mm:"0",note:"B"});
  assert.deepEqual(a.read("pl_logs"),[{mm:0,wk:"17周",note:"B"}]);
});
test("failed save leaves original entry intact",()=>{
  const a=setup({wt_logs:[[prior,53]]},true);
  assert.throws(()=>a.change(a.collect("weight")[0],{date:prior,amount:'55'}),/未保存/);
  assert.deepEqual(a.read('wt_logs'),[[prior,53]]);
});
test("all core images exist; online content is requested separately",()=>{
  const sw=fs.readFileSync(file("sw.js"),"utf8");
  const files=JSON.parse(sw.match(/const ATLAS = (.*?);/)[1]);assert.equal(files.length,12);
  const more=JSON.parse(fs.readFileSync(file('atlas/reading.json'),'utf8'));
  assert(more.stories.length>=9);
  for(const p of files.concat(more.images.filter(x=>x[6]).map(x=>'atlas/'+x[6])))assert(fs.statSync(file(p)).size>1000);
  assert(sw.includes('/atlas/reading.json'));
});
