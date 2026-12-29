package camp;

import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import jakarta.servlet.http.HttpSession;
import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import static camp.Ledger.*;
import static camp.Access.*;

@RestController
@Order(2)
@RequestMapping("/api")
public class Operations implements CommandLineRunner {
    final ReliefService svc;
    final WarehouseRepository warehouses;
    final SupplyRequestRepository requests;
    final StockItemRepository stock;
    final VolunteerRepository volunteers;
    final Ledger ledger;
    final JdbcTemplate db;
    final Access access;
    final ObjectMapper json;
    public Operations(ReliefService svc, WarehouseRepository warehouses,SupplyRequestRepository requests,
            StockItemRepository stock,VolunteerRepository volunteers,Ledger ledger,Access access,ObjectMapper json){
        this.svc=svc;this.warehouses=warehouses;this.requests=requests;this.stock=stock;
        this.volunteers=volunteers;this.ledger=ledger;this.db=ledger.db;this.access=access;this.json=json;
    }
    static long now(){return System.currentTimeMillis();}
    static String text(JsonNode p,String key){
        String value=p.path(key).asText("").trim();
        check(!value.isEmpty() && value.length()<=250,"Check "+key);
        return value;
    }
    static int number(JsonNode p,String key,int min,int max){
        try{
            int x=Integer.parseInt(text(p,key)); check(x>=min&&x<=max,"Check "+key);return x;
        }catch(NumberFormatException ex){throw new IllegalArgumentException();}
    }
    static int qty(JsonNode p){return number(p,"qty",1,10000000);}
    static long id(JsonNode p,String key){return number(p,key,1,Integer.MAX_VALUE);}
    static Item item(JsonNode p){return Item.valueOf(text(p,"item"));}
    static String one(JsonNode p,String key,String choices){
        String v=text(p,key);check(Arrays.asList(choices.split(" ")).contains(v),"Invalid "+key);return v;
    }
    static ObjectNode parse(String val){
        try{return (ObjectNode)new ObjectMapper().readTree(val);}catch(Exception e){throw new IllegalStateException(e);}
    }
    void record(String kind,String ref,ObjectNode data,String author){
        db.update("insert into field_record(kind,ref,payload,author,stamp) values(?,?,?,?,?)",kind,ref,data.toString(),author,now());
    }
    void put(String kind,String ref,ObjectNode data,String author){
        if(db.update("update field_record set payload=?, author=?, stamp=? where ref=?",data.toString(),author,now(),ref)==0)
            record(kind,ref,data,author);
    }
    ObjectNode read(String ref){
        List<String> values=db.queryForList("select payload from field_record where ref=? for update",String.class,ref);
        return values.isEmpty()?json.createObjectNode():parse(values.get(0));
    }
    @Override @Transactional
    public void run(String... args){
        if(!access.demo || db.queryForObject("select count(*) from field_record",Integer.class)>0) return;
        double[][] coords={{13.100,77.596},{13.037,77.593},{13.077,77.610},{12.917,77.483},{12.982,77.624},{12.970,77.750},{12.886,77.641},{13.030,77.518}};
        for(Camp c:svc.camps()){
            int i=c.id.intValue()-1;
            if(i>=coords.length)continue;
            record("profile","profile"+c.id,json.createObjectNode().put("camp",c.id).put("capacity",500).put("people",i==1?485:175+i*34)
              .put("children",15+i*4).put("seniors",20+i).put("access",6+i).put("maternal",i+2).put("water",i==1?35:300+i*40)
              .put("food",280+i*20).put("animals",i*2).put("district","Bengaluru Urban").put("lat",coords[i][0]).put("lng",coords[i][1]),"Sample");
            for(int j=0;j<5;j++)record("usage","usage"+c.id+":WATER:"+today().toLocalDate().minusDays(5-j),json.createObjectNode().put("camp",c.id).put("item","WATER")
              .put("qty",150+i*9+12*j).put("date",today().toLocalDate().minusDays(5-j).toString()),"Sample");
        }
        for(Volunteer v:svc.volunteers()){
            int i=v.id.intValue()-1;
            record("skill","skill"+v.id,json.createObjectNode().put("vol",v.id).put("skill",new String[]{"Nursing","Driving","Cooking","Translation","Logistics"}[i%5])
              .put("language",i%2==0?"Kannada":"Hindi").put("verified",i%3!=2).put("shift","Day"),"Sample");
        }
        record("vehicle","vehicle1",json.createObjectNode().put("name","Van 01").put("status","Available").put("place","North Depot"),"Sample");
        record("vehicle","vehicle2",json.createObjectNode().put("name","Truck 02").put("status","Available").put("place","East Depot"),"Sample");
        record("route","route2:1",json.createObjectNode().put("camp",2).put("depot",1).put("status","Blocked").put("note","Sample closure"),"Sample");
        for(Warehouse w:svc.warehouses()){
            int i=w.id.intValue()-1;
            record("depot","depot"+w.id,json.createObjectNode().put("depot",w.id).put("district","Bengaluru Urban")
              .put("lat",new double[]{13.115,12.995,12.879}[i]).put("lng",new double[]{77.540,77.695,77.551}[i]),"Sample");
        }
        db.update("update lot set batch='Demo-A', expires=? where item='FOOD_PACKETS' and warehouse_id=1",java.sql.Date.valueOf(today().toLocalDate().plusDays(4)));
    }
    @GetMapping("/revision") public long revision(){return db.queryForObject("select count(*) from work_log",Long.class);}
    @org.springframework.beans.factory.annotation.Autowired Portal portal;
    @GetMapping("/board") @Transactional(readOnly=true)
    public Map<String,Object> board(HttpSession s){
        Map<String,Object> m=new LinkedHashMap<>();
        m.put("revision",revision());m.put("today",today().toString());m.put("now",now());
        m.put("login",user(s));
        if(is(s,"DISTRICT")||"CITIZEN".equals(role(s)))m.put("tickets",portal.list(s));
        if("CITIZEN".equals(role(s))){m.putAll(portal.directory());m.put("fields",List.of());return m;}
        m.put("camps",svc.camps());m.put("open",svc.open());
        boolean staff=is(s,"DISTRICT CAMP WAREHOUSE NGO");
        if(staff){
            m.put("warehouses",svc.warehouses());m.put("done",svc.fulfilled());
            m.put("lots",rows("select * from lot where qty>0 order by expires,id"));
            List<Map<String,Object>> ships=rows("select * from shipment order by id desc");
            for(Map<String,Object> sh:ships) if(!is(s,"DISTRICT WAREHOUSE")) sh.remove("code");
            m.put("ships",ships);
        }
        if(staff||is(s,"VOLUNTEER"))m.put("volunteers",svc.volunteers());
        List<ObjectNode> fields=new ArrayList<>();
        for(Map<String,Object> row:rows("select * from field_record order by stamp desc,id desc")){
            String k=row.get("kind").toString();
            boolean mine=user(s).equals(row.get("author"));
            if(Arrays.asList("case","incident","count","daily").contains(k)&&!is(s,"DISTRICT"))continue;
            if((k.equals("sos")||k.equals("complaint"))&&!is(s,"DISTRICT")&&!mine)continue;
            if(!staff && !(k.equals("alert")||k.equals("contact")||k.equals("skill")&&is(s,"VOLUNTEER")||mine))continue;
            ObjectNode f=parse(row.get("payload").toString());
            f.put("ref",row.get("ref").toString()).put("kind",k).put("stamp",((Number)row.get("stamp")).longValue()).put("author",row.get("author").toString());
            fields.add(f);
        }
        m.put("fields",fields);
        Map<String,Long> pledges=new HashMap<>();
        for(String value:db.queryForList("select payload from field_record where kind='donation'",String.class)){
            ObjectNode pledge=parse(value);
            if("Pledged".equals(pledge.path("status").asText()))pledges.merge(pledge.path("item").asText(),pledge.path("qty").asLong(),Long::sum);
        }
        m.put("pledges",pledges);
        Map<Long,Integer> needs=new HashMap<>();
        for(Map<String,Object> row:rows("select request_id, sum(coalesce(received,qty)) as total from shipment group by request_id"))
            needs.put(((Number)row.get("request_id")).longValue(),((Number)row.get("total")).intValue());
        m.put("covered",needs);
        if(is(s,"DISTRICT"))m.put("audit",rows("select * from work_log order by id desc limit 500"));
        if(is(s,"ADMIN"))m.put("accounts",rows("select login,authority from account order by login"));
        return m;
    }
    List<Map<String,Object>> rows(String query,Object... args){
        return db.query(query,(rs,i)->{
            Map<String,Object> row=new LinkedHashMap<>();
            for(int j=1;j<=rs.getMetaData().getColumnCount();j++){
                Object v=rs.getObject(j);
                row.put(rs.getMetaData().getColumnLabel(j).toLowerCase(Locale.ROOT),v instanceof java.sql.Date?v.toString():v);
            }return row;
        },args);
    }
    void exists(String table,long key){
        check(db.queryForObject("select count(*) from "+table+" where id=?",Integer.class,key)==1,"Unknown "+table);
    }
    void receive(long wh,Item item,int n,ObjectNode p){
        String batch=text(p,"batch"); check(batch.length()<80,"Batch name too long");
        java.sql.Date expires=java.sql.Date.valueOf(text(p,"expires"));
        check(!expires.before(today()),"Expired stock cannot be received");
        svc.restock(wh,item,n);
        db.update("update lot set batch=?,expires=? where id=(select max(id) from lot where warehouse_id=? and item=?)",batch,expires,wh,item.name());
    }
    @PostMapping("/action") @Transactional
    public Map<String,Object> act(@RequestBody ObjectNode p,HttpSession s){
        String op=text(p,"op"),u=user(s),token=text(p,"token");
        check(token.matches("[A-Za-z0-9-]{8,80}"),"Invalid action reference");
        if(db.queryForObject("select count(*) from work_log where token=?",Integer.class,u+":"+token)>0)
            return Collections.singletonMap("result","Already saved");
        p.remove(Arrays.asList("token","op","author","stamp","kind"));
        check(p.size()<=60,"Too many fields");
        p.fields().forEachRemaining(e->check(e.getValue().isValueNode()&&e.getValue().asText().length()<=250,"Invalid field"));
        String summary=op;
        switch(op){
        case "account":
            require(s,"ADMIN");check(!"CITIZEN".equals(text(p,"role")),"Citizens register separately");access.create(text(p,"login"),text(p,"password"),text(p,"role"));summary+=" "+text(p,"login");break;
        case "camp":require(s,"DISTRICT");summary+=" #"+svc.addCamp(text(p,"name")).id;break;
        case "warehouse":require(s,"DISTRICT WAREHOUSE");summary+=" #"+svc.addWarehouse(text(p,"name")).id;break;
        case "volunteer":require(s,"DISTRICT NGO");summary+=" #"+svc.addVolunteer(text(p,"name")).id;break;
        case "request":{
            require(s,"DISTRICT CAMP");long c=id(p,"camp");Item it=item(p);
            db.queryForObject("select id from camp where id=? for update",Long.class,c);
            if(!p.path("confirm").asBoolean(false))check(db.queryForObject("select count(*) from supply_request where camp_id=? and item=? and warehouse_id is null",Integer.class,c,it.name())==0,"Similar request open. Review it or confirm a separate request.");
            summary+=" #"+svc.raise(c,it,qty(p),Urgency.valueOf(text(p,"urgency"))).id;break;
        }
        case "reserve":require(s,"DISTRICT WAREHOUSE");reserve(p);summary+=" #"+id(p,"request");break;
        case "dispatch":case "receipt":case "resolve":case "cancel":
            shipment(p,s,op);summary+=" shipment #"+id(p,"shipment");break;
        case "stock":require(s,"DISTRICT WAREHOUSE");receive(id(p,"depot"),item(p),qty(p),p);summary+=" "+qty(p)+" "+item(p)+" depot "+id(p,"depot");break;
        case "waste":{
            require(s,"DISTRICT WAREHOUSE");long lot=id(p,"lot");
            long w=db.queryForObject("select warehouse_id from lot where id=?",Long.class,lot);
            warehouses.findLockedById(w).get();
            Map<String,Object> row=rows("select * from lot where id=? for update",lot).get(0);
            int n=qty(p); check((int)row.get("qty")>=n,"Check remaining units");
            StockItem st=stock.findByWarehouseIdAndItem(w,Item.valueOf(row.get("item").toString())).get();
            check(st.quantity>=n,"Stock mismatch");st.quantity-=n;
            db.update("update lot set qty=qty-? where id=?",n,lot);summary+=" lot "+lot+" −"+n;
            record(op,"event-"+token,p,u);break;
        }
        case "assign":case "release":case "clock":case "skill":
            require(s,"DISTRICT NGO");volunteer(p,op,u);summary+=" #"+id(p,"vol");break;
        case "donation":{
            require(s,"DISTRICT NGO DONOR");item(p);qty(p);p.put("status","Pledged");record(op,"event-"+token,p,u);break;
        }
        case "accept":{
            require(s,"DISTRICT WAREHOUSE");
            String ref=text(p,"ref");ObjectNode data=locked("donation",ref);
            check(data.path("status").asText().equals("Pledged"),"Pledge already received");
            receive(id(p,"depot"),item(data),qty(data),p);
            data.put("status","Received").put("depot",id(p,"depot")).put("batch",text(p,"batch"));
            update(ref,data);break;
        }
        default:field(p,s,op,token);
        }
        db.update("insert into work_log(actor,action,stamp,token) values(?,?,?,?)",u,summary,now(),u+":"+token);
        return Collections.singletonMap("result","Saved · "+summary);
    }
    void reserve(ObjectNode p){
        long id=id(p,"request");
        SupplyRequest r=requests.findLockedById(id).get();
        check(r.warehouse==null,"Already fulfilled");
        int left=r.quantity-ledger.covered(id), initial=left;
        // Ascending depot order avoids circular waits between split reservations.
        for(long w:warehouses.findAll().stream().map(x->x.id).sorted().collect(Collectors.toList())){
            int n=p.path("w"+w).asInt(0);if(n==0)continue;
            check(n>0&&n<=left,"Allocation exceeds outstanding demand");
            warehouses.findLockedById(w).get();
            check(!read("route"+r.camp.id+":"+w).path("status").asText().equals("Blocked"),"Route reported blocked");
            StockItem st=stock.findByWarehouseIdAndItem(w,r.item).get();
            check(st.quantity>=n,"Insufficient stock");
            String expiry=ledger.take(w,r.item,n,"Request #"+id);st.quantity-=n;left-=n;
            db.update("insert into shipment(request_id,warehouse_id,qty,phase,code,stamp,expiry) values(?,?,?,?,?,?,?)",id,w,n,"Reserved",UUID.randomUUID().toString(),now(),java.sql.Date.valueOf(expiry));
        }
        check(initial>left,"Select at least one eligible depot");
    }
    ObjectNode locked(String kind,String ref){
        List<String> v=db.queryForList("select payload from field_record where kind=? and ref=? for update",String.class,kind,ref);
        check(!v.isEmpty(),"Record missing");return parse(v.get(0));
    }
    void update(String ref,ObjectNode data){
        db.update("update field_record set payload=?,stamp=? where ref=?",data.toString(),now(),ref);
    }
    void shipment(ObjectNode p,HttpSession s,String op){
        long id=id(p,"shipment");
        long rid=db.queryForObject("select request_id from shipment where id=?",Long.class,id);
        SupplyRequest r=requests.findLockedById(rid).get();
        Map<String,Object> row=rows("select * from shipment where id=? for update",id).get(0);
        String phase=(String)row.get("phase");
        int n=(Integer)row.get("qty");
        Long w=((Number)row.get("warehouse_id")).longValue();
        if(op.equals("dispatch")){
            require(s,"DISTRICT WAREHOUSE");check(phase.equals("Reserved"),"Shipment already processed");
            check(!read("route"+r.camp.id+":"+w).path("status").asText().equals("Blocked"),"Route reported blocked");
            check(!java.sql.Date.valueOf(row.get("expiry").toString()).before(today()),"Reserved batch expired. Quarantine the reservation.");
            String ref=text(p,"vehicle");ObjectNode v=locked("vehicle",ref);
            check(v.path("status").asText().equals("Available"),"Vehicle unavailable");
            v.put("status","En route").put("shipment",id);update(ref,v);
            db.update("update shipment set phase='In transit',vehicle=?,stamp=? where id=?",ref,now(),id);
        } else if(op.equals("receipt")){
            require(s,"DISTRICT CAMP");
            check(phase.equals("In transit") && row.get("code").equals(text(p,"code")),"Wrong code or shipment no longer in transit");
            int got=number(p,"received",0,n);
            check(got==0||!java.sql.Date.valueOf(row.get("expiry").toString()).before(today()),"Expired shipment. Record zero usable units and investigate.");
            db.update("update shipment set phase=?,received=?,note=?,stamp=? where id=?",got<n?"Disputed":"Delivered",got,got<n?text(p,"note"):"",now(),id);
            String ref=row.get("vehicle").toString(); ObjectNode v=locked("vehicle",ref);
            v.put("status","Available").put("place",r.camp.name);v.remove("shipment");update(ref,v);
            if(db.queryForObject("select coalesce(sum(received),0) from shipment where request_id=?",Integer.class,rid)==r.quantity)
                r.warehouse=warehouses.findById(w).get();
        } else if(op.equals("cancel")){
            require(s,"DISTRICT WAREHOUSE");check(phase.equals("Reserved"),"Cannot cancel dispatched shipment");
            db.update("update shipment set phase='Quarantined',received=0,note=?,stamp=? where id=?",text(p,"note"),now(),id);
        } else {
            require(s,"DISTRICT");check(phase.equals("Disputed"),"Not disputed");
            db.update("update shipment set phase='Reviewed',note=?,stamp=? where id=?",text(p,"note"),now(),id);
        }
    }
    void volunteer(ObjectNode p,String op,String u){
        long id=id(p,"vol");Volunteer v=volunteers.findLockedById(id).get();
        String key="skill"+id;ObjectNode f=read(key);f.put("vol",id);
        if(op.equals("skill")){
            for(String k:new String[]{"skill","language","shift"})f.put(k,text(p,k));
            f.put("verified",p.path("verified").asBoolean(false));
        }else if(op.equals("assign")){
            check(f.path("verified").asBoolean(),"Review volunteer credentials first");
            svc.assign(id,id(p,"camp"));
        }else if(op.equals("release")){
            check(!f.has("since"),"Check out before release");v.camp=null;
        }else {
            check(v.camp!=null,"Assign a camp first");
            if(f.has("since")){
                long start=f.path("since").asLong();
                record("attendance",UUID.randomUUID().toString(),json.createObjectNode().put("vol",id).put("camp",v.camp.id).put("start",start).put("end",now()),u);
                f.remove("since");f.put("last",now());
            }else f.put("since",now());
        }
        put("skill",key,f,u);
    }
    void field(ObjectNode p,HttpSession s,String op,String token){
        String key="event-"+token;
        switch(op){
        case "incident":
            require(s,"DISTRICT"); text(p,"place");text(p,"note");
            p.put("status","Open").put("created",now());break;
        case "incidentEdit":{
            require(s,"DISTRICT");
            String r=text(p,"ref");
            ObjectNode event=locked(one(p,"type","incident sos"),r);
            event.put("owner",text(p,"owner")).put("resolution",text(p,"resolution"))
                .put("related",p.path("related").asText("")).put("status",one(p,"status","Acknowledged Assigned Resolved"));
            if(!event.has("acknowledged"))event.put("acknowledged",now());
            update(r,event);return;
        }
        case "partner":
            require(s,"DISTRICT");text(p,"name");text(p,"note");p.put("status","Pending");break;
        case "verify":{
            require(s,"DISTRICT");
            String r=text(p,"ref");ObjectNode org=locked("partner",r);
            org.put("status",one(p,"status","Verified Rejected")).put("note",text(p,"note")).put("reviewer",user(s));
            update(r,org);return;
        }
        case "count":{
            require(s,"DISTRICT WAREHOUSE");number(p,"actual",0,10000000);text(p,"note");
            int expected=db.queryForObject("select qty from lot where id=?",Integer.class,id(p,"lot"));
            p.put("expected",expected).put("status","Pending").put("counter",user(s));break;
        }
        case "approve":{
            require(s,"DISTRICT");
            String r=text(p,"ref");ObjectNode count=locked("count",r);
            check("Pending".equals(count.path("status").asText()),"Count already reviewed");
            String decision=one(p,"status","Approved Rejected");
            if("Approved".equals(decision)){
                check(!user(s).equals(count.path("counter").asText()),"A second account must approve counts.");
                long lot=id(count,"lot");
                long w=db.queryForObject("select warehouse_id from lot where id=?",Long.class,lot);
                warehouses.findLockedById(w).orElseThrow();
                Map<String,Object> row=rows("select * from lot where id=? for update",lot).get(0);
                int actual=number(count,"actual",0,10000000),expected=count.path("expected").asInt();
                check(expected==(Integer)row.get("qty"),"Stock changed. Reject and recount.");
                StockItem st=stock.findByWarehouseIdAndItem(w,Item.valueOf(row.get("item").toString())).orElseThrow();
                long total=(long)st.quantity+actual-expected;
                check(total>=0&&total<=Integer.MAX_VALUE,"Stock outside supported range");
                st.quantity=(int)total;
                db.update("update lot set qty=? where id=?",actual,lot);
            }
            count.put("reason",text(p,"note")).put("reviewer",user(s)).put("status",decision);
            update(r,count);return;
        }
        case "distribution":{
            require(s,"DISTRICT CAMP");
            long sh=id(p,"shipment");String group=text(p,"group");
            Integer received=db.queryForObject("select received from shipment where id=? for update",Integer.class,sh);
            check(received!=null,"Receipt required");
            int left=received;
            for(String value:db.queryForList("select payload from field_record where kind='distribution'",String.class)){
                ObjectNode existing=parse(value);
                if(existing.path("shipment").asLong()!=sh)continue;
                check(!group.equalsIgnoreCase(existing.path("group").asText()),"Duplicate group");
                left-=qty(existing);
            }
            check(qty(p)<=left,"Quantity exceeds verified receipt");
            if(!p.path("partner").asText("").isEmpty())
                check("Verified".equals(locked("partner",text(p,"partner")).path("status").asText()),"Partner is not verified");
            p.put("group",group);break;
        }
        case "training":{
            require(s,"DISTRICT NGO");long vol=id(p,"vol");exists("volunteer",vol);
            check("actual".equals(text(p,"answer"))&&"report".equals(text(p,"access")),"Review the induction and retry.");
            p.put("passed",true);key="training"+vol;break;
        }

        case "profile":case "route":case "usage":case "inspection":case "checklist":{
            require(s,"DISTRICT CAMP");long c=id(p,"camp");exists("camp",c);
            if(op.equals("profile")){
                int cap=number(p,"capacity",1,1000000),n=number(p,"people",0,1000000);
                for(String k:new String[]{"children","seniors","access","maternal"})number(p,k,0,n);
                for(String k:new String[]{"water","food","animals"})number(p,k,0,10000000);
                key="profile"+c;
            }else if(op.equals("route")){
                long w=id(p,"depot");exists("warehouse",w);one(p,"status","Open Blocked Unknown");
                key="route"+c+":"+w;
            }else if(op.equals("usage")){
                item(p);qty(p);java.sql.Date day=java.sql.Date.valueOf(text(p,"date"));
                check(!day.after(today()),"Future observations cannot be entered");
                key="usage"+c+":"+item(p)+":"+day;
            }else if(op.equals("checklist"))key=op+c+":"+text(p,"hazard");
            break;
        }
        case "depot":require(s,"WAREHOUSE DISTRICT");exists("warehouse",id(p,"depot"));key=op+id(p,"depot");break;
        case "alert":
            require(s,"DISTRICT");text(p,"place");text(p,"note");text(p,"source");
            check(!java.sql.Date.valueOf(text(p,"expires")).before(today()),"Choose a current advisory");
            record("incident","advisory-"+token,json.createObjectNode().put("place",text(p,"place")).put("note",text(p,"note")).put("created",now()).put("status","Open"),user(s));
            p.put("status","Open");break;
        case "case":case "contact":require(s,"DISTRICT");p.put("status","Open");break;
        case "vehicle":require(s,"DISTRICT WAREHOUSE");text(p,"name");p.put("status","Available");break;
        case "location":{
            require(s,"DISTRICT WAREHOUSE");String ref=text(p,"ref");ObjectNode v=locked("vehicle",ref);
            v.put("place",text(p,"place"));update(ref,v);return;
        }
        case "sos":case "complaint":text(p,"note");text(p,"place");p.put("status","Open").put("created",now());break;
        case "review":{
            require(s,"DISTRICT");String ref=text(p,"ref"),type=one(p,"type","sos complaint case alert");
            ObjectNode v=locked(type,ref);v.put("status",text(p,"status")).put("resolution",text(p,"note"));update(ref,v);return;
        }
        case "transfer":{
            require(s,"DISTRICT WAREHOUSE");long from=id(p,"depot"),to=id(p,"to");
            check(from!=to,"Select a different warehouse");
            warehouses.findLockedById(Math.min(from,to)).get();warehouses.findLockedById(Math.max(from,to)).get();
            long lot=id(p,"lot");Map<String,Object> row=rows("select * from lot where id=? and warehouse_id=? for update",lot,from).get(0);
            int n=qty(p);check(n<=(int)row.get("qty"),"Not enough stock");
            Item it=Item.valueOf(row.get("item").toString());
            StockItem st=stock.findByWarehouseIdAndItem(from,it).get();st.quantity-=n;
            db.update("update lot set qty=qty-? where id=?",n,lot);
            p.put("batch",row.get("batch").toString()).put("expires",row.get("expires").toString()).put("item",it.name());
            receive(to,it,n,p);break;
        }
        default:throw new IllegalArgumentException();
        }
        if(key.startsWith("event-"))record(op,key,p,user(s));else put(op,key,p,user(s));
    }
    @org.springframework.scheduling.annotation.Scheduled(initialDelay=30000,fixedDelay=30000)
    @Transactional
    public void checkQueue(){
        long t=now();
        List<Map<String,Object>> overdue=db.queryForList(
            "select ref,payload from field_record where kind in ('incident','sos') and stamp<=? and payload like '%Open%' order by id for update",t-300000);
        for(Map<String,Object> row:overdue){
            String r=row.get("ref").toString();
            ObjectNode data=parse(row.get("payload").toString());
            if("Open".equals(data.path("status").asText())){
                data.put("status","Escalated");update(r,data);
                db.update("insert into work_log(actor,action,stamp) values(?,?,?)","Scheduler","Escalated "+r,t);
            }
        }
        String day=today().toString();
        if(read("daily"+day).isEmpty()){
            record("daily","daily"+day,json.createObjectNode().put("day",day)
                .put("open",db.queryForObject("select count(*) from supply_request where warehouse_id is null",Long.class))
                .put("done",db.queryForObject("select count(*) from supply_request where warehouse_id is not null",Long.class))
                .put("camps",db.queryForObject("select count(*) from camp",Long.class)),"Scheduler");
            db.update("insert into work_log(actor,action,stamp) values(?,?,?)","Scheduler","Daily snapshot "+day,t);
        }
    }

    @ExceptionHandler({IllegalArgumentException.class,NoSuchElementException.class,IndexOutOfBoundsException.class,org.springframework.dao.EmptyResultDataAccessException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String,String> invalid(){return Collections.singletonMap("message","Check the values or refresh to see changes.");}
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public Map<String,String> duplicate(){return Collections.singletonMap("message","Duplicate entry or invalid values. Refresh before retrying.");}
}
