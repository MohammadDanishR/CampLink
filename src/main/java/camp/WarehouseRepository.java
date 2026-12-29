package camp;

import java.util.*;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;

public interface WarehouseRepository extends JpaRepository<Warehouse, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Warehouse> findLockedById(Long id);

}
