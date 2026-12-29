package camp;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("demo")
@Transactional
class QueueTest {
    @Autowired Operations ops;
    @Autowired org.springframework.jdbc.core.JdbcTemplate db;

    @Test void escalateOnceAndPreserveAcknowledgement(){
        for(String ref : new String[]{"late","fresh","seen"}){
            ops.record("incident",ref,Operations.parse("{}").put("status",
                ref.equals("seen")?"Acknowledged":"Open"),"tester");
        }
        db.update("update field_record set stamp=? where ref in ('late','seen')",System.currentTimeMillis()-310000);
        ops.checkQueue();
        ops.checkQueue();
        assertEquals("Escalated",ops.read("late").path("status").asText());
        assertEquals("Open",ops.read("fresh").path("status").asText());
        assertEquals("Acknowledged",ops.read("seen").path("status").asText());
        assertEquals(1,db.queryForObject("select count(*) from work_log where action='Escalated late'",Integer.class));
        assertTrue(ops.read("daily"+Ledger.today()).has("camps"));
    }
}
