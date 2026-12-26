"""Small DEX 035 emitter for the platform-only methods in MainActivity.java."""
from pathlib import Path
import hashlib, struct, zlib
from android_resources import pkg, aligned, u32, p

def leb(x):
    assert 0<=x<=0xffffffff
    return bytes([x]) if x<128 else bytes([x&127|128])+leb(x>>7)

A='Landroid/app/Activity;'
B='Landroid/os/Bundle;'
C='Landroid/content/Context;'
V='Landroid/view/View;'
W='Landroid/view/Window;'
Web='Landroid/webkit/WebView;'
Settings='Landroid/webkit/WebSettings;'
Chrome='Landroid/webkit/WebChromeClient;'
Main='L'+pkg.replace('.','/')+'/MainActivity;'
Str='Ljava/lang/String;'
Object='Ljava/lang/Object;'
Res='Landroid/content/res/Resources;'
Cfg='Landroid/content/res/Configuration;'
Callback='Landroid/webkit/ValueCallback;'
Client='L'+pkg.replace('.','/')+'/ThemeClient;'
URLs=['file:///android_asset/index.html#android-'+suffix for suffix in ['dark','light']]
Signals=['window.syncDeviceDark && window.syncDeviceDark('+v+')' for v in ['true','false']]
Title='TwinClock Light'
def dex():
    methods=set()
    def method(cl,name,rv='V',*args):
        x=(cl,name,(rv,tuple(args)))
        methods.add(x)
        return x
    init=method(Main,'<init>')
    onCreate=method(Main,'onCreate','V',B)
    back=method(Main,'onBackPressed')
    superinit=method(A,'<init>')
    supercreate=method(A,'onCreate','V',B)
    superback=method(A,'onBackPressed')
    getwin=method(A,'getWindow',W)
    status=method(W,'setStatusBarColor','V','I')
    nav=method(W,'setNavigationBarColor','V','I')
    decor=method(W,'getDecorView',V)
    flags=method(V,'setSystemUiVisibility','V','I')
    webinit=method(Web,'<init>','V',C)
    getsettings=method(Web,'getSettings',Settings)
    settings=[method(Settings,'set'+s,'V','Z') for s in
        ['AllowFileAccess','AllowContentAccess','BlockNetworkLoads','DomStorageEnabled','JavaScriptEnabled']]
    zoom=method(Settings,'setTextZoom','V','I')
    chromeinit=method(Chrome,'<init>')
    setchrome=method(Web,'setWebChromeClient','V',Chrome)
    setview=method(A,'setContentView','V',V)
    load=method(Web,'loadUrl','V',Str)
    canback=method(Web,'canGoBack','Z')
    goback=method(Web,'goBack')
    getresources=method(A,'getResources',Res)
    getconfig=method(Res,'getConfiguration',Cfg)
    onchange=method(Main,'onConfigurationChanged','V',Cfg)
    superchange=method(A,'onConfigurationChanged','V',Cfg)
    evaluate=method(Web,'evaluateJavascript','V',Str,Callback)
    bgcolor=method(V,'setBackgroundColor','V','I')
    clinit=method(Client,'<init>','V',W)
    title=method(Client,'onReceivedTitle','V',Web,Str)
    equal=method(Str,'equals','Z',Object)
    fweb=(Main,'web',Web)
    fwin=(Client,'window',W)
    fui=(Cfg,'uiMode','I')
    fields=sorted([fui,fwin,fweb])
    F=fields.index
    def shorty(proto):
        ret,params=proto
        return ''.join('L' if len(x)>1 else x for x in (ret,)+params)
    types=set()
    for cls,name,(rv,args) in methods: types.update([cls,rv,*args])
    types=sorted(types)
    T=types.index
    protos=sorted(set(m[2] for m in methods),key=lambda a:(T(a[0]),tuple(map(T,a[1]))))
    P=protos.index
    strings=sorted(set(types)|{m[1] for m in methods}|{shorty(pr) for pr in protos}|{'web','window','uiMode',Title,*URLs,*Signals})
    assert all(v.isascii() for v in strings)
    S=strings.index
    methods=sorted(methods,key=lambda m:(T(m[0]),S(m[1]),P(m[2])))
    M=methods.index
    def inv(fn,regs,op=0x6e):
        assert len(regs)==1+len(fn[2][1])
        return [op|(len(regs)<<12),M(fn),sum(v<<(4*k) for k,v in enumerate(regs))]
    def code(reg,ins,outs,items):
        return p('HHHHII',reg,ins,outs,0,0,len(items))+p('H'*len(items),*items)
    def choose(dst,device,scratch,options):
        # rDevice has Configuration.uiMode. Compare the night-mode bits to UI_MODE_NIGHT_YES.
        return [0xdd|(device<<8),0x3000|device,0x13|(scratch<<8),0x20,
            0x33|(device<<8)|(scratch<<12),5,
            0x1a|(dst<<8),S(options[0]),0x0328,0x1a|(dst<<8),S(options[1])]
    def field(op,reg,obj,key):
        return [op|(reg<<8)|(obj<<12),F(key)]
    # MainActivity.onCreate. v5 is this, v6 is savedInstanceState.
    body=inv(supercreate,[5,6],0x6f)+inv(getwin,[5])+[0x030c,0x0114,0x0d14,0xff09]
    body+=inv(status,[3,1])+inv(nav,[3,1])
    body+=[0x0022,T(Web)]+inv(webinit,[0,5],0x70)+field(0x5b,0,5,fweb)+inv(bgcolor,[0,1])
    body+=inv(getsettings,[0])+[0x010c,0x0212]+inv(settings[0],[1,2])+inv(settings[1],[1,2])
    body+=[0x1212]
    for k in settings[2:]:body+=inv(k,[1,2])
    body+=[0x0213,100]+inv(zoom,[1,2])+[0x0122,T(Client)]+inv(clinit,[1,3],0x70)
    body+=inv(setchrome,[0,1])+inv(setview,[5,0])
    body+=inv(getresources,[5])+[0x010c]+inv(getconfig,[1])+[0x010c]+field(0x52,1,1,fui)
    body+=choose(1,1,2,URLs)+inv(load,[0,1])+[0x000e]
    bbody=field(0x54,0,2,fweb)+inv(canback,[0])+[0x010a,0x0138,6]+inv(goback,[0])+[0x000e]+inv(superback,[2],0x6f)+[0x000e]
    # Update the existing WebView so changing the phone's appearance keeps the selected time.
    change=inv(superchange,[4,5],0x6f)+field(0x52,0,5,fui)+choose(1,0,2,Signals)
    change+=field(0x54,0,4,fweb)+[0x0212]+inv(evaluate,[0,1,2])+[0x000e]
    # ThemeClient. A title event can only choose between two compiled-in palettes.
    launch=inv(chromeinit,[0],0x70)+field(0x5b,1,0,fwin)+[0x000e]
    recolor=[0x001a,S(Title)]+inv(equal,[0,5])+[0x000a,0x0038,8]
    recolor+=[0x0114,0xf7f9,0xfff6,0x0213,0x2010,0x0528]
    recolor+=[0x0114,0x0d14,0xff09,0x0212]
    recolor+=field(0x54,0,3,fwin)+inv(status,[0,1])+inv(nav,[0,1])+inv(decor,[0])+[0x000c]
    recolor+=inv(flags,[0,2])+inv(bgcolor,[4,1])+[0x000e]
    codes={
        init:code(1,1,1, inv(superinit,[0],0x70)+[0x000e]),
        onCreate:code(7,2,2,body),
        onchange:code(6,2,3,change),
        back:code(3,1,1,bbody),
        clinit:code(2,2,1,launch),
        title:code(6,3,2,recolor)
    }
    header_size=112
    str_off=header_size
    type_off=str_off+4*len(strings)
    proto_off=type_off+4*len(types)
    field_off=proto_off+12*len(protos)
    meth_off=field_off+8*len(fields)
    class_off=meth_off+8*len(methods)
    data_off=class_off+64
    table=[(0,1,0),(1,len(strings),str_off),(2,len(types),type_off),(3,len(protos),proto_off),
           (4,len(fields),field_off),(5,len(methods),meth_off),(6,2,class_off)]
    data=bytearray()
    def pos():return data_off+len(data)
    def align():data.extend(b'\0'*(-len(data)%4))
    lists=sorted(set(pr[1] for pr in protos if pr[1]))
    table.append((0x1001,len(lists),pos()))
    params={():0}
    for args in lists:
        align()
        params[args]=pos()
        data.extend(u32(len(args))+p('H'*len(args),*map(T,args)))
    align()
    table.append((0x2001,len(codes),pos()))
    offsets={}
    for name in sorted(codes,key=M):
        align()
        offsets[name]=pos()
        data.extend(codes[name])
    table.append((0x2000,2,pos()))
    def emit_class(key,access,constructor,virtuals):
        start=pos()
        data.extend(bytes([0,1,1,len(virtuals)]))
        data.extend(leb(F(key))+leb(access))
        data.extend(leb(M(constructor))+leb(0x10001)+leb(offsets[constructor]))
        previous=0
        for fn,flags_ in sorted(virtuals,key=lambda pair:M(pair[0])):
            data.extend(leb(M(fn)-previous)+leb(flags_)+leb(offsets[fn]))
            previous=M(fn)
        return start
    main_data=emit_class(fweb,2,init,[(back,1),(onchange,1),(onCreate,4)])
    client_data=emit_class(fwin,0x12,clinit,[(title,1)])
    table.append((0x2002,len(strings),pos()))
    stroffs=[]
    for s in strings:
        stroffs.append(pos())
        data.extend(leb(len(s))+s.encode('ascii')+b'\0')
    align()
    map_off=pos()
    table.append((0x1000,1,pos()))
    data.extend(u32(len(table))+b''.join(p('HHII',typ,0,n,off) for typ,n,off in table))
    ids=u32(*stroffs)+u32(*map(S,types))
    ids+=b''.join(u32(S(shorty(pr)),T(pr[0]),params[pr[1]]) for pr in protos)
    ids+=b''.join(p('HHI',T(cls),T(typ),S(name)) for cls,name,typ in fields)
    ids+=b''.join(p('HHI',T(cl),P(sig),S(name)) for cl,name,sig in methods)
    ids+=u32(T(Main),0x11,T(A),0,0xffffffff,0,main_data,0)
    ids+=u32(T(Client),0x10,T(Chrome),0,0xffffffff,0,client_data,0)
    assert header_size+len(ids)==data_off
    payload=u32(pos(),112,0x12345678,0,0,map_off,len(strings),str_off,len(types),type_off,
      len(protos),proto_off,len(fields),field_off,len(methods),meth_off,2,class_off,len(data),data_off)+ids+bytes(data)
    signed=hashlib.sha1(payload).digest()+payload
    return b'dex\n035\0'+u32(zlib.adler32(signed))+signed
if __name__=='__main__':
    Path('build').mkdir(exist_ok=True)
    Path('build/classes.dex').write_bytes(dex())
