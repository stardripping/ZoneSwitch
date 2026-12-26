"""Package and sign the offline calculator. The build can use a local PEM identity or a single-use key."""
import os, zipfile, io, hashlib, base64, struct
from pathlib import Path
from datetime import datetime, timezone, timedelta
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes, serialization as seal
from cryptography.hazmat.primitives.asymmetric import rsa, padding
from cryptography.hazmat.primitives.serialization import pkcs7
from android_resources import manifest, resources, iconpath, u32, p
from android_dex import dex
def hash256(b):return hashlib.sha256(b).digest()
def b64(b):return base64.b64encode(hash256(b))
def length(b):return u32(len(b))+b
def u64(v):return p('Q',v)
def create():
    src=Path('src/app/src/main')
    files={
        'AndroidManifest.xml':manifest(),
        'classes.dex':dex(),
        'resources.arsc':resources(),
        iconpath:(src/iconpath).read_bytes(),
        'assets/index.html':(src/'assets/index.html').read_bytes(),
    }
    identity=os.environ.get('TWINCLOCK_SIGNING_PEM')
    if identity:
        raw=Path(identity).read_bytes()
        key=seal.load_pem_private_key(raw,password=None)
        cert=x509.load_pem_x509_certificate(raw)
        assert key.public_key().public_numbers()==cert.public_key().public_numbers()
    else:
        key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
        issuer=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'TwinClock Offline')])
        cert=x509.CertificateBuilder().subject_name(issuer).issuer_name(issuer).public_key(key.public_key()).serial_number(
          x509.random_serial_number()).not_valid_before(datetime(2025,1,1,tzinfo=timezone.utc)).not_valid_after(
          datetime(2057,1,1,tzinfo=timezone.utc)).sign(key,hashes.SHA256())
    def digest_line(k,v):
        return b'Name: '+k.encode()+b'\r\nSHA-256-Digest: '+b64(v)+b'\r\n\r\n'
    parts={k:digest_line(k,v) for k,v in files.items()}
    mf=b'Manifest-Version: 1.0\r\nCreated-By: TwinClock\r\n\r\n'+b''.join(parts.values())
    sf=b'Signature-Version: 1.0\r\nCreated-By: TwinClock\r\nSHA-256-Digest-Manifest: '+b64(mf)+b'\r\nX-Android-APK-Signed: 2\r\n\r\n'
    sf+=b''.join(digest_line(k,s) for k,s in parts.items())
    signature=pkcs7.PKCS7SignatureBuilder().set_data(sf).add_signer(cert,key,hashes.SHA256()).sign(seal.Encoding.DER,
        [pkcs7.PKCS7Options.DetachedSignature,pkcs7.PKCS7Options.Binary,pkcs7.PKCS7Options.NoAttributes])
    files={'META-INF/MANIFEST.MF':mf,'META-INF/TWINS.SF':sf,'META-INF/TWINS.RSA':signature,**files}
    sink=io.BytesIO()
    with zipfile.ZipFile(sink,mode='w',allowZip64=False) as jar:
        for name,payload in files.items():
            zi=zipfile.ZipInfo(name,(2026,12,23,0,0,0))
            zi.create_system=0
            zi.external_attr=32
            if name in ('resources.arsc','classes.dex',iconpath):
                zi.compress_type=zipfile.ZIP_STORED
                # 4-byte alignment extra field with a uint16 alignment and optional zero padding.
                pad=(-(sink.tell()+30+len(name)+6))%4
                zi.extra=p('HHH',0xd935,2+pad,4)+bytes(pad)
            else:zi.compress_type=zipfile.ZIP_DEFLATED
            jar.writestr(zi,payload)
    payload=sink.getvalue()
    end_at=payload.rindex(b'PK\x05\x06')
    eocd=payload[end_at:]
    assert len(eocd)==22
    start=struct.unpack_from('<I',eocd,16)[0]
    cd=payload[start:end_at]
    before=payload[:start]
    hashes1=[]
    for section in (before,cd,eocd):
        for base in range(0,len(section),1<<20):
            piece=section[base:base+(1<<20)]
            hashes1.append(hash256(b'\xa5'+length(piece)))
    digest=hash256(b'\x5a'+u32(len(hashes1))+b''.join(hashes1))
    alg=u32(0x0103)
    signed=length(length(alg+length(digest)))+length(length(cert.public_bytes(seal.Encoding.DER)))+length(b'')
    sig=key.sign(signed,padding.PKCS1v15(),hashes.SHA256())
    pub=key.public_key().public_bytes(seal.Encoding.DER,seal.PublicFormat.SubjectPublicKeyInfo)
    signer=length(signed)+length(length(alg+length(sig)))+length(pub)
    entry=u32(0x7109871a)+length(length(signer))
    body=u64(len(entry))+entry
    size=u64(len(body)+24)
    block=size+body+size+b'APK Sig Block 42'
    return before+block+cd+eocd[:16]+u32(start+len(block))+eocd[20:]
if __name__=='__main__':
    Path('out').mkdir(exist_ok=True)
    Path('out/双城时间.apk').write_bytes(create())
