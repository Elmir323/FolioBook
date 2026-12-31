package android.content;
import java.io.*;
import java.nio.file.*;
public class Context {
 public static final int MODE_PRIVATE=0;
 public String metadata;
 private final SharedPreferences prefs = new SharedPreferences();
 private final File path;
 public Context(String settings)throws IOException{metadata=settings;path=Files.createTempDirectory("shabash-updates-").toFile();}
 public SharedPreferences getSharedPreferences(String name,int mode){return prefs;}
 public File getFilesDir(){return path;}
 public Context getAssets(){return this;}
 public InputStream open(String path){return new ByteArrayInputStream((path.equals("build.json")?metadata:"installed").getBytes());}
}
