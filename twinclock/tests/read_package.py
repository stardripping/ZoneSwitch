"""Independently decode the APK's binary XML, icon table and DEX instructions for inspection."""
import struct, zlib, hashlib, sys, zipfile
from pathlib import Path
from xml.etree.ElementTree import Element, SubElement, tostring, indent

def uint(b,i):return struct.unpack_from('<I',b,i)[0]
def ushort(b,i):return struct.unpack_from('<H',b,i)[0]
def pieces(b,offset):
    while offset<len(b):
        size=uint(b,offset+4)
        assert size%4==0 and 8<=size<=len(b)-offset
        yield b[offset:offset+size]
        offset+=size
def pool(b):
    assert ushort(b,0)==1 and ushort(b,2)==28 and uint(b,16)==256
    offs=uint(b,20);items=[]
    for i in range(uint(b,8)):
        pos=offs+uint(b,28+4*i);length=b[pos+1]
        items.append(b[pos+2:pos+2+length].decode('utf-8'))
        assert b[pos+2+length]==0
    return items
def decode_xml(b):
    assert ushort(b,0)==3 and uint(b,4)==len(b)
    stack=[]
    for q in pieces(b,8):
        kind=ushort(q,0)
        if kind==1:strings=pool(q)
        elif kind==0x180:res=struct.unpack_from('<'+'I'*((len(q)-8)//4),q,8)
        elif kind==0x100:
            assert strings[uint(q,16)]=='android' and strings[uint(q,20)]=='http://schemas.android.com/apk/res/android'
            ns=uint(q,20)
        elif kind==0x102:
            n=strings[uint(q,20)]
            if not stack:root=el=Element(n)
            else:el=SubElement(stack[-1],n)
            stack.append(el)
            off=16+ushort(q,24);idx=0
            for _ in range(ushort(q,28)):
                namespace,key,raw,sz,zero,dt,v=struct.unpack_from('<IIIHBBI',q,off)
                off+=ushort(q,26)
                assert sz==8 and not zero
                if namespace!=0xffffffff:
                    assert namespace==ns and res[key]>idx
                    idx=res[key]
                if dt==3:assert raw==v
                val=strings[v] if dt==3 else str(v) if dt==16 else str(bool(v)) if dt==18 else hex(v)
                el.set(strings[key],val)
            assert off==len(q)
        elif kind==0x103:
            assert stack.pop().tag==strings[uint(q,20)]
        else:assert kind==0x101 and not stack
    assert root.find('uses-sdk').get('minSdkVersion')=='28'
    assert root.find('application/activity').get('name')==root.get('package')+'.MainActivity'
    assert root.find('application/activity').get('exported')=='True'
    assert not root.findall('uses-permission')
    assert root.find('application').get('icon')=='0x7f010000'
    assert root.find('application').get('theme')=='0x103022e'
    assert root.get('versionName')=='1.1'
    assert int(root.find('application/activity').get('configChanges'),16)&512
    indent(root)
    print(tostring(root,encoding='unicode'))
    return root.get('package')
def resource_check(b,pkg,archive):
    assert ushort(b,0)==2 and uint(b,4)==len(b) and uint(b,8)==1
    st,package=pieces(b,12)
    values=pool(st)
    assert ushort(package,0)==512 and uint(package,8)==127
    assert package[12:268].decode('utf-16-le').rstrip('\0')==pkg
    t,k,spec,typ=pieces(package,ushort(package,2))
    assert pool(t)==['drawable'] and pool(k)==['icon']
    assert ushort(spec,0)==0x202 and ushort(typ,0)==0x201
    assert typ[8]==1 and uint(typ,12)==1 and ushort(typ,34)==640
    off=uint(typ,16)+uint(typ,ushort(typ,2))
    assert struct.unpack_from('<HHIHBB',typ,off)==(8,0,0,8,0,3)
    path=values[uint(typ,off+12)]
    assert archive.read(path).startswith(b'\x89PNG')
    print('Icon resource ->',path)
def uleb(b,off):
    n=0;i=0
    while True:
        v=b[off];off+=1;n|=(v&127)<<i
        if v<128:return n,off
        i+=7
def dex_check(b,pkg):
    assert b[:8]==b'dex\n035\0' and uint(b,8)==zlib.adler32(b[12:])
    assert b[12:32]==hashlib.sha1(b[32:]).digest()
    assert uint(b,32)==len(b) and uint(b,36)==112 and uint(b,40)==0x12345678
    mp=uint(b,52)
    rows=[struct.unpack_from('<HHII',b,mp+4+12*i) for i in range(uint(b,mp))]
    assert [r[-1] for r in rows]==sorted(r[-1] for r in rows)
    assert uint(b,108)+uint(b,104)==len(b)
    def table(off,size):
        count,base=struct.unpack_from('<II',b,off)
        assert base%4==0
        return [base+size*i for i in range(count)]
    strs=[]
    for at in table(56,4):
        length,begin=uleb(b,uint(b,at))
        assert b[length+begin]==0
        strs.append(b[begin:begin+length].decode('ascii'))
    assert strs==sorted(set(strs))
    ty=[strs[uint(b,i)] for i in table(64,4)]
    assert ty==sorted(set(ty))
    protos=[]
    for a in table(72,12):
        sn,ret,off=struct.unpack_from('<III',b,a)
        args=tuple(ty[ushort(b,off+4+i*2)] for i in range(uint(b,off))) if off else ()
        proto=(ty[ret],args)
        assert strs[sn]==''.join(v[0] for v in (ty[ret],*args))
        protos.append(proto)
    assert protos==sorted(set(protos))
    methods=[]
    for at in table(88,8):
        c,pi,n=struct.unpack_from('<HHI',b,at)
        methods.append((ty[c],strs[n],protos[pi]))
    assert methods==sorted(set(methods))
    fields=[]
    for at in table(80,8):
        c,ti,n=struct.unpack_from('<HHI',b,at)
        fields.append((ty[c],strs[n],ty[ti]))
    assert fields==sorted(set(fields)) and len(fields)==3
    classes=table(96,32)
    assert len(classes)==2
    for i,cl in enumerate(classes):
        cls=ty[uint(b,cl)]
        assert cls=='L'+pkg.replace('.','/')+['/MainActivity;','/ThemeClient;'][i]
        assert ty[uint(b,cl+8)]==['Landroid/app/Activity;','Landroid/webkit/WebChromeClient;'][i]
        at=uint(b,cl+24)
        nvirtual=[3,1][i]
        assert b[at:at+4]==bytes([0,1,1,nvirtual])
        at+=4
        field_id,at=uleb(b,at)
        flags,at=uleb(b,at)
        assert fields[field_id][0]==cls and flags==[2,18][i]
        print(cls)
        for i in range(1+nvirtual):
            delta,at=uleb(b,at);access,at=uleb(b,at);code,at=uleb(b,at)
            mid=delta if i<=1 else mid+delta
            name=methods[mid]
            assert code%4==0 and name[0]==cls
            nr,ins,outs,tries,dbg,size=struct.unpack_from('<HHHHII',b,code)
            assert ins==len(name[2][1])+1 and not tries and not dbg
            units=struct.unpack_from('<'+'H'*size,b,code+16)
            print(name[1],hex(access),nr,'registers')
            pc=0;targets=[];starts=[]
            while pc<size:
                starts.append(pc)
                w=units[pc];op=w&255;r=w>>8;sz=1
                if op in [0x6e,0x6f,0x70]:
                    sz=3;cnt=w>>12;target=methods[units[pc+1]]
                    regs=[(units[pc+2]>>(4*i))&15 for i in range(cnt)]
                    assert len(target[2][1])+1==cnt<=outs and all(t<nr for t in regs)
                    desc={0x6e:'virtual',0x6f:'super',0x70:'direct'}[op]+' '+target[0].split('/')[-1][:-1]+'.'+target[1]+' '+str(regs)
                elif op in (10,12,14):
                    desc={10:'result',12:'result-object',14:'return'}[op]+' v'+str(r)
                    if op!=14:assert target[2][0] in ['Z','I'] if op==10 else target[2][0].startswith('L')
                elif op in (0x12,0x13,0x14,0x1a,0x22):
                    sz={0x12:1,0x13:2,0x14:3,0x1a:2,0x22:2}[op]
                    val=r>>4 if sz==1 else units[pc+1] if sz==2 else units[pc+2]*65536+units[pc+1]
                    if op==0x22:val='new '+ty[val]
                    elif op==0x1a:val=strs[val]
                    desc='v'+str(r&15)+' <- '+str(val)
                elif op in (0x52,0x54,0x5b):
                    sz=2
                    assert r&15<nr and r>>4<nr
                    obj,key,typ=fields[units[pc+1]]
                    assert (op==0x52)==(typ=='I')
                    desc=('put' if op==0x5b else 'get')+' v%d, v%d.%s'%(r&15,r>>4,key)
                elif op==0xdd:
                    sz=2
                    desc='v%d <- v%d & %d'%(r,units[pc+1]&255,units[pc+1]>>8)
                elif op==0x33:
                    sz=2
                    targets.append(pc+units[pc+1])
                    desc='if v%d != v%d goto %d'%(r&15,r>>4,targets[-1])
                elif op==0x28:
                    targets.append(pc+r);desc='goto %d'%targets[-1]
                elif op==0x38:
                    sz=2;targets.append(pc+units[pc+1]);desc='if v%d == 0 goto %d'%(r,targets[-1])
                else:raise ValueError(hex(op))
                print(' ',pc,desc)
                pc+=sz
            assert pc==size and all(x in starts for x in targets) and units[-1]==14
if __name__=='__main__':
    filepath=Path(sys.argv[1])
    data=filepath.read_bytes()
    with zipfile.ZipFile(filepath) as doc:
        assert doc.testzip() is None
        for item in doc.infolist():
            if item.compress_type==0:
                h=item.header_offset
                assert (h+30+ushort(data,h+26)+ushort(data,h+28))%4==0
        assert doc.getinfo('resources.arsc').compress_type==0
        pkg=decode_xml(doc.read('AndroidManifest.xml'))
        resource_check(doc.read('resources.arsc'),pkg,doc)
        dex_check(doc.read('classes.dex'),pkg)
    print("Package inspection passed")
