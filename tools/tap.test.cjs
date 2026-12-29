const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const src=html.slice(html.indexOf('/* Touch feedback follows'),html.lastIndexOf('journalPrivacy.open();'));
function setup(){
 const handlers={},classes=new Set(),attrs=new Set();
 const el={closest:()=>el,matches:()=>false,classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)}};
 let timer;
 vm.runInNewContext(src,{window:{addEventListener:(name,f)=>handlers[name]=f},
   document:{documentElement:{toggleAttribute:(a,on)=>on?attrs.add(a):attrs.delete(a)}},
   setTimeout:fn=>timer=fn,clearTimeout:()=>{timer=null},matchMedia:()=>({matches:true})});
 function send(name,x=0,y=0,extra={}){
   let blocked=false;
   handlers[name]({detail:1,pointerType:"touch",pointerId:3,isPrimary:true,clientX:x,clientY:y,target:el,
     preventDefault(){blocked=true},stopImmediatePropagation(){},...extra});
   return blocked;
 }
 return {send,lit:()=>classes.has('pj-tap'),end:()=>timer(),attrs};
}
test("touch contact never gets native hover or pressed styles in either layout",()=>{
 const rules=html.split('\n').filter(l=>/:(active|hover)/.test(l));assert(rules.length>10);
 for(const rule of rules)for(const selector of rule.split('{')[0].split(/,(?![^()]*\))/)){
  if(/:(active|hover)/.test(selector))assert(selector.includes('[data-pj-mouse]'),selector);
 }
 assert(html.includes('切回经典版'));
});
test("scroll, drag back, multi-contact and cancellation never light or activate a control",()=>{
 for(const kind of ['vertical','horizontal','cancel','multi']){
  const {send,lit}=setup();send('pointerdown');assert(!lit());
  if(kind==='cancel')send('pointercancel');
  else if(kind==='multi')send('pointerdown',0,0,{isPrimary:false});
  else send('pointermove',kind==='horizontal'?50:0,kind==='vertical'?50:0);
  send('pointerup');assert(!lit());assert(send('click'));assert(!lit());
  send('pointerdown');send('pointerup');assert(!send('click'));assert(lit());
 }
});
test("finger jitter is allowed, feedback only follows click and clears automatically",()=>{
 const {send,lit,end}=setup();send('pointerdown');send('pointermove',2,2);send('pointerup',3,4);assert(!lit());
 assert(!send('click',3,4,{pointerType:undefined}));assert(lit());end();assert(!lit());
});
test("mouse, keyboard and native touch paths stay separate",()=>{
 const {send,attrs,lit}=setup();send('pointerdown',0,0,{pointerType:'mouse'});assert(attrs.has('data-pj-mouse'));
 assert(!send('click',0,0,{pointerType:'mouse'}));assert(!lit());send('pointerdown');assert(!attrs.size);
 send('pointercancel');assert(!send('click',0,0,{detail:0}));assert(!lit());
});