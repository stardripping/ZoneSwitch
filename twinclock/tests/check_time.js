const fs=require('fs'),vm=require('vm'),assert=require('assert');
const content=fs.readFileSync(process.argv[2]||'src/app/src/main/assets/index.html','utf8');
let src=content.split('<script id="clock">')[1].split('</script>')[0];
const C=vm.runInNewContext(src+'\nClock;');
const S=(ms,z)=>{const t=C.get(ms,z);return t.iso+' '+C.display(t,false)+' '+t.abbr;};
const check=(d,h,m,z,expected)=>{
 const a=C.candidates(C.input(d,h,m),z);
 assert.deepStrictEqual(Array.from(a,k=>S(k,z==='bj'?'ny':'bj')),expected);
};
check('2026-01-01',0,5,'bj',['2025-12-31 11:05 EST']);
check('2026-12-31',23,59,'ny',['2027-01-01 12:59 UTC+8']);
check('2026-06-01',12,0,'bj',['2026-06-01 00:00 EDT']);
check('2026-06-01',11,59,'bj',['2026-05-31 23:59 EDT']);
check('2024-02-29',23,30,'ny',['2024-03-01 12:30 UTC+8']);
check('2026-03-08',1,59,'ny',['2026-03-08 14:59 UTC+8']);
check('2026-03-08',2,1,'ny',[]);
check('2026-03-08',2,30,'ny',[]);
check('2026-03-08',3,0,'ny',['2026-03-08 15:00 UTC+8']);
check('2026-11-01',1,30,'ny',['2026-11-01 13:30 UTC+8','2026-11-01 14:30 UTC+8']);
check('2026-11-01',2,0,'ny',['2026-11-01 15:00 UTC+8']);
check('2026-11-01',13,59,'bj',['2026-11-01 01:59 EDT']);
check('2026-11-01',14,0,'bj',['2026-11-01 01:00 EST']);
check('2027-03-14',2,30,'ny',[]);
check('2006-03-15',12,0,'bj',['2006-03-14 23:00 EST']);
check('2025-02-29',10,30,'bj',[]);
assert.equal(C.display({h:0,i:8},true),'12:08');
assert.equal(C.display({h:12,i:18},true),'12:18');
let n=0;
for(let t=C.earliest;t<=C.latest;t+=37*C.hour+23*C.minute){
 for(const z of ['bj','ny']){
  const a=C.get(t,z);
  assert.ok(C.candidates(C.input(a.iso,a.h,a.i),z).includes(t),S(t,z));
  n++;
 }
}
console.log('16 directed cases, 12h rendering and '+n+' round-trips passed in '+Intl.DateTimeFormat().resolvedOptions().timeZone);
