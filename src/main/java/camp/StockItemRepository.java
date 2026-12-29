package camp;

import java.util.*;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;

public interface StockItemRepository extends JpaRepository<StockItem, Long> {
    List<StockItem> findByWarehouseIdOrderByItem(Long id);
    Optional<StockItem> findByWarehouseIdAndItem(Long id, Item item);
}
