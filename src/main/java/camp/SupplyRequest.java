package camp;

import jakarta.persistence.*;

@Entity
public class SupplyRequest {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne
    public Camp camp;
    @Enumerated(EnumType.STRING)
    public Item item;
    public int quantity;
    @Enumerated(EnumType.STRING)
    public Urgency urgency;
    public java.time.Instant createdAt;
    @ManyToOne
    public Warehouse warehouse;
}
