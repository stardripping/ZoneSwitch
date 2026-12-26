import java.nio.*;
import java.nio.file.*;
import java.io.*;
import java.util.*;
import java.security.*;
import java.security.cert.*;
import java.util.jar.*;
import static java.nio.ByteOrder.LITTLE_ENDIAN;

class VerifyApk {
    static void require(boolean b) { if (!b) throw new IllegalArgumentException("Verification failed"); }
    static ByteBuffer le(byte[] arr){return ByteBuffer.wrap(arr).order(LITTLE_ENDIAN);}
    static byte[] bytes(ByteBuffer b){
        int n=b.getInt(); require(n>=0 && n<=b.remaining());
        byte[] v=new byte[n]; b.get(v);return v;
    }
    static ByteBuffer field(ByteBuffer b){ return le(bytes(b)); }
    public static void main(String... args) throws Exception {
        byte[] apk=Files.readAllBytes(Path.of(args[0]));
        var buf=le(apk);
        int end=apk.length-22;
        require(buf.getInt(end)==0x06054b50);
        int cd=buf.getInt(end+16);
        require(cd+buf.getInt(end+12)==end);
        require(new String(apk,cd-16,16,"US-ASCII").equals("APK Sig Block 42"));
        long blockSize=buf.getLong(cd-24); int start=cd-8-Math.toIntExact(blockSize);
        require(buf.getLong(start)==blockSize);
        int off=start+8;
        ByteBuffer signerSeq=null;
        while(off<cd-24){
            int length=Math.toIntExact(buf.getLong(off));off+=8;
            if(buf.getInt(off)==0x7109871a){
                buf.position(off+4);
                signerSeq=field(buf);require(buf.position()==off+length);
            }
            off+=length;
        }
        require(off==cd-24);
        var signer=field(signerSeq); require(!signerSeq.hasRemaining());
        byte[] signedData=bytes(signer);
        var signatures=field(signer);
        var signature=field(signatures);
        require(signature.getInt()==0x103);
        byte[] sig=bytes(signature), pub=bytes(signer);
        require(!signer.hasRemaining()&&!signature.hasRemaining()&&!signatures.hasRemaining());
        var signed=le(signedData);var digests=field(signed);var certs=field(signed);
        var digest=field(digests);
        require(digest.getInt()==0x103);
        byte[] expected=bytes(digest);require(expected.length==32&&!digest.hasRemaining()&&!digests.hasRemaining());
        var cert=(X509Certificate)CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(bytes(certs)));
        cert.verify(cert.getPublicKey());cert.checkValidity();
        require(!certs.hasRemaining()&&bytes(signed).length==0&&!signed.hasRemaining());
        require(Arrays.equals(cert.getPublicKey().getEncoded(),pub));
        var verify=Signature.getInstance("SHA256withRSA");
        verify.initVerify(cert);verify.update(signedData);require(verify.verify(sig));
        ByteBuffer mark=le(new byte[5]);var md=MessageDigest.getInstance("SHA-256");
        var digested=new ByteArrayOutputStream();
        byte[] tail=Arrays.copyOfRange(apk,end,apk.length); le(tail).putInt(16,start);
        for(byte[] group:List.of(Arrays.copyOf(apk,start),Arrays.copyOfRange(apk,cd,end),tail)){
            for(int pos=0;pos<group.length;pos+=1048576) {
                int count=Math.min(group.length-pos,1048576);mark.put(0,(byte)0xa5).putInt(1,count);
                md.update(mark.array());md.update(group,pos,count);digested.write(md.digest());
            }
        }
        mark.put(0,(byte)0x5a).putInt(1,digested.size()/32);
        md.update(mark.array());require(MessageDigest.isEqual(expected,md.digest(digested.toByteArray())));
        System.out.println("V2 signed data, RSA certificate, public key, signature, offsets and full APK digest verified");
        try(var f=new JarFile(args[0],true)){
            var names=new HashSet<String>();
            for(var e:Collections.list(f.entries())){
                require(names.add(e.getName()));
                byte[] content=f.getInputStream(e).readAllBytes();
                if(e.getName().startsWith("META-INF/"))continue;
                require(e.getCertificates().length==1&&cert.equals(e.getCertificates()[0]));
                if(e.getName().equals("assets/index.html"))require(Arrays.equals(content,Files.readAllBytes(Path.of(args[1]))));
            }
            require(names.size()==8);
        }
        System.out.println("V1 signatures match V2 signer for every payload, embedded UI matches standalone file");
    }
}
