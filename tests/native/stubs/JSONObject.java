package org.json;
import java.util.*;
public class JSONObject {
 final Map<String,String> values = new HashMap<>();
 public JSONObject(String json) {
   for (String pair:json.replaceAll("[{}\\\"]","").split(",")) {
     String[] parts=pair.split(":");if(parts.length!=2)throw new IllegalStateException();
     values.put(parts[0].trim(),parts[1].trim());
   }
 }
 public String getString(String key){return Objects.requireNonNull(values.get(key));}
 public long getLong(String key){return Long.parseLong(getString(key));}
 public int getInt(String key){return Integer.parseInt(getString(key));}
}
