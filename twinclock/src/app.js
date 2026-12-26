(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const C=Clock, names={bj:'北京',ny:'纽约'}, other=z=>z==='bj'?'ny':'bj';
 const opt=(k,d)=>{try{return localStorage.getItem(k)||d}catch(e){return d}};
 const save=(k,d)=>{try{localStorage.setItem(k,d)}catch(e){}};
 let use12=opt('clock.style','24')==='12', top=opt('clock.top','bj')==='ny'?'ny':'bj';
 let instant=C.trim(Date.now()), live=true, drag=null, editing=null, focusBack=null;
 const str=t=>(use12?(t.h<12?'上午 ':'下午 '):'')+C.display(t,use12);
 const season=t=>t.shift===-4?'夏令时':'冬令时';
 const longDate=t=>t.y+'年'+t.text+' '+t.week;
 const view=z=>C.get(instant,z);
 const inRange=t=>Number.isFinite(t)&&t>=C.earliest&&t<=C.latest;
 let toastTimer;
 function toast(msg){
   clearTimeout(toastTimer);
   $('toast').textContent=msg;$('toast').hidden=false;
   toastTimer=setTimeout(()=>$('toast').hidden=true,1800);
 }
 function svg(k){return '<svg class="ic" aria-hidden="true"><use href="#'+k+'"/></svg>'}
 const refs={};
 for(const z of ['bj','ny']){
   const el=document.createElement('button');
   el.id='city-'+z;
   el.className='city';
   el.innerHTML=scenes(z)+'<span class="inner"><span class="place"><b>'+names[z]+'</b><span class="zone"></span></span>'+
     '<span class="readout"><span class="ampm"></span><span class="num"></span>'+svg('pencil')+'</span>'+
     '<span class="dateRow">'+svg('cal')+'<span class="full"></span><em></em></span></span>';
   refs[z]={el,zone:el.querySelector('.zone'),ampm:el.querySelector('.ampm'),num:el.querySelector('.num'),
            full:el.querySelector('.full'),badge:el.querySelector('em')};
   el.onclick=()=>openEditor(z);
 }
 function order(){
   $('pair').insertBefore(refs[top].el,$('between'));
   $('pair').appendChild(refs[other(top)].el);
   $('first').textContent=names[top];
   $('second').textContent=names[other(top)];
 }
 const setPressed=(id,value)=>$(id).setAttribute('aria-pressed',String(value));
 function refreshThemeButton(){
   const mode=Appearance.current();
   $('theme').innerHTML=svg('ic-'+mode);
   $('theme').title='外观 · '+Appearance.labels[mode];
   $('theme').setAttribute('aria-label','选择外观，当前为'+Appearance.labels[mode]);
   for(const key of Appearance.choices)setPressed('mode-'+key,mode===key);
 }
 $('theme').onclick=()=>{
   dialog('appearanceSheet');
   $('theme').setAttribute('aria-expanded','true');
   $('mode-'+Appearance.current()).focus({preventScroll:true});
 };
 for(const key of Appearance.choices)$('mode-'+key).onclick=()=>{
   const saved=Appearance.select(key);
   refreshThemeButton();
   dismiss();
   if(!saved)toast('已切换，当前环境无法保存偏好');
 };
 refreshThemeButton();
 function city(t,first,year){
   const r=refs[t.zone], delta=t.serial-first.serial;
   const badge=delta<0?'前一天':delta>0?'后一天':'';
   const phase=t.h<6||t.h>=19?'night':t.h===6||t.h>=17?'dusk':'day';
   if(r.el.dataset.phase!==phase)r.el.dataset.phase=phase;
   r.zone.textContent=t.zone==='bj'?'东八区 · UTC+8':'美东 · UTC−'+(-t.shift);
   r.num.textContent=C.display(t,use12);
   r.ampm.textContent=use12?(t.h<12?'上午':'下午'):'';
   r.full.textContent=(year?t.y+'年':'')+t.text+'  '+t.week;
   r.badge.textContent=badge;
   r.el.setAttribute('aria-label',names[t.zone]+' '+longDate(t)+' '+str(t)+' '+t.abbr+' '+badge+'，点按修改');
 }
 // Each line on the ruler represents the same instant on both sides, including DST jumps.
 const cols=[];
 for(let k=-4;k<=4;k++){
   const el=document.createElement('div');el.className='hour';
   el.innerHTML='<b></b>'+Array.from({length:6},(_,j)=>'<i class="'+(j===0?'long':j===3?'mid':'')+'" style="left:'+(100*j/6)+'%"></i>').join('')+'<b></b>';
   $('marks').appendChild(el);
   cols.push({el,k,a:el.firstElementChild,b:el.lastElementChild});
 }
 const stepWidth=()=>Math.max(51,$('marks').parentNode.clientWidth/5.1);
 function lineLabel(t){return use12?((t.h%12||12)+(t.h<12?' am':' pm')):C.two(t.h)+':00'}
 function paintRuler(){
   const base=Math.floor(instant/C.hour), fraction=instant/C.hour-base, step=stepWidth();
   cols.forEach(col=>{
     const slot=(base+col.k)*C.hour;
     const key=slot+'-'+top+'-'+use12;
     if(key!==col.key){
       col.a.textContent=lineLabel(C.get(slot,top));
       col.b.textContent=lineLabel(C.get(slot,other(top)));
       col.key=key;
     }
     col.el.style.width=step+'px';
     col.el.style.transform='translateX('+((col.k-fraction)*step)+'px)';
   });
 }
 function render(){
   const first=view(top),last=view(other(top)),east=top==='ny'?first:last;
   const year=first.y!==last.y||first.y!==C.get(Date.now(),'bj').y;
   city(first,first,year);city(last,first,year);
   $('difference').textContent=(top==='bj'?'北京比纽约快 ':'纽约比北京慢 ')+(8-east.shift)+' 小时';
   $('season').textContent=season(east)+' · '+east.abbr;
   setPressed('h12',use12);setPressed('h24',!use12);
   $('now').classList.toggle('live',live);
   $('now').setAttribute('aria-label',live?'正在显示实时时间':'回到现在');
   $('scrub').setAttribute('aria-valuenow',instant/C.minute);
   $('scrub').setAttribute('aria-valuetext',names[top]+first.text+str(first)+'，'+names[last.zone]+last.text+str(last));
   paintRuler();
 }
 function change(t,follow=false){
   if(!inRange(t)){toast('可换算 1970 至 2100 年的日期');return}
   live=follow;instant=C.trim(t);render();
 }
 function tick(){if(live&&!drag&&C.trim(Date.now())!==instant)change(Date.now(),true)}
 setInterval(tick,2500);
 document.addEventListener('visibilitychange',tick);
 window.addEventListener('pageshow',tick);
 window.addEventListener('resize',paintRuler);
 for(const h of [12,24])$('h'+h).onclick=()=>{use12=h===12;save('clock.style',String(h));render()};
 $('swap').onclick=()=>{top=other(top);save('clock.top',top);order();render()};
 $('now').onclick=()=>change(Date.now(),true);
 document.querySelectorAll('[data-delta]').forEach(btn=>btn.onclick=()=>change(instant+Number(btn.dataset.delta)*C.minute));
 const scrub=$('scrub');
 scrub.setAttribute('aria-valuemin',C.earliest/C.minute);
 scrub.setAttribute('aria-valuemax',C.latest/C.minute);
 scrub.addEventListener('pointerdown',ev=>{
   if(drag||ev.button!==0||ev.isPrimary===false)return;
   drag={x:ev.clientX,t:instant,width:stepWidth(),id:ev.pointerId,moved:false,live};
   if(scrub.setPointerCapture)scrub.setPointerCapture(ev.pointerId);
 });
 scrub.addEventListener('pointermove',ev=>{
   if(!drag||drag.id!==ev.pointerId)return;
   const dx=drag.x-ev.clientX;
   if(!drag.moved&&Math.abs(dx)<4)return;
   drag.moved=true;
   const offset=Math.round(dx/drag.width*60);
   const t=Math.min(C.latest,Math.max(C.earliest,drag.t+offset*C.minute));
   if(t!==instant)change(t);
 });
 function endDrag(ev){
   if(!drag||ev.pointerId!==drag.id)return;
   const d=drag;drag=null;
   if(ev.type==='pointercancel'){change(d.t,d.live);return}
   if(!d.moved&&ev.type==='pointerup'){
    const box=$('marks').parentNode.getBoundingClientRect();
    if(ev.clientX>=box.left)change(Math.round(d.t/C.hour+(ev.clientX-box.left-box.width/2)/d.width)*C.hour);
   }
 }
 ['pointerup','pointercancel','lostpointercapture'].forEach(type=>scrub.addEventListener(type,endDrag));
 scrub.addEventListener('keydown',ev=>{
   const delta={ArrowLeft:-5,ArrowRight:5,ArrowUp:15,ArrowDown:-15,PageUp:60,PageDown:-60}[ev.key];
   if(delta){ev.preventDefault();change(instant+delta*C.minute)}
 });
 function dialog(section){
   focusBack=document.activeElement;
   $('modal').hidden=false;$(section).hidden=false;
   $('main').setAttribute('aria-hidden','true');$('main').inert=true;
   document.body.style.overflow='hidden';
   try{history.pushState({twinSheet:true},'','#edit')}catch(e){}
 }
 function dismiss(fromHistory){
   if($('modal').hidden)return;
   if(fromHistory!==true&&history.state&&history.state.twinSheet)history.back();
   editing=null;
   $('modal').hidden=true;$('manual').hidden=true;$('editor').hidden=true;
   $('appearanceSheet').hidden=true;
   $('theme').setAttribute('aria-expanded','false');
   $('main').removeAttribute('aria-hidden');$('main').inert=false;
   document.body.style.overflow='';
   if(focusBack&&focusBack.focus)focusBack.focus({preventScroll:true});
   tick();
 }
 window.addEventListener('popstate',()=>dismiss(true));
 document.querySelectorAll('.close').forEach(b=>b.onclick=dismiss);
 $('modal').onclick=e=>{if(e.target===$('modal'))dismiss()};
 document.addEventListener('keydown',e=>{
   if($('modal').hidden)return;
   if(e.key==='Escape'){e.preventDefault();dismiss()}
   if(e.key==='Tab'){
    const shown=!$('appearanceSheet').hidden?$('appearanceSheet'):editing?$('editor'):$('manual');
    const items=Array.from(shown.querySelectorAll('button:not([disabled]),input,textarea')).filter(el=>el.offsetWidth>0);
    const first=items[0],last=items[items.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
   }
 });
 function showDigits(h,i){
   $('hours').value=C.two(use12?h%12||12:h);
   $('minutes').value=C.two(i);
   editing.pm=h>=12;
 }
 function openEditor(z){
   const t=view(z);
   editing={z,pm:t.h>=12,selected:instant,valid:null};
   $('editTitle').textContent='设置'+names[z]+'时间';
   $('meridiem').hidden=!use12;
   $('date').value=t.iso;
   showDigits(t.h,t.i);
   $('presets').innerHTML='';
   for(const h of [0,9,12,18]){
    const btn=document.createElement('button');
    btn.textContent=use12?['凌晨12点','上午9点','中午12点','下午6点'][[0,9,12,18].indexOf(h)]:C.two(h)+':00';
    btn.onclick=()=>{if(editing){showDigits(h,0);refreshEdit(true)}};
    $('presets').appendChild(btn);
   }
   dialog('editor');refreshEdit(false);
   $('editor').scrollTop=0;
   $('hours').focus({preventScroll:true});$('hours').select();
 }
 function refreshEdit(reset){
   if(!editing)return;
   const ed=editing;
   if(reset)ed.selected=null;
   ed.valid=null;$('apply').disabled=true;
   const label=$('dateLabel'), box=$('choices');
   box.textContent='';
   const date=$('date').value, wh=$('hours').value, wi=$('minutes').value;
   const zero=C.input(date,0,0);
   label.textContent=Number.isFinite(zero)?longDate(C.parts(zero)):'点此选择日期';
   $('prev').disabled=!date||date<='1970-01-01';$('next').disabled=!date||date>='2100-12-31';
   setPressed('am',!ed.pm);setPressed('pm',ed.pm);
   if(!Number.isFinite(zero)||date<'1970-01-01'||date>'2100-12-31'){
     box.textContent='请选择 1970 至 2100 年的日期';return;
   }
   if(!/^\d{1,2}$/.test(wh)||!/^\d{1,2}$/.test(wi)||Number(wi)>59||
      (use12?(Number(wh)<1||Number(wh)>12):Number(wh)>23)){
     box.textContent=use12?'小时填 1–12，分钟填 00–59':'小时填 00–23，分钟填 00–59';return
   }
   const h=use12?(Number(wh)%12+(ed.pm?12:0)):Number(wh);
   const local=C.input(date,h,Number(wi)), candidates=C.candidates(local,ed.z);
   if(!candidates.length){
     box.innerHTML='<span class="hint">这天纽约从 01:59 跳到 03:00，所选时间不存在。</span>';
     for(const move of [-1,1]){
       const alt=C.parts(local+move*C.hour);
       const btn=document.createElement('button');
       btn.textContent='改为 '+str(alt);
       btn.onclick=()=>{showDigits(alt.h,alt.i);refreshEdit(true)};
       box.appendChild(btn);
     }
     return;
   }
   if(candidates.length===2){
     box.innerHTML='<span class="hint">纽约这天有两个 '+str(C.parts(local))+'，请选择对应的时段。</span>';
     candidates.forEach((t,i)=>{
       const ny=C.get(t,'ny'), bj=C.get(t,'bj'), btn=document.createElement('button');
       btn.innerHTML='<span>第'+(i?'二':'一')+'次 · '+ny.abbr+'</span><b>北京 '+str(bj)+'</b>';
       btn.setAttribute('aria-pressed',String(ed.selected===t));
       btn.onclick=()=>{ed.selected=t;refreshEdit(false)};
       box.appendChild(btn);
     });
     if(candidates.indexOf(ed.selected)<0)return;
   }else{
     ed.selected=candidates[0];
     const target=C.get(ed.selected,other(ed.z));
     box.innerHTML=names[target.zone]+' '+(target.y!==C.parts(local).y?target.y+'年':'')+target.text+' '+target.week+'　<strong>'+str(target)+'</strong> '+target.abbr;
   }
   if(inRange(ed.selected)){ed.valid=ed.selected;$('apply').disabled=false}
 }
 function apply(){
   if(!editing||editing.valid===null)return;
   const t=editing.valid;
   dismiss();change(t);
 }
 $('apply').onclick=apply;
 $('date').onchange=()=>refreshEdit(true);
 $('date').oninput=()=>refreshEdit(true);
 for(const key of ['prev','next'])$(key).onclick=()=>{
    const t=C.input($('date').value,0,0);
    if(Number.isFinite(t)){$('date').value=C.parts(t+(key==='prev'?-1:1)*C.day).iso;refreshEdit(true)}
 };
 for(const key of ['am','pm'])$(key).onclick=()=>{editing.pm=key==='pm';refreshEdit(true)};
 for(const id of ['hours','minutes']){
    const el=$(id);
    el.onclick=()=>el.select();
    el.onfocus=()=>el.select();
    el.oninput=()=>{
      el.value=el.value.replace(/\D/g,'').slice(0,2);
      refreshEdit(true);
      if(id==='hours'&&el.value.length===2&&Number(el.value)<=(use12?12:23)){
        $('minutes').focus();$('minutes').select()
      }
    };
    el.onblur=()=>{if(el.value.length===1)el.value='0'+el.value};
    el.onkeydown=e=>{
     if(e.key==='Enter'){
       e.preventDefault();
       if(id==='hours'){$('minutes').focus();$('minutes').select()}else apply()
     }else if(e.key==='Backspace'&&id==='minutes'&&!el.value){
       e.preventDefault();$('hours').focus();$('hours').select();
     }
    }
 }
 function infoLine(z){
   const t=view(z);
   return (z==='bj'?'北京（UTC+8）':'纽约（美东 '+t.abbr+'）')+' '+longDate(t)+' '+str(t);
 }
 $('copy').onclick=async ()=>{
   const text=infoLine(top)+'\n'+infoLine(other(top));
   const tmp=document.createElement('textarea');
   tmp.style.cssText='position:fixed;top:0;left:0;opacity:0;pointer-events:none;font-size:16px';
   tmp.value=text;tmp.readOnly=true;
   document.body.appendChild(tmp);tmp.select();tmp.setSelectionRange(0,text.length);
   let ok=false;
   try{ok=!!document.execCommand('copy')}catch(e){}
   tmp.remove();
   if(!ok&&navigator.clipboard&&navigator.clipboard.writeText){
     try{await navigator.clipboard.writeText(text);ok=true}catch(e){}
   }
   if(ok)toast('已复制两地时间');
   else{dialog('manual');$('copyText').value=text;$('copyText').focus();$('copyText').select()}
 };
 order();render();
})();
