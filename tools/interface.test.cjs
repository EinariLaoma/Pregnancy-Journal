const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p));
const html=read('index.html').toString();
test("offline installation includes the illustrated UI and supports cached navigation", async()=>{
  const scope='https://example.test/Pregnancy-Journal/',cache=new Map(),handlers={};
  let offline=false;
  class Request{constructor(u){this.url=new URL(u,scope).href;this.method='GET'}}
  const fetch=async req=>{
    if(offline)throw Error("Offline");
    const filename=req.url.slice(scope.length)||'index.html';
    const body=read(filename);
    return {ok:true,body,clone(){return this}};
  };
  const url=k=>typeof k==='string'?new Request(k).url:k.url;
  const storage={
    add:async req=>cache.set(url(req),await fetch(req)),addAll:reqs=>Promise.all(reqs.map(r=>storage.add(r))),
    match:async req=>cache.get(url(req)),put:async(req,v)=>cache.set(url(req),v)
  };
  const ctx=vm.createContext({Request,fetch,URL,Response,caches:{open:async()=>storage},setTimeout:fn=>queueMicrotask(fn),
    self:{skipWaiting(){},location:new URL(scope),addEventListener:(k,h)=>handlers[k]=h}});
  vm.runInContext(read('sw.js').toString(),ctx);
  const jobs=[];handlers.install({waitUntil:j=>jobs.push(j)});await Promise.all(jobs);
  offline=true;
  for(const p of ['./','index.html','watercolor.webp','manifest.webmanifest']){
    let result;const request=new Request(p);if(p==='./')request.mode='navigate';
    handlers.fetch({request,waitUntil:j=>jobs.push(j),respondWith:r=>result=r});
    assert.deepEqual((await result).body,read(p==='./'?'index.html':p));
  }
  await Promise.all(jobs);
});
test("watercolors cover every size comparison without changing week calculation",()=>{
  const data=JSON.parse(html.match(/const fruitArt=(\[.*?\]);/)[1]);
  const weeks=JSON.parse(html.match(/const BABY=(\[[\s\S]*?\]);/)[1]);
  assert.equal(data.length,weeks.length);
  const sheet=read("watercolor.webp");
  assert.equal(sheet.toString("ascii",8,12),"WEBP");
  assert(data.every(n=>Number.isInteger(n)&&n>=0&&n<30));
  assert.equal(data[17-4],12);assert.equal(data[40-4],29);
});
test("classic switch writes one independent preference, also works when storage is full",()=>{
  const fn=html.slice(html.indexOf("function setJournalUI()"),html.indexOf("// Slide across"));
  const root={dataset:{ui:"garden"}},noop=()=>{},writes=[];
  const box={focus:noop,querySelector:()=>({})};
  const c=vm.createContext({root,isGarden:()=>root.dataset.ui==="garden",localStorage:{setItem:(...pair)=>writes.push(pair)},
    $:()=>box,ico:noop,toast:noop,closeMenu:noop,drawHome:noop,applyTheme:noop});
  vm.runInContext(fn,c);c.setJournalUI();
  assert.equal(root.dataset.ui,"classic");assert.deepEqual(writes,[["pj-interface","classic"]]);
  c.setJournalUI();assert.equal(root.dataset.ui,"garden");assert.equal(writes[1][1],"garden");
  c.localStorage.setItem=()=>{throw Error("quota")};c.setJournalUI();assert.equal(root.dataset.ui,"classic");
});