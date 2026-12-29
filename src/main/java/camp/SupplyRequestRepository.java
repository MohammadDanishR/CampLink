package camp;

import java.util.*;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;

public interface SupplyRequestRepository extends JpaRepository<SupplyRequest, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<SupplyRequest> findLockedById(Long id);
    List<SupplyRequest> findByWarehouseIsNull();
    List<SupplyRequest> findByWarehouseIsNotNullOrderByCreatedAtDesc();
}
