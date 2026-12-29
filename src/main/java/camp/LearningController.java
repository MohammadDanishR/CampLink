package camp;

import jakarta.servlet.http.HttpSession;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.NOT_FOUND;

/** Fixed SELECT statements for a local demo. No database console or arbitrary SQL. */
@Profile("learn & demo & !hosted")
@RestController
public class LearningController {
    private final JdbcTemplate db;
    LearningController(JdbcTemplate db) { this.db = db; }

    @GetMapping("/api/learn/{table}")
    public Map<String,Object> inspect(@PathVariable("table") String table, HttpSession session) {
        Access.require(session,"ADMIN");
        String query = switch (table) {
            case "account" -> "SELECT login, authority FROM account ORDER BY login";
            case "citizen_profile" -> "SELECT login, full_name FROM citizen_profile ORDER BY login";
            case "citizen_ticket" -> "SELECT ref, reporter, payload, updated FROM citizen_ticket ORDER BY updated DESC";
            case "work_log" -> "SELECT id, actor, action, stamp FROM work_log ORDER BY id DESC";
            case "camp" -> "SELECT id, name FROM camp ORDER BY id";
            case "warehouse" -> "SELECT id, name FROM warehouse ORDER BY id";
            case "volunteer" -> "SELECT id, name, camp_id FROM volunteer ORDER BY id DESC";
            case "stock_item" -> "SELECT warehouse_id, item, quantity FROM stock_item ORDER BY warehouse_id, item";
            case "lot" -> "SELECT id, warehouse_id, item, batch, expires, qty FROM lot ORDER BY id DESC";
            case "supply_request" -> "SELECT id, camp_id, item, quantity, urgency, created_at, warehouse_id FROM supply_request ORDER BY id DESC";
            case "shipment" -> "SELECT id, request_id, warehouse_id, qty, received, phase FROM shipment ORDER BY id DESC";
            case "field_record" -> "SELECT id, kind, ref, author, stamp FROM field_record ORDER BY stamp DESC";
            default -> throw new ResponseStatusException(NOT_FOUND);
        };
        query += " LIMIT 50";
        List<Map<String,Object>> rows = db.queryForList(query);
        if (table.equals("citizen_ticket")) {
            for (Map<String,Object> row : rows) {
                var report = Operations.parse(row.remove("PAYLOAD").toString());
                row.put("category",report.path("category").asText());
                row.put("people",report.path("people").asInt());
                row.put("status",report.path("status").asText());
            }
        }
        return Map.of("table",table,"query",query,"rows",rows);
    }
}
