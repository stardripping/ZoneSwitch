"""Binary XML and resource table for the single-activity app, packed in AOSP's resource format."""
from pathlib import Path
import xml.etree.ElementTree as ET
import struct

def p(fmt,*v): return struct.pack('<'+fmt,*v)
def u32(*v):return p('I'*len(v),*v)
def aligned(b): return b+b'\0'*(-len(b)%4)
def chunk(kind,extra,body):
    return p('HHI',kind,8+len(extra),8+len(extra)+len(body))+extra+body

pkg='dev.shuangcheng.clock.night'
iconpath='res/drawable-xxxhdpi/icon.png'
xmlns="http://schemas.android.com/apk/res/android"
null=0xffffffff
def stringpool(seq):
    assert len(seq)==len(set(seq))
    offsets,strings=[],bytearray()
    for s in seq:
        offsets.append(len(strings))
        encoded=s.encode('utf-8')
        assert len(encoded)<128
        strings.extend(bytes([len(s.encode('utf-16le'))//2,len(encoded)])+encoded+b'\0')
    return chunk(1,u32(len(seq),0,0x100,28+len(seq)*4,0),u32(*offsets)+aligned(bytes(strings)))

def resources():
    pathlist=stringpool([iconpath])
    types=stringpool(['drawable'])
    keys=stringpool(['icon'])
    # RES_TABLE_TYPE_SPEC + RES_TABLE_TYPE. One drawable in the xxxhdpi configuration.
    spec=chunk(0x202,p('BBHI',1,0,0,1),u32(0x100))
    config=bytearray(64)
    struct.pack_into('<I',config,0,64)
    struct.pack_into('<H',config,14,640)
    entry=p('HHI',8,0,0)+p('HBBI',8,0,3,0)
    typechunk=chunk(0x201,p('BBHII',1,0,0,1,24+len(config))+bytes(config),u32(0)+entry)
    pname=pkg.encode('utf-16le').ljust(256,b'\x00')
    header=u32(0x7f)+pname+u32(288,1,288+len(types),1,0)
    package=chunk(0x200,header,types+keys+spec+typechunk)
    return chunk(2,u32(1),pathlist+package)

ids={'theme':0x01010000,'label':0x01010001,'icon':0x01010002,'name':0x01010003,
    'exported':0x01010010,'configChanges':0x0101001f,'minSdkVersion':0x0101020c,
    'versionCode':0x0101021b,'versionName':0x0101021c,'windowSoftInputMode':0x0101022b,
    'targetSdkVersion':0x01010270,'allowBackup':0x01010280,'usesCleartextTraffic':0x010104ec}
def manifest():
    root=ET.parse('src/app/src/main/AndroidManifest.xml').getroot()
    ns='{'+xmlns+'}'
    root.set("package",pkg)
    root.set(ns+"versionCode","2")
    root.set(ns+"versionName","1.1")
    root.insert(0,ET.Element("uses-sdk",{ns+"minSdkVersion":"28",ns+"targetSdkVersion":"34"}))
    pool=list(ids)
    def idx(s):
        if s not in pool:pool.append(s)
        return pool.index(s)
    def node(kind,data,line=1):return chunk(kind,u32(line,null),data)
    prefix=idx('android')
    uri=idx(xmlns)
    def attr(a,x):
        aname=a.rsplit('}',1)[-1]
        nsidx=uri if a.startswith(ns) else null
        if nsidx!=null:assert aname in ids
        raw=null
        if x.startswith('@'):
            kind=1
            value={'@android:style/Theme.Material.NoActionBar':0x0103022e,'@drawable/icon':0x7f010000}[x]
        elif x in ['true','false']:
            kind=0x12
            value=null if x=='true' else 0
        elif aname in ['versionCode','minSdkVersion','targetSdkVersion']:
            kind=0x10
            value=int(x)
        elif aname=='windowSoftInputMode':
            kind=0x11
            value={'adjustResize':0x10}[x]
        elif aname=='configChanges':
            kind=0x11
            value=sum({'keyboardHidden':32,'orientation':128,'screenSize':1024,'smallestScreenSize':2048,'screenLayout':256,'uiMode':512}[v] for v in x.split('|'))
        else:
            kind=3
            value=raw=idx(x)
        return u32(nsidx,idx(aname),raw)+p('HBBI',8,0,kind,value)
    def element(el,depth):
        tag=idx(el.tag)
        attrs=sorted(el.attrib.items(),key=lambda kv:ids.get(kv[0].rsplit('}',1)[-1],null))
        data=p('IIHHHHHH',null,tag,20,20,len(attrs),0,0,0)+b''.join(attr(a,s) for a,s in attrs)
        return node(0x102,data,depth)+b''.join(element(c,depth+1) for c in el)+node(0x103,u32(null,tag),depth)
    content=node(0x100,u32(prefix,uri))+element(root,2)+node(0x101,u32(prefix,uri))
    return chunk(3,b'',stringpool(pool)+chunk(0x180,b'',u32(*list(ids.values())))+content)
if __name__=='__main__':
    Path('build').mkdir(exist_ok=True)
    Path('build/resources.arsc').write_bytes(resources())
    Path('build/AndroidManifest.xml').write_bytes(manifest())
