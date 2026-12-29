package camp;

import java.util.*;
import java.io.*;
import javax.imageio.ImageIO;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import static camp.Access.*;
import static camp.Operations.*;
import static camp.Ledger.check;

@RestController
@RequestMapping("/api")
public class Portal {
    private final JdbcTemplate db;
    private final Access access;
    private final ObjectMapper json;
    Portal(JdbcTemplate db,Access access,ObjectMapper json){
        this.db=db;this.access=access;this.json=json;
    }
    @GetMapping("/public")
    public Map<String,Object> directory(){
        List<ObjectNode> alerts=new ArrayList<>();
        String today=Ledger.today().toString();
        for(String value:db.queryForList("select payload from field_record where kind='alert' order by stamp desc",String.class)){
            var a=parse(value);
            if(a.path("expires").asText().compareTo(today)>=0 && "Open".equals(a.path("status").asText()))
                alerts.add(a.retain("place","source","note","expires"));
        }
        var camps=db.query("select c.id,c.name,f.payload from camp c left join field_record f on f.ref=concat('profile',c.id) order by c.name",
            (rs,i)->{
                var row=json.createObjectNode().put("name",rs.getString(2)).put("id",rs.getLong(1));
                if(rs.getString(3)!=null)row.setAll(parse(rs.getString(3)).retain("district","lat","lng"));
                return row;
            });
        return Map.of("camps",camps,"alerts",alerts);
    }
    private String callback(ObjectNode p){
        String phone=p.path("callback").asText("").trim().replace(" ","").replace("-","");
        if(phone.startsWith("+91"))phone=phone.substring(3);
        check(phone.isEmpty()||phone.matches("[0-9]{10}"),"Enter a 10-digit callback number or leave it blank");
        return phone;
    }
    @PostMapping("/register") @Transactional
    public Map<String,String> register(@RequestBody ObjectNode p){
        String name=text(p,"fullName"),login=text(p,"user").toLowerCase(Locale.ROOT);
        check(name.length()>=2 && name.length()<=100 && name.codePoints().anyMatch(Character::isLetter)
            && name.codePoints().noneMatch(Character::isISOControl),"Enter a name of 2 to 100 characters");
        check(!Arrays.asList(ROLES.split(" ")).contains(login.toUpperCase(Locale.ROOT)),"Choose a personal username");
        String phone=callback(p);
        try {access.create(login,p.path("password").asText(""),"CITIZEN");}
        catch(org.springframework.dao.DuplicateKeyException e){throw new ResponseStatusException(CONFLICT,"Choose another username");}
        db.update("insert into citizen_profile(login,full_name,callback) values(?,?,?)",login,name,phone);
        return Map.of("result","Registered");
    }
    List<ObjectNode> list(HttpSession s){
        boolean operator=is(s,"DISTRICT");
        if(operator)return db.query("select t.payload,t.reporter,c.full_name,c.callback from citizen_ticket t left join citizen_profile c on t.reporter=c.login order by t.updated desc",(rs,i)->{
            ObjectNode ticket=parse(rs.getString(1));
            if(rs.getString(2)!=null)ticket.put("username",rs.getString(2)).put("fullName",rs.getString(3)).put("callback",rs.getString(4));
            return ticket;
        });
        String sql="select payload from citizen_ticket where reporter=? order by updated desc";
        return db.query(sql,(rs,i)->parse(rs.getString(1)),user(s));
    }
    @PostMapping("/photo")
    public Map<String,String> photo(@RequestBody ObjectNode p,HttpSession s){
        var values=db.queryForList("select photo from citizen_ticket where ref=? and photo is not null and (reporter=? or ?=1)",String.class,text(p,"ref"),user(s),is(s,"DISTRICT")?1:0);
        if(values.isEmpty())throw new ResponseStatusException(NOT_FOUND);
        return Map.of("photo",values.get(0));
    }
    private String image(String raw){
        if(raw.isBlank())return null;
        try {
            check(raw.length()<=48000,"Choose a smaller picture");
            byte[] data=Base64.getDecoder().decode(raw);
            try(var in=ImageIO.createImageInputStream(new ByteArrayInputStream(data))){
                var reader=ImageIO.getImageReadersByFormatName("JPEG").next();
                try {
                    reader.setInput(in);
                    check(reader.getWidth(0)<=640 && reader.getHeight(0)<=640,"Image too large");
                    var out=new ByteArrayOutputStream();
                    ImageIO.write(reader.read(0),"jpeg",out);
                    return Base64.getEncoder().encodeToString(out.toByteArray());
                } finally {reader.dispose();}
            }
        }catch(IOException|IllegalArgumentException ex){throw new ResponseStatusException(BAD_REQUEST,"Invalid picture");}
    }
    @PostMapping("/guest") @Transactional
    public ObjectNode guest(@RequestBody ObjectNode p){return submit(p,null);}
    private ObjectNode submit(ObjectNode p,String reporter){
        boolean guest=reporter==null;
        check(p.path("website").asText("").isEmpty(),"Cannot accept this form");
        String type=one(p,"category",guest?"SOS Incident":"SOS Incident Food Water Medicine Shelter Missing Volunteer Donate");
        String id=text(p,"token");
        check(id.matches("[a-zA-Z0-9-]{16,80}"),"Invalid submission");
        String key=(guest?"@guest":reporter)+":"+id;
        var saved=db.queryForList("select ref from citizen_ticket where submission=?",String.class,key);
        if(!saved.isEmpty())return json.createObjectNode().put("ref",saved.get(0));
        String ref="CL-"+UUID.randomUUID().toString().replace("-","").substring(0,12).toUpperCase(Locale.ROOT);
        String photo=guest?null:image(p.path("photo").asText(""));
        var t=json.createObjectNode().put("ref",ref).put("category",type).put("place",text(p,"place")).put("note",text(p,"note"))
            .put("people",number(p,"people",1,10000)).put("guest",guest).put("hasPhoto",photo!=null)
            .put("status","Submitted").put("created",now()).put("priority",type.equals("SOS")?"High":"Normal");
        if(guest)t.put("callback",callback(p));
        event(t,"Awaiting staff verification");
        db.update("insert into citizen_ticket(ref,reporter,payload,photo,updated,submission) values(?,?,?,?,?,?)",ref,reporter,t.toString(),photo,now(),key);
        audit(t,guest?"Guest":reporter);
        return json.createObjectNode().put("ref",ref);
    }
    void event(ObjectNode t,String note){
        t.withArray("history").addObject().put("status",t.path("status").asText()).put("note",note).put("time",now());
    }
    void audit(ObjectNode t,String who){
        db.update("insert into work_log(actor,action,stamp) values(?,?,?)",who,t.path("ref").asText()+" "+t.path("status").asText(),now());
    }
    @PostMapping("/ticket") @Transactional
    public ObjectNode ticket(@RequestBody ObjectNode p,HttpSession s){
        String op=text(p,"op");
        boolean citizen="CITIZEN".equals(role(s));
        if(!citizen)require(s,"DISTRICT");
        if(citizen&&op.equals("submit"))return submit(p,user(s));
        String ref=text(p,"ref");
        var rows=db.queryForList("select payload from citizen_ticket where ref=? and (reporter=? or ?=1) for update",String.class,ref,user(s),citizen?0:1);
        if(rows.isEmpty())throw new ResponseStatusException(NOT_FOUND);
        var t=parse(rows.get(0));
        String old=t.path("status").asText();
        String next=switch(old){
            case "Submitted" -> "Verified";
            case "Verified" -> "Assigned";
            case "Assigned" -> t.path("guest").asBoolean()?"Closed":"Completed";
            case "Completed" -> "Closed";
            default -> "";
        };
        check(!next.isEmpty(),"Already closed");
        if(citizen){
            check(old.equals("Completed")&&List.of("confirm","reopen").contains(op),"Await staff completion");
            if(op.equals("reopen"))next="Verified";
            else t.put("rating",number(p,"rating",1,5));
        }else{
            check(!old.equals("Completed")&&text(p,"from").equals(old),"Refresh this report");
            if(op.equals("reject")){check(old.equals("Submitted"),"Already verified");next="Declined";}
            else check(op.equals("advance"),"Invalid decision");
            if(old.equals("Submitted"))t.put("priority",one(p,"priority","High Normal Low"));
            if(next.equals("Assigned"))t.put("team",text(p,"team"));
        }
        t.put("status",next);
        event(t,text(p,"note"));
        db.update("update citizen_ticket set payload=?,updated=? where ref=?",t.toString(),now(),ref);
        audit(t,user(s));
        return t;
    }
}
