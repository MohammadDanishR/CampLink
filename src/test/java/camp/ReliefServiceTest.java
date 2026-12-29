package camp;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static camp.Item.*;
import static camp.Urgency.*;
import java.util.*;
import java.util.stream.Collectors;

@SpringBootTest
@ActiveProfiles("demo")
@Transactional
class ReliefServiceTest {
    @Autowired ReliefService service;

    @Test void priorityThenAge() {
        Long c = service.addCamp("Queue").id;
        SupplyRequest low = service.raise(c, WATER, 1, LOW);
        SupplyRequest first = service.raise(c, WATER, 1, HIGH);
        SupplyRequest second = service.raise(c, WATER, 1, HIGH);
        SupplyRequest mid = service.raise(c, WATER, 1, MEDIUM);
        assertEquals(Arrays.asList(first, second, mid, low), service.open().stream()
                .filter(r -> r.camp.id.equals(c)).collect(Collectors.toList()));
        assertEquals(4L, service.summary().get("Queue").longValue());
    }

    @Test void insufficientSupplyPreservesQueueAndStock() {
        Long w = service.addWarehouse("Small").id;
        StockItem row = service.restock(w, WATER, 3);
        SupplyRequest r = service.raise(service.addCamp("Lake").id, WATER, 4, HIGH);
        assertThrows(InsufficientStockException.class, () -> service.fulfil(r.id, w));
        assertEquals(3, row.quantity);
        assertNull(r.warehouse);
    }

    @Test void exactSupplyClosesRequestOnce() {
        Long w = service.addWarehouse("Full").id;
        StockItem row = service.restock(w, WATER, 8);
        SupplyRequest r = service.raise(service.addCamp("Park").id, WATER, 8, LOW);
        service.fulfil(r.id, w);
        assertEquals(0, row.quantity);
        assertFalse(service.open().contains(r));
        assertTrue(service.fulfilled().contains(r));
        assertThrows(ResponseStatusException.class, () -> service.fulfil(r.id, w));
    }

    @Test void volunteerCannotBeDoubleBooked() {
        Volunteer v = service.addVolunteer("Test");
        Long a = service.addCamp("A").id;
        Long b = service.addCamp("B").id;
        service.assign(v.id, a);
        assertEquals(a, v.camp.id);
        assertThrows(ResponseStatusException.class, () -> service.assign(v.id, b));
    }

    @Test void rejectInvalidQuantity() {
        assertThrows(ResponseStatusException.class, () -> service.restock(1L, WATER, -1));
        assertThrows(ResponseStatusException.class, () -> service.raise(1L, WATER, 0, HIGH));
    }
}
