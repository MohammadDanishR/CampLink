package camp;

import jakarta.persistence.*;

@Entity
public class StockItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    @ManyToOne
    public Warehouse warehouse;
    @Enumerated(EnumType.STRING)
    public Item item;
    public int quantity;
}
