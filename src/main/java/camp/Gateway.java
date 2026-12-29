package camp;

import java.net.*;
import java.io.*;
import java.util.*;
import javax.xml.parsers.*;
import org.w3c.dom.*;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import static camp.Ledger.check;
import static camp.Operations.text;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@RestController
public class Gateway {
    private final Ledger ledger;
    Gateway(Ledger ledger){this.ledger=ledger;}
    private HttpURLConnection connect(String key)throws IOException{
        String url=System.getenv(key);
        if(url==null||!url.startsWith("https://"))
            throw new ResponseStatusException(SERVICE_UNAVAILABLE,"No "+key+" configured. Nothing sent or imported.");
        HttpURLConnection conn=(HttpURLConnection)new URL(url).openConnection();
        conn.setConnectTimeout(4000);conn.setReadTimeout(4500);conn.setInstanceFollowRedirects(false);
        return conn;
    }
    @GetMapping("/api/feed")
    public List<String> feed(){
        try {
            HttpURLConnection conn=connect("CAMPLINK_RSS");
            DocumentBuilderFactory factory=DocumentBuilderFactory.newInstance();
            factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl",true);
            factory.setExpandEntityReferences(false);factory.setXIncludeAware(false);
            ByteArrayOutputStream buffer=new ByteArrayOutputStream();
            try(InputStream in=conn.getInputStream()){
                byte[] chunk=new byte[4096];int n;
                while((n=in.read(chunk))!=-1){
                    if(buffer.size()+n>2000000)throw new IOException();
                    buffer.write(chunk,0,n);
                }
            }
            NodeList items=factory.newDocumentBuilder().parse(new ByteArrayInputStream(buffer.toByteArray())).getElementsByTagName("item");
            List<String> headlines=new ArrayList<>();
            for(int i=0;i<Math.min(20,items.getLength());i++){
                Element item=(Element)items.item(i);
                Node date=item.getElementsByTagName("pubDate").item(0);
                headlines.add(item.getElementsByTagName("title").item(0).getTextContent()+" · "+(date==null?"Undated":date.getTextContent()));
            }
            return headlines;
        } catch(ResponseStatusException e){throw e;}
        catch(Exception e){throw new ResponseStatusException(BAD_GATEWAY,"Could not verify RSS headlines. Check the official portal.");}
    }
    @PostMapping("/api/message")
    public Map<String,String> send(@RequestBody ObjectNode data,HttpSession session){
        Access.require(session,"DISTRICT");
        if(data.has("token"))check(text(data,"token").length()<80,"Invalid reference");
        try{
            HttpURLConnection c=connect("CAMPLINK_GATEWAY");
            c.setRequestMethod("POST");c.setDoOutput(true);
            c.setRequestProperty("Content-Type","application/json");
            c.setRequestProperty("Idempotency-Key",text(data,"token"));
            String auth=System.getenv("CAMPLINK_GATEWAY_TOKEN");
            if(auth!=null)c.setRequestProperty("Authorization","Bearer "+auth);
            ObjectNode message=new ObjectMapper().createObjectNode()
                .put("channel",Operations.one(data,"channel","SMS Email"))
                .put("recipient",text(data,"recipient")).put("message",text(data,"note"));
            try(OutputStream stream=c.getOutputStream()){stream.write(message.toString().getBytes("UTF-8"));}
            int result=c.getResponseCode();c.disconnect();
            if(result<200||result>=300)throw new IOException();
            ledger.db.update("insert into work_log(actor,action,stamp) values(?,?,?)",Access.user(session),"Notification accepted by gateway",System.currentTimeMillis());
            return Collections.singletonMap("result","Accepted by gateway. Delivery unconfirmed.");
        }catch(IOException e){throw new ResponseStatusException(BAD_GATEWAY,"Delivery unknown. Check the provider before retrying.");}
    }
}
