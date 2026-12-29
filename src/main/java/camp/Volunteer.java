package camp;

import jakarta.persistence.*;

@Entity
public class Volunteer {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String name;
    @ManyToOne
    public Camp camp;
}
