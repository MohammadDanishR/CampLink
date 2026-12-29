package camp;

import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;

@RestController
@RequestMapping("/api")
public class ReliefController {
    private final ReliefService service;
    public ReliefController(ReliefService service) { this.service = service; }

    public static class Input {
        public String name;
        public Long campId, warehouseId;
        public Item item;
        public Urgency urgency;
        public int quantity;
    }

    @GetMapping("/camps")
    public List<Camp> camps() { return service.camps(); }
    @PostMapping("/camps")
    public Camp camp(@RequestBody Input data) { return service.addCamp(data.name); }

    @GetMapping("/warehouses")
    public List<Warehouse> warehouses() { return service.warehouses(); }
    @PostMapping("/warehouses")
    public Warehouse warehouse(@RequestBody Input data) { return service.addWarehouse(data.name); }
    @GetMapping("/warehouses/{id}/stock")
    public List<StockItem> stock(@PathVariable("id") Long id) { return service.inventory(id); }
    @PostMapping("/warehouses/{id}/stock")
    public StockItem restock(@PathVariable("id") Long id, @RequestBody Input data) {
        return service.restock(id, data.item, data.quantity);
    }

    @PostMapping("/requests")
    public SupplyRequest raise(@RequestBody Input data) {
        return service.raise(data.campId, data.item, data.quantity, data.urgency);
    }
    @GetMapping("/requests/fulfilled")
    public List<SupplyRequest> fulfilled() { return service.fulfilled(); }
    @GetMapping("/requests/open")
    public List<SupplyRequest> open() { return service.open(); }
    @GetMapping("/requests/summary")
    public Map<String, Long> summary() { return service.summary(); }
    @PostMapping("/requests/{id}/fulfil")
    public SupplyRequest fulfil(@PathVariable("id") Long id, @RequestBody Input data) {
        return service.fulfil(id, data.warehouseId);
    }

    @GetMapping("/volunteers")
    public List<Volunteer> volunteers() { return service.volunteers(); }
    @PostMapping("/volunteers")
    public Volunteer volunteer(@RequestBody Input data) { return service.addVolunteer(data.name); }
    @PostMapping("/volunteers/{id}/assign")
    public Volunteer assign(@PathVariable("id") Long id, @RequestBody Input data) {
        return service.assign(id, data.campId);
    }
    @GetMapping("/assignments")
    public List<Volunteer> assignments() { return service.assignments(); }

    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public Map<String,String> duplicate() {
        return Collections.singletonMap("message", "Check for a duplicate name or invalid record.");
    }
}
