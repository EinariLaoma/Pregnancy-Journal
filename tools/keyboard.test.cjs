const {test}=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm");
const html=require("node:fs").readFileSync(require("node:path").join(__dirname,"..","index.html"),"utf8");
const src=html.slice(html.indexOf('$("aiText").addEventListener("focus"'),html.indexOf("/* ═════════ 禁止双指"));
function harness(){
 const events=()=>({listeners:{},addEventListener(k,f){(this.listeners[k]??=[]).push(f)},
 emit(k,target=this,extras={}){for(const fn of this.listeners[k]||[])fn({target,pointerId:7,isPrimary:true,clientX:20,clientY:600,detail:1,...extras})}});
 const doc=events(),classes=new Set(),jobs=[];
 const root={style:{setProperty(){}},classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)}};
 const vv={...events(),height:850,pageTop:0,offsetTop:0};
 const outside={tagName:"DIV",closest:()=>null};
 const box={...events(),tagName:"DIV",contains:t=>[field,box,send].includes(t),closest:s=>s.includes(".ai-input")?box:null};
 const send={tagName:"BUTTON",closest:s=>s.includes("button")?send:box.closest(s)};
 const field={...events(),tagName:"TEXTAREA",value:"输入中的草稿",closest:s=>s.includes("textarea")?field:box.closest(s),
 focus(){if(doc.activeElement===field)return;doc.activeElement=field;field.emit("focus");doc.emit("focusin",field)},
 blur(){doc.activeElement=outside;field.emit("blur");doc.emit("focusout",field)}};
 const ai={style:{}},nodes={aiText:field,vAi:ai,apptop:{getBoundingClientRect:()=>({height:56})}};
 const c={window:{visualViewport:vv},visualViewport:vv,scrollY:0,innerHeight:850,root,curView:"ai",document:doc,$:id=>nodes[id],chatBottom(){},matchMedia:()=>({matches:true}),addEventListener(){},setTimeout:f=>jobs.push(f)};
 vm.runInNewContext(src,c);
 const flush=()=>{while(jobs.length)jobs.shift()()};
 return {c,vv,doc,field,ai,box,send,outside,flush,classes};
}
test("keyboard: a click retargeted after focus cannot dismiss the new editor",()=>{
 const {field,doc,outside,flush,classes}=harness();
 doc.emit("pointerdown",field);doc.emit("pointerup",field);field.focus();doc.emit("click",outside);flush();
 assert.equal(doc.activeElement===field,true);assert(classes.has("typing"));
});
test("keyboard: do not move the composer until the viewport shrinks; follow iOS viewport pan",()=>{
 const {doc,field,vv,ai,flush,classes}=harness();doc.emit("pointerdown",field);field.focus();
 assert(!ai.style.position);vv.height=490;vv.offsetTop=80;vv.pageTop=80;vv.emit("resize");
 assert.equal(ai.style.top,"136px");assert.equal(ai.style.height,"434px");
 vv.pageTop=120;vv.emit("scroll");assert.equal(ai.style.top,"176px");
 field.blur();flush();assert(!classes.has("typing"));assert(!ai.style.position);
});
test("keyboard: Huawei layout resize uses available height once and retains draft",()=>{
 const {doc,field,vv,ai,c}=harness();doc.emit("pointerdown",field);field.focus();
 c.innerHeight=500;vv.height=500;vv.emit("resize");assert.equal(ai.style.height,"444px");
 c.innerHeight=850;vv.height=850;vv.emit("resize");assert(!ai.style.position);assert.equal(field.value,"输入中的草稿");
});
test("keyboard: composer padding focuses synchronously but tool buttons do not",()=>{
 const {doc,field,box,send}=harness();box.emit("click",send);assert.notEqual(doc.activeElement,field);
 box.emit("click",box);assert.equal(doc.activeElement,field);doc.emit("pointerdown",send);doc.emit("click",send);assert.equal(doc.activeElement,field);
});
test("keyboard: dragging or cancelling leaves focus alone; a new outside tap dismisses",()=>{
 const {field,doc,outside,flush,classes}=harness();field.focus();
 for(const kind of ["pointercancel","pointermove"]){
 doc.emit("pointerdown",outside);doc.emit(kind,outside,{clientY:470});doc.emit("click",outside);assert.equal(doc.activeElement===field,true)}
 doc.emit("pointerdown",outside);doc.emit("pointerup",outside);doc.emit("click",outside);flush();
 assert(!classes.has("typing"));assert.notEqual(doc.activeElement,field);
});
test("keyboard: an unfocused textarea gets a synchronous fallback, an existing caret is left alone",()=>{
 const {box,field,doc}=harness();let calls=0;const focus=field.focus.bind(field);
 field.focus=()=>{calls++;focus()};box.emit("click",field);box.emit("click",field);
 assert.equal(calls,1);assert.equal(doc.activeElement,field);assert.equal(field.value,"输入中的草稿");
});
