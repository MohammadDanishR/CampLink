package camp;

import java.util.*;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;

public interface VolunteerRepository extends JpaRepository<Volunteer, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Volunteer> findLockedById(Long id);
    List<Volunteer> findByCampIsNotNull();
}
