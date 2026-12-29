package camp;

import java.util.*;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;

public interface CampRepository extends JpaRepository<Camp, Long> {

}
