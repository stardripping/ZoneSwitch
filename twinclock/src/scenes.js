// Vector skyline layers. Only the palette and celestial layer depend on the hour.
const scenes = (() => {
 const rect=(x,y,w,h,c,a=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" opacity="'+a+'"/>';
 const path=(d,c,a=1)=>'<path d="'+d+'" fill="'+c+'" opacity="'+a+'"/>';
 const line=(d,c,w=1,a=1)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" opacity="'+a+'" stroke-linecap="round"/>';
 const circ=(x,y,r,c,a=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" opacity="'+a+'"/>';
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const place=(x,y,obj,s=1)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+obj+'</g>';
 const ink='var(--ink)', front='var(--front)', mid='var(--mid)', far='var(--far)', edge='var(--edge)', lit='var(--lit)', light='var(--light)';
 function temple(){
  let r=path('M-38 139H38V162H-38Z',mid);
  for(let i=-5;i<=5;i++){
   const x=i*6.5;
   r+=rect(x-2.6,130,4.9,22,front);
   r+=rect(x-2.2,134,4.1,11,lit,.72)+rect(x-.45,133,.9,18,mid)+rect(x-2.3,137,4.6,.8,mid);
   r+=rect(x+2.7,133,1.1,19,edge);
  }
  function roof(y,w,h){
   const d='M-'+w+' 0 Q-'+(w*.42)+' -3 0 -'+h+' Q'+(w*.42)+' -3 '+w+' 0 Q0 13 -'+w+' 0Z';
   let ribs=repeat(25,i=>line('M0 -'+(h-.5)+' Q'+((i-12)*w/31)+' -2 '+((i-12)*w/12)+' 0',edge,.65,.47));
   return place(0,y,rect(-w*.73,2,w*1.46,12,front)+rect(-w*.72,5,w*1.44,4,mid)+
    repeat(19,i=>rect((i-9)*w*.075-1,5,1.7,2,lit,.8))+
    path(d,ink)+ribs+path('M-'+w+' -1 Q0 6 '+w+' -1 L'+(w-2)+' 2 Q0 10 -'+(w-2)+' 2Z',front)+
    line('M-'+w+' -1 Q0 5 '+w+' -1',edge,1.6)+line('M-'+w+' 0l-2 -2M'+w+' 0l2 -2',edge,1.3));
  }
  r+=roof(125,53,24)+roof(106,45,25)+roof(87,36,29);
  r+=path('M-4 65 Q-4 62 -2 60 L-1 52 L0 45 L1 52 L2 60 Q4 62 4 65Z',edge)+circ(0,55,2.3,lit)+circ(0,48,1.25,edge);
  r+=rect(-6,107,12,13,ink)+line('M-5 119 V108 H5 V119Z',lit,.8)+line('M0 110v7M-2 113h4',lit,.9);
  r+=rect(-44,150,88,4,edge)+rect(-50,154,100,6,front)+rect(-56,160,112,5,mid)+rect(-60,165,120,10,front);
  for(let i=0;i<3;i++){
   const w=46+i*8, y=149+i*7;
   r+=line('M-'+w+' '+y+' h'+w*2,edge,1.2);
   r+=repeat(17,j=>rect(-w+j*w/8-1,y-3,1.8,6,edge));
  }
  r+=path('M-8 151H8L22 179H-22Z',mid);
  r+=repeat(9,i=>rect(-9-i*1.25,152+i*2.8,18+i*2.5,1.1,edge));
  return r;
 }
 function forest(x,y,s){
  const layer=path('M-25 55Q-10 42 -2 25H-18Q-5 20 0 2Q5 20 18 25H2Q8 42 25 55Z',front);
  return place(x,y,layer+rect(-1,40,2,25,front),s);
 }
 function beijing(){
  let r=path('M75 186L167 144 185 147 215 122 225 126 254 100 266 102 296 90 318 106 382 77 410 83V190H80Z',far,.64);
  r+=path('M115 188L177 166 194 147 214 141 231 123 248 125 263 119 287 123 354 106 368 111 399 94 406 90V190H115Z',far);
  r+=path('M116 190L174 170 200 166 224 148 258 141 278 128 315 138 338 122 360 125 399 110 410 112V190Z',mid,.7);
  // The distant pavilion, layered ridges, and Hall of Prayer for Good Harvests.
  r+=place(228,142,path('M-14 0Q-5 -1 0 -8Q5 -1 14 0L9 2V9H-9V2Z',mid)+line('M0 -13V-7',mid,1.5)+rect(-4,3,8,4,edge,.7));
  r+=place(314,0,temple());
  r+=path('M132 190Q183 155 204 158T256 165Q294 176 324 174T407 144V192Z',front,.85);
  r+=forest(385,99,1.05)+forest(369,126,.72)+forest(400,124,.83)+forest(256,130,.65)+forest(246,143,.49);
  for(let i=0;i<3;i++){
   const c=[mid,front,ink][i];
   r+=repeat(20,k=>circ(146+k*14,184+Math.sin(k*1.13+i)*5+i*8-((k>14)?(k-14)*5:0),10+(k%5)*2,c,.97));
  }
  return r;
 }
 function building(x,top,w,c,windowCount,seed) {
  let r=rect(x,top,w,170-top,c)+rect(x+w*.73,top,w*.27,170-top,ink,.2);
  if(windowCount){
   for(let j=0;j<Math.floor((166-top)/5);j++){
    for(let i=0;i<windowCount;i++){
     if((i*47+j*59+seed*17+i*j*7)%13<6)
      r+=rect(1.8+x+(w-2)*i/windowCount,top+3+j*5,1.5,2.3,lit,((i+j)%4+2)/6);
    }
   }
  }
  return r;
 }
 function ny(){
  let r=repeat(20,i=>building(174+12*i,92+Math.sin(i*1.33)*20+(i%3)*10,9+(i%5)*2.5,far,0,i));
  r+=repeat(12,i=>building(181+19*i,123+Math.sin(i*3)*20-(i%3)*14,13+(i%5)*2,mid,3,i));
  r+=place(367,0,path('M-11 159V92L-7 81L0 58L7 81L11 92V159Z',front)+line('M0 52V73',front,1.3)+
    repeat(4,i=>line('M-'+(3+i*2)+' '+(82+i*5)+'Q0 '+(64+i*4)+' '+(3+i*2)+' '+(82+i*5),edge,1.2))+
    building(-11,95,22,front,5,8));
  r+=place(300,0,
   path('M-20 158V108H-16V74H-12V63H-9V56H-4V47H-2V40H2V47H4V56H9V63H12V74H16V108H20V158Z',front)+
   line('M0 26V50',front,1.7)+circ(0,26,1.2,lit)+rect(-1,42,2,15,edge)+rect(-7,58,14,4,edge)+
   rect(-10,65,20,6,mid)+rect(-13,75,26,80,mid)+rect(4,64,6,94,front)+
   repeat(7,i=>rect(-11+i*3.4,76,1.3,66,ink,.65))+
   repeat(14,i=>rect(-11,77+i*4.4,22,1,edge,.59))+
   repeat(8,i=>rect(-7+i*2,65,1,5,lit,.73))+
   rect(11,73,3,84,front));
  r+=building(213,132,16,front,3,4)+building(249,109,23,front,4,4)+building(263,130,27,ink,4,2);
  r+=building(313,121,25,front,4,3)+building(343,137,31,ink,6,7)+building(387,101,19,front,4,2);
  r+=rect(187,161,214,12,front)+rect(145,170,256,21,mid);
  r+=repeat(35,i=>rect(189+(i*113)%214,171+(i*29)%19,3+i%14,.8,i%3===0?lit:front,.42));
  // Brooklyn Bridge
  let cable='M164 165 Q202 162 236 120 Q294 176 351 108 Q380 128 410 126';
  for(let i=0;i<26;i++) {
   let x=199+8*i,u=(x-236)/115;
   let y=x<236?165-45*Math.pow((x-164)/72,2):(x<351?(1-u)*(1-u)*120+2*u*(1-u)*176+u*u*108:108+.6*(x-351)-.005*(x-351)**2);
   let end=167-(x-170)*.128;
   if(y<end)r+=line('M'+x+' '+y+'V'+end,front,.9,.94);
  }
  r+=line(cable,ink,1.85)+line('M172 167L406 137',ink,5)+line('M172 163L406 133',edge,.95);
  r+=repeat(26,i=>circ(186+i*8.2,160-i*1.055,.9,lit,.98));
  const tower=path('M-11 0H11V60H5V42Q0 32 -5 42V60H-11ZM-6 30H-1V11Q-3.5 3 -6 11ZM1 30H6V11Q3.5 3 1 11Z',ink)
     .replace('<path','<path fill-rule="evenodd"')+rect(-12,-1,24,4,front)+rect(-9,-3,5,2,ink)+rect(4,-3,5,2,ink)+
     line('M-10 4V56M-11 32H10',edge,.8,.86)+rect(-13,59,26,4,ink);
  r+=place(236,119,tower,.85)+place(351,107,tower,1.12);
  return r;
 }
 function sky(z){
  const x=z==='bj'?266:346,y=z==='bj'?54:42;
  const cloud=path('M0 0Q5 -7 15 -6Q24 -19 38 -7Q52 -8 57 0Z',light,.56);
  const stars=repeat(32,i=>{
   const u=185+(i*83)%218,v=9+(i*47)%91;
   return i%7?circ(u,v,.55+(i%3)*.43,light,.33+(i%5)*.13):place(u,v,path('M0 -4L1 -1L4 0L1 1L0 4L-1 1L-4 0L-1 -1Z',light,.93),.95);
  });
  return '<g class="sun">'+circ(x,y,43,'#fffdf0',.17)+circ(x,y,34,'#fff7de',.28)+circ(x,y,26,'url(#solar'+z+')')+
    place(214,78,cloud,.85)+place(333,40,cloud,.9)+place(347,62,cloud,.45)+
    place(z==='bj'?213:230,44,line('M0 0q6 0 8 5q0 -5 7 -8m4 -9q4 0 6 3q3 -5 8 -5M-10 13q4 0 6 3q1 -4 5 -5',front,1.55,.85))+'</g>'+
    '<g class="moon">'+stars+circ(x,y,39,'#fdf0be',.045)+circ(x,y,30,'#fdf0be',.085)+
    place(x,y,path('M4 -19A20 20 0 1 0 19 9A19 19 0 0 1 4 -19Z','var(--moon)'))+'</g>';
 }
 function city(z){
  return '<svg class="view" viewBox="0 0 400 190" preserveAspectRatio="none" aria-hidden="true"><defs>'+
   '<linearGradient id="solar'+z+'" x2="0" y2="1"><stop stop-color="var(--sunTop)"/><stop offset="1" stop-color="var(--sunBottom)"/></linearGradient>'+
   '<linearGradient id="veil'+z+'"><stop offset="0%" stop-color="var(--left)"/><stop offset="34%" stop-color="var(--left)" stop-opacity=".98"/><stop offset="51%" stop-color="var(--left)" stop-opacity=".76"/><stop offset="73%" stop-color="var(--left)" stop-opacity="0"/></linearGradient>'+
   '</defs>'+sky(z)+(z==='bj'?beijing():ny())+rect(0,0,400,190,'url(#veil'+z+')')+'</svg>';
 }
 return city;
})();
