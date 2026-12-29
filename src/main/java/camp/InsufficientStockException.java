package camp;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public class InsufficientStockException extends ResponseStatusException {
    public InsufficientStockException(int available, int needed) {
        super(HttpStatus.CONFLICT, "Insufficient stock. Available " + available + ", requested " + needed + ".");
    }
}
