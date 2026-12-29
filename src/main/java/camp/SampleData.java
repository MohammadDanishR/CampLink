package camp;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@org.springframework.context.annotation.Profile("demo")
@org.springframework.core.annotation.Order(1)
public class SampleData implements CommandLineRunner {
    private final ReliefService service;
    public SampleData(ReliefService service) { this.service = service; }

    @Override
    @Transactional
    public void run(String... args) {
        if (!service.camps().isEmpty() || !service.warehouses().isEmpty() || !service.volunteers().isEmpty()) return;
        String[] names = {"Yelahanka","Hebbal","Jakkur","Kengeri","Ulsoor","Whitefield","Hosur Road","Peenya"};
        Camp[] camps = new Camp[names.length];
        for (int i = 0; i < names.length; i++) camps[i] = service.addCamp(names[i]);
        int n = 1;
        for (String location : new String[]{"North Depot","East Depot","South Depot"}) {
            Warehouse w = service.addWarehouse(location);
            service.restock(w.id, Item.FOOD_PACKETS, n * 100);
            service.restock(w.id, Item.WATER, n * 150);
            service.restock(w.id, Item.MEDICINE_KITS, n * 10);
            service.restock(w.id, Item.BLANKETS, n*20);
            service.restock(w.id, Item.HYGIENE, n*15);
            service.restock(w.id, Item.ANIMAL_FEED, n*8);
            n++;
        }
        for (String person : "Asha Ravi Neha Kiran Zoya Arjun Sara Noor Tara Aman Meera Joel Nisha Rohan Priya Vijay Isha Rahul Leela Kabir".split(" "))
            service.addVolunteer(person);
        service.raise(camps[0].id, Item.WATER, 65, Urgency.MEDIUM);
        service.raise(camps[1].id, Item.MEDICINE_KITS, 15, Urgency.HIGH);
        service.raise(camps[2].id, Item.FOOD_PACKETS, 80, Urgency.HIGH);
        service.raise(camps[0].id, Item.FOOD_PACKETS, 50, Urgency.LOW);
        service.raise(camps[4].id, Item.WATER, 120, Urgency.MEDIUM);
    }
}
