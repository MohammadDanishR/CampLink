package camp;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import java.time.*;
import java.util.*;

@Component
public class Ledger {
    final JdbcTemplate db;
    Ledger(JdbcTemplate db) { this.db=db; }
    static void check(boolean ok,String message){
        if(!ok) throw new ResponseStatusException(CONFLICT,message);
    }
    static java.sql.Date today() { return java.sql.Date.valueOf(LocalDate.now(ZoneId.of("Asia/Kolkata"))); }
    void addLot(Long warehouse,Item item,int quantity){
        db.update("insert into lot(warehouse_id,item,batch,expires,qty) values(?,?,?,?,?)",
            warehouse,item.name(),"General",java.sql.Date.valueOf("9999-12-31"),quantity);
    }
    // A shipment in transit still covers demand until a discrepancy is reported.
    int covered(long request){
        return db.queryForObject("select coalesce(sum(coalesce(received,qty)),0) from shipment where request_id=?",Integer.class,request);
    }
    void direct(Long request,Long warehouse,Item item,int qty){
        check(covered(request)==0,"Use the delivery screen for split requests");
        take(warehouse,item,qty,"counter #"+request);
    }
    String take(Long warehouse,Item item,int qty,String reason){
        int left=qty;String earliest="9999-12-31";
        for(Map<String,Object> l:db.queryForList("select id,qty,batch,expires from lot where warehouse_id=? and item=? and expires>=? and qty>0 order by expires,id for update",warehouse,item.name(),today())){
            if(left==qty)earliest=l.get("expires").toString();
            int n=Math.min(left,((Number)l.get("qty")).intValue());
            db.update("update lot set qty=qty-? where id=?",n,l.get("id"));
            db.update("insert into work_log(actor,action,stamp) values(?,?,?)","Inventory",reason+" · lot "+l.get("id")+" · "+item+" −"+n,System.currentTimeMillis());
            left-=n;
            if(left==0) break;
        }
        check(left==0,"Insufficient eligible stock. Refresh inventory.");
        return earliest;
    }
}
