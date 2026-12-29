package camp;

import jakarta.persistence.*;

@Entity
public class Camp {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String name;
}
