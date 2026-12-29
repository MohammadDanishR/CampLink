package camp;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional
public class ReliefService {
    private final CampRepository camps;
    private final WarehouseRepository warehouses;
    private final StockItemRepository stock;
    private final SupplyRequestRepository requests;
    private final VolunteerRepository volunteers;
    @org.springframework.beans.factory.annotation.Autowired private Ledger ledger;

    public ReliefService(CampRepository camps, WarehouseRepository warehouses,
                         StockItemRepository stock, SupplyRequestRepository requests,
                         VolunteerRepository volunteers) {
        this.camps = camps;
        this.warehouses = warehouses;
        this.stock = stock;
        this.requests = requests;
        this.volunteers = volunteers;
    }

    private static Long id(Long value) {
        if (value == null || value <= 0) throw new ResponseStatusException(BAD_REQUEST, "Positive ID required");
        return value;
    }

    private static <T> T require(Optional<T> result, String type) {
        return result.orElseThrow(() -> new ResponseStatusException(NOT_FOUND, type + " not found"));
    }

    private static String name(String value) {
        if (value == null || value.trim().isEmpty() || value.trim().length() > 100)
            throw new ResponseStatusException(BAD_REQUEST, "Enter a name of 1 to 100 characters");
        return value.trim();
    }

    private static void validate(Item item, int quantity) {
        if (item == null || quantity <= 0)
            throw new ResponseStatusException(BAD_REQUEST, "Select an item and a positive quantity");
    }

    public Camp addCamp(String value) {
        Camp camp = new Camp();
        camp.name = name(value);
        return camps.save(camp);
    }

    public Warehouse addWarehouse(String value) {
        Warehouse warehouse = new Warehouse();
        warehouse.name = name(value);
        return warehouses.save(warehouse);
    }

    public Volunteer addVolunteer(String value) {
        Volunteer volunteer = new Volunteer();
        volunteer.name = name(value);
        return volunteers.save(volunteer);
    }

    public List<Camp> camps() { return camps.findAll(); }
    public List<Warehouse> warehouses() { return warehouses.findAll(); }
    public List<Volunteer> volunteers() { return volunteers.findAll(); }
    public List<Volunteer> assignments() { return volunteers.findByCampIsNotNull(); }

    public List<StockItem> inventory(Long warehouseId) {
        require(warehouses.findById(id(warehouseId)), "Warehouse");
        return stock.findByWarehouseIdOrderByItem(warehouseId);
    }

    // All inventory writers lock the same warehouse, even for the first delivery.
    public StockItem restock(Long warehouseId, Item item, int quantity) {
        validate(item, quantity);
        Warehouse warehouse = require(warehouses.findLockedById(id(warehouseId)), "Warehouse");
        StockItem row = stock.findByWarehouseIdAndItem(warehouseId, item).orElseGet(StockItem::new);
        row.warehouse = warehouse;
        row.item = item;
        if (quantity > Integer.MAX_VALUE - row.quantity)
            throw new ResponseStatusException(BAD_REQUEST, "Stock limit exceeded");
        ledger.addLot(warehouseId, item, quantity);
        row.quantity += quantity;
        return stock.save(row);
    }

    public SupplyRequest raise(Long campId, Item item, int quantity, Urgency urgency) {
        validate(item, quantity);
        if (urgency == null) throw new ResponseStatusException(BAD_REQUEST, "Urgency required");
        SupplyRequest request = new SupplyRequest();
        request.camp = require(camps.findById(id(campId)), "Camp");
        request.item = item;
        request.quantity = quantity;
        request.urgency = urgency;
        request.createdAt = Instant.now();
        return requests.save(request);
    }

    public List<SupplyRequest> fulfilled() {
        return requests.findByWarehouseIsNotNullOrderByCreatedAtDesc();
    }

    public List<SupplyRequest> open() {
        List<SupplyRequest> queue = requests.findByWarehouseIsNull();
        queue.sort(Comparator.comparing((SupplyRequest r) -> r.urgency)
                .thenComparing(r -> r.createdAt).thenComparing(r -> r.id));
        return queue;
    }

    public Map<String, Long> summary() {
        return open().stream().collect(Collectors.groupingBy(r -> r.camp.name,
                TreeMap::new, Collectors.counting()));
    }

    public SupplyRequest fulfil(Long requestId, Long warehouseId) {
        SupplyRequest request = require(requests.findLockedById(id(requestId)), "Request");
        if (request.warehouse != null) throw new ResponseStatusException(CONFLICT, "Already fulfilled");
        Warehouse warehouse = require(warehouses.findLockedById(id(warehouseId)), "Warehouse");
        StockItem row = stock.findByWarehouseIdAndItem(warehouseId, request.item)
                .orElseThrow(() -> new InsufficientStockException(0, request.quantity));
        if (row.quantity < request.quantity)
            throw new InsufficientStockException(row.quantity, request.quantity);
        ledger.direct(requestId, warehouseId, request.item, request.quantity);
        row.quantity -= request.quantity;
        request.warehouse = warehouse;
        return request; // JPA commits both managed changes in one transaction.
    }

    public Volunteer assign(Long volunteerId, Long campId) {
        Volunteer volunteer = require(volunteers.findLockedById(id(volunteerId)), "Volunteer");
        if (volunteer.camp != null) throw new ResponseStatusException(CONFLICT, "Already assigned");
        volunteer.camp = require(camps.findById(id(campId)), "Camp");
        return volunteer;
    }
}
