package android.content;
import java.util.*;
public class SharedPreferences {
 final Map<String,Object> values=new HashMap<>();
 public String getString(String key,String fallback){return (String)values.getOrDefault(key,fallback);}
 public boolean getBoolean(String key,boolean fallback){return (boolean)values.getOrDefault(key,fallback);}
 public SharedPreferences edit(){return this;}
 public SharedPreferences putString(String key,String s){values.put(key,s);return this;}
 public SharedPreferences putBoolean(String key,boolean b){values.put(key,b);return this;}
 public SharedPreferences remove(String key){values.remove(key);return this;}
 public boolean commit(){return true;}
}
