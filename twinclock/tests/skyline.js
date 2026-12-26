const fs=require("fs"),vm=require("vm"),sharp=require("sharp"),assert=require('node:assert/strict');
const city=vm.runInNewContext(fs.readFileSync("src/scenes.js","utf8")+"\nscenes;");
const css=fs.readFileSync("src/style.css","utf8");
const values=s=>Object.fromEntries([...s.matchAll(/--(\w+):(#[0-9a-f]+)/g)].map(m=>[m[1],m[2]]));
const rule=s=>css.split('\n'+s+'{')[1].split('}')[0];
const lum=c=>{
 const channels=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
};
const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const ui=values(rule(':root[data-theme=dark]'));
for(const [a,b] of [['txt','bg'],['txt','paper'],['sub','bg'],['sub','paper'],['txt','control'],['inverse','primary'],['live','mint'],['orange','paper']]){
 assert.ok(ratio(ui[a],ui[b])>4.5,a+' | '+b);
}
const base=values(rule('.city'));
const imgs=[];
for(const [i,z] of ['bj','ny'].entries())for(const [j,phase] of ['day','dusk','night'].entries()){
 const s=phase==='day'?'':'[data-phase='+phase+']';
 const dark=rule('[data-theme=dark] .city'+s);
 const colors=Object.assign({},base,values(rule('.city'+s)),values(rule('[data-theme=dark] .city')),values(dark));
 const fill=dark.match(/linear-gradient\((.*?)\)/)[1].match(/#[\da-f]{6}/g);
 for(const k of ['fg','secondary']){
   const r=ratio(colors[k],colors.left);
   assert.ok(r>4.5);
   if(i===0)console.log(phase,k,r.toFixed(1));
 }
 const graphic=city(z).replace('<svg ', '<svg width="400" height="190" xmlns="http://www.w3.org/2000/svg" ').replace(/var\(--(\w+)\)/g,(_,key)=>colors[key]).replace('class="'+(phase==='night'?'sun':'moon')+'"','display="none"').replaceAll(/(fill="#fff(?:df0|7de)" opacity=")[^"]+"/g,'$1.08"').replace('</defs>', '<linearGradient id="bg" x2=".6" y2="1"><stop stop-color="'+fill[0]+'"/><stop offset=".65" stop-color="'+fill[1]+'"/><stop offset="1" stop-color="'+fill[2]+'"/></linearGradient></defs><rect width="400" height="190" fill="url(#bg)"/>');
 assert.ok(!graphic.includes("undefined"));
 imgs.push({input:Buffer.from(graphic),top:201*i,left:411*j});
}
fs.mkdirSync("build",{recursive:true});
sharp({create:{width:1222,height:391,channels:3,background:ui.bg}}).composite(imgs).png().toFile('build/skyline-dark.png');
