// Unit test the application event handlers against in-memory view bindings. No device required.
const fs=require('fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync(process.argv[2]||'src/app/src/main/assets/index.html','utf8');
const scripts=Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g),m=>m[1]);
assert.equal(scripts.length,3);
class TestElement{
 constructor(id){
  this.id=id; this.textContent=''; this.children=[]; this.css={}; this.dataset={}; this.style={}; this.attrs={};
  this.classList={toggle:(a,b)=>{this.css[a]=b}};
  this.fields={};this.clientWidth=272;this.callbacks={};
 }
 set innerHTML(s){
  this.html=s;this.children=[];
  if(s==='<b></b>'||s.startsWith('<b></b><i')){this.firstElementChild=new TestElement();this.lastElementChild=new TestElement()}
 }
 get innerHTML(){return this.html}
 set textContent(s){this.text=s;this.children=[]}
 get textContent(){return this.text}
 querySelector(key){return this.fields[key]||(this.fields[key]=new TestElement())}
 setAttribute(a,b){this.attrs[a]=b}
 removeAttribute(a){delete this.attrs[a]}
 addEventListener(t,cb){this.callbacks[t]=cb}
 insertBefore(e){e.parentNode=this;this.children.unshift(e)}
 appendChild(e){e.parentNode=this;this.children.push(e)}
 remove(){}
 focus(){document.activeElement=this}
 select(){}
 setSelectionRange(){}
 setPointerCapture(){}
 getBoundingClientRect(){return {left:41,width:this.clientWidth}}
}
const elements={},get=id=>{assert.ok(elements[id],'DOM id '+id);return elements[id]};
for(const f of html.matchAll(/\sid="([^"]+)"/g))elements[f[1]]=new TestElement(f[1]);
get('marks').parentNode=new TestElement('track');
const steps=Array.from(html.matchAll(/data-delta="([^"]+)"/g),f=>{const el=new TestElement();el.dataset.delta=f[1];return el});
const document={
 documentElement:new TestElement("root"),
 getElementById:get,addEventListener:()=>{},querySelectorAll:s=>s==='[data-delta]'?steps:[],
 createElement:()=>new TestElement(),body:new TestElement(),execCommand:()=>true,
};
let local={},now=Date.parse('2026-12-22T14:35:11Z');
class FakeDate extends Date{static now(){return now}}
const window=new TestElement();
window.location={hash:'#android-light'};
const history={pushState(s){this.state=s},back(){this.state=null}};
const sandbox=vm.createContext({Date:FakeDate,document,window,localStorage:{getItem:k=>local[k],setItem:(k,v)=>local[k]=v},
 history,clearTimeout(){},setTimeout(){},setInterval(cb){document.tick=cb}});
scripts.forEach(s=>vm.runInContext(s,sandbox));
const [bj,ny]=get('pair').children;
const value=(el,field='.num')=>el.querySelector(field).textContent;
const expect=(a,b)=>{assert.equal(value(bj),a);assert.equal(value(ny),b)};
const set=(id,val)=>{get(id).value=val;get(id).oninput()};
const input=(el,iso,h,m)=>{el.onclick();set('date',iso);set('hours',h);set('minutes',m)};
const confirm=()=>{assert.equal(get('apply').disabled,false);get('apply').onclick();assert.ok(get('modal').hidden)};
const mode=()=>document.documentElement.dataset.theme;
const pick=(id)=>{
 get('theme').onclick();
 assert.equal(get('appearanceSheet').hidden,false);
 assert.equal(get('theme').attrs['aria-expanded'],'true');
 get('mode-'+id).onclick();
 assert.equal(get('appearanceSheet').hidden,true);
 assert.equal(get('theme').attrs['aria-expanded'],'false');
 assert.equal(get('mode-'+id).attrs['aria-pressed'],'true');
 assert.equal(local['clock.theme'],id);
};
assert.equal(mode(),'dark');
assert.equal(document.title,'TwinClock Dark');
pick('light');assert.equal(mode(),'light');
assert.equal(document.title,'TwinClock Light');
window.syncDeviceDark(true);assert.equal(mode(),'light');
pick('system');assert.equal(mode(),'dark');
window.syncDeviceDark(false);assert.equal(mode(),'light');
pick('dark');assert.equal(mode(),'dark');
get('theme').onclick();window.callbacks.popstate();assert.equal(get('appearanceSheet').hidden,true);
expect('22:35','09:35');assert.equal(get('season').textContent,'冬令时 · EST');
now+=60000;document.tick();expect('22:36','09:36');
steps[3].onclick();expect('23:36','10:36');
steps[2].onclick();expect('23:51','10:51');
steps[2].onclick();expect('00:06','11:06');assert.equal(value(ny,'em'),'前一天');
get('swap').onclick();assert.equal(value(bj,'em'),'后一天');assert.equal(get('first').textContent,'纽约');
get('now').onclick();expect('22:36','09:36');
input(ny,'2026-03-08','02','30');assert.equal(get('apply').disabled,true);
assert.match(get('choices').innerHTML,/不存在/);get('choices').children[1].onclick();confirm();expect('15:30','03:30');
assert.equal(get('season').textContent,'夏令时 · EDT');
input(ny,'2026-11-01','01','30');assert.equal(get('apply').disabled,true);assert.equal(get('choices').children.length,2);
get('choices').children[1].onclick();confirm();expect('14:30','01:30');
assert.equal(get('season').textContent,'冬令时 · EST');
ny.onclick();get('choices').children[0].onclick();confirm();expect('13:30','01:30');
input(bj,'2025-12-31','23','45');confirm();expect('23:45','10:45');
steps[2].onclick();expect('00:00','11:00');assert.match(value(bj,'.full'),/2026年1月1日/);
get('h12').onclick();expect('12:00','11:00');assert.equal(value(bj,'.ampm'),'上午');
input(ny,'2026-06-02','12','00');get('pm').onclick();confirm();expect('12:00','12:00');
assert.equal(value(bj,'.ampm'),'上午');assert.equal(value(ny,'.ampm'),'下午');
get('h24').onclick();expect('00:00','12:00');
input(bj,'2026-12-23','24','99');assert.ok(get('apply').disabled);
set('hours','10');set('minutes','20');confirm();expect('10:20','21:20');
get('scrub').callbacks.pointerdown({button:0,pointerId:1,clientX:150});
get('scrub').callbacks.pointermove({pointerId:1,clientX:150-272/5.1});
get('scrub').callbacks.pointerup({pointerId:1,type:'pointerup'});expect('11:20','22:20');
pick('system');window.syncDeviceDark(true);
assert.equal(mode(),'dark');
expect('11:20','22:20');
assert.equal(get('first').textContent,'纽约');
assert.equal(get('now').css.live,false);
get('copy').onclick();
assert.equal(document.body.children.at(-1).value,'纽约（美东 EST） 2026年12月22日 周二 22:20\n北京（UTC+8） 2026年12月23日 周三 11:20');
get('now').onclick();expect('22:36','09:36');
console.log('Passed event handler tests for editing both cities, live updates, stepping, swapping, calendar rollover, 12h, gap/fold, validation, dragging, copy payload and reset.');

function restart(saved,hash,priv=false){
  const root=new TestElement('html'),bar={},win={location:{hash}};
  const doc={documentElement:root,getElementById:()=>bar};
  let updated=null;
  const media={matches:false,addEventListener:(type,cb)=>{updated=cb}};
  win.matchMedia=()=>media;
  const storage={getItem:()=>{if(priv)throw Error('Unavailable');return saved},setItem:()=>{if(priv)throw Error('Unavailable')}};
  const app=vm.runInNewContext(scripts[0]+'\nAppearance;', {window:win,document:doc,localStorage:storage});
  return {app,win,bar,os:v=>updated({matches:v}),mode:()=>root.dataset.theme};
}
assert.equal(restart('light','#android-dark').mode(),'light');
assert.equal(restart('system','#android-dark').mode(),'dark');
assert.equal(restart('dark','#android-light').mode(),'dark');
assert.equal(restart('invalid','').mode(),'dark');
const browser=restart('system','');
assert.equal(browser.mode(),'light');browser.os(true);assert.equal(browser.mode(),'dark');
assert.equal(browser.bar.content,'#090d14');
browser.app.select('dark');browser.os(false);assert.equal(browser.mode(),'dark');
const privateTab=restart('system','',true);
assert.equal(privateTab.mode(),'dark');assert.equal(privateTab.app.select('light'),false);
assert.equal(privateTab.mode(),'light');
console.log('Dark, light, follow Android/browser, restoration, back dismissal, active time, blocked storage tests passed.');
