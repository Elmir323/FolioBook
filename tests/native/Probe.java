package uz.elmir.shabash;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.zip.*;
import java.security.MessageDigest;
import java.security.cert.Certificate;
import java.util.concurrent.atomic.AtomicInteger;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;
import android.content.Context;
/**
 * Exercise the actual update lifecycle. The JVM fixtures replace only Android
 * storage, scalar manifest parsing and HTTPS. Requests cannot reach GitHub.
 */
public class Probe {
 static volatile byte[] data;
 static volatile long candidate;
 static volatile String meta;
 static volatile boolean offline, untrusted, corrupt, truncated;
 static final AtomicInteger requests = new AtomicInteger();
 static int passed;
 static byte[] zip(String entry, String value) throws Exception {
  ByteArrayOutputStream bytes=new ByteArrayOutputStream();
  try(ZipOutputStream z=new ZipOutputStream(bytes)){
    z.putNextEntry(new ZipEntry(entry));
    z.write(value.getBytes());z.closeEntry();
  }
  return bytes.toByteArray();
 }
 static String manifest(long n,byte[] content)throws Exception{
  String hash=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
  return "{\"build\":"+n+",\"app\":\"uz.elmir.shabash\",\"shell\":2,\"size\":"+content.length+",\"sha256\":\""+hash+"\"}";
 }
 static void publish(long number,byte[] payload)throws Exception {
   candidate=number;data=payload;meta=manifest(number,payload);
 }
 static class Request extends HttpsURLConnection {
  Request(URL url){super(url);}
  @Override public int getResponseCode()throws IOException{
    requests.incrementAndGet();
    if (offline)throw new IOException("No network");
    if(!url.getHost().equals("github.com"))return 200;
    if(!url.getPath().startsWith("/Elmir323/FolioBook/releases/"))return 404;
    if(url.getPath().endsWith("/latest/download/build.json")||url.getPath().endsWith("/download/shabash-"+candidate+"/library.zip"))return 302;
    return 404;
  }
  @Override public String getHeaderField(String key){
    return "Location".equals(key)?"https://"+(untrusted?"example.org":"release-assets.githubusercontent.com")+url.getPath():null;
  }
  @Override public InputStream getInputStream() throws IOException{
    if(url.getPath().endsWith("build.json"))return new ByteArrayInputStream(meta.getBytes());
    if(url.getPath().endsWith("library.zip")){
      if (truncated) return new ByteArrayInputStream(data,0,data.length/2);
      return new ByteArrayInputStream(corrupt ? new byte[data.length] : data);
    }
    throw new IOException(url.toString());
  }
  public boolean usingProxy(){return false;} public void connect(){} public void disconnect(){}
  public Certificate[] getServerCertificates(){return null;}public Certificate[] getLocalCertificates(){return null;}
  public String getCipherSuite(){return "";}
 }
 static JSONObject status(Updates u){return new JSONObject(u.status());}
 static void verify(boolean b,String what){if(!b)throw new AssertionError(what);System.out.println("PASS "+(++passed)+" "+what);}
 static void waitFor(Updates u,String phase)throws Exception{
  long until=System.currentTimeMillis()+5000;
  String p;
  while(("checking".equals(p=status(u).getString("phase"))||"loading".equals(p))&&System.currentTimeMillis()<until)Thread.sleep(2);
  if(!phase.equals(p))throw new AssertionError(u.status()+" expected "+phase);
 }
 static String html(Updates u)throws Exception{try(var in=u.asset("index.html")){return new String(in.readAllBytes());}}
 public static void main(String...args)throws Exception{
   URL.setURLStreamHandlerFactory(protocol->protocol.equals("https")?new URLStreamHandler(){
     @Override protected URLConnection openConnection(URL u){return new Request(u);}
   }:null);
   byte[] bundled=zip("index.html","installed");
   Context ctx=new Context(manifest(2,bundled));
   AtomicInteger restarted=new AtomicInteger();
   try(Updates u=new Updates(ctx,restarted::incrementAndGet)){
    verify(status(u).getLong("current")==2 && html(u).equals("installed"), "Bundled assets on first launch");
    publish(2,bundled);u.check();waitFor(u,"current");verify(status(u).getLong("next")==0,"No prompt for current version");
    publish(1,zip("index.html","downgrade"));u.check();waitFor(u,"current");verify(status(u).getLong("next")==0,"No downgrade");
    publish(3,bundled);u.check();waitFor(u,"current");verify(status(u).getLong("next")==0,"No prompt for identical asset hash");
    publish(3,zip("index.html","three"));
    offline=true;u.check();waitFor(u,"offline");offline=false;verify(status(u).getLong("next")==0, "Offline check keeps assets");
    untrusted=true;u.check();waitFor(u,"offline");untrusted=false;verify(status(u).getLong("next")==0,"Unexpected redirect rejected");
    meta=meta.replace("\"shell\":2","\"shell\":3");u.check();waitFor(u,"offline");verify(status(u).getLong("next")==0,"Incompatible shell ignored");
    publish(3,zip("index.html","three"));
    meta=meta.replace("\"size\":"+data.length,"\"size\":268435456");
    u.check();waitFor(u,"offline");verify(status(u).getLong("next")==0,"Oversize package ignored");
    publish(3,zip("../index.html","three"));u.check();waitFor(u,"available");u.download();waitFor(u,"error");
    verify(!u.staged()&&html(u).equals("installed"),"Malformed archive not staged");
    publish(3,zip("index.html","three"));u.check();waitFor(u,"available");verify(status(u).getLong("next")==3,"New version offered");
    corrupt=true;u.download();waitFor(u,"error");corrupt=false;verify(!u.staged()&&html(u).equals("installed"),"Corrupt package rejected");
    truncated=true;u.download();waitFor(u,"error");truncated=false;
    verify(!u.staged()&&html(u).equals("installed"),"Truncated package rejected");
    offline=true;u.download();waitFor(u,"error");offline=false;verify(!u.staged()&&html(u).equals("installed"),"Network failure safe");
    int before=requests.get();u.download();u.download();waitFor(u,"ready");u.check();u.download();
    verify(requests.get()-before==2&&u.staged()&&status(u).getLong("percent")==100,"Retry, de-duplicate, complete");
    verify(html(u).equals("installed"),"No premature deployment");
    u.restart();verify(restarted.get()==1,"Restart notification");
   }
   try(Updates u=new Updates(ctx,restarted::incrementAndGet)){
      verify(html(u).equals("three")&&status(u).getLong("current")==3,"Fresh startup now serves staged package");
      u.healthy();u.check();waitFor(u,"current");verify(status(u).getLong("next")==0,"No repeated notification after install");
   }
   try(Updates u=new Updates(ctx,restarted::incrementAndGet)){
      verify(html(u).equals("three"),"Promoted build persists");
      publish(4,zip("index.html","four"));u.check();waitFor(u,"available");u.download();waitFor(u,"ready");
   }
   try(Updates u=new Updates(ctx,restarted::incrementAndGet)){
      verify(html(u).equals("four"),"Start unconfirmed version before simulated crash");
   }
   try(Updates u=new Updates(ctx,restarted::incrementAndGet)){
      waitFor(u,"rollback");verify(html(u).equals("three")&&status(u).getLong("current")==3,"Recover last healthy version");
      u.check();waitFor(u,"current");verify(status(u).getLong("next")==0,"No notification loop for failed build");
      publish(5,zip("index.html","five"));u.check();waitFor(u,"available");verify(status(u).getLong("next")==5,"Recovery release still offered");
   }
 }
}
