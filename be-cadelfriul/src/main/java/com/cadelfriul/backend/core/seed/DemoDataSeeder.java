package com.cadelfriul.backend.core.seed;

import com.cadelfriul.backend.core.user.entity.*;
import com.cadelfriul.backend.ecommerce.entity.*;
import com.cadelfriul.backend.hospitality.entity.ReservationStatus;
import com.cadelfriul.backend.hospitality.entity.Room;
import com.cadelfriul.backend.hospitality.entity.RoomReservation;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Popola il database con dati fittizi per testare sito e backoffice.
 * Attivo SOLO con la proprietà app.demo-data.seed=true (es. variabile d'ambiente APP_DEMO_DATA_SEED=true)
 * e solo se il database non contiene ancora prodotti, quindi gira una volta sola.
 */
@Component
@ConditionalOnProperty(name = "app.demo-data.seed", havingValue = "true")
public class DemoDataSeeder implements ApplicationRunner {

    public static final String DEMO_PASSWORD = "Demo123!";
    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    // Immagini di esempio già presenti nel repository (uploads/), servite da /api/products/** e /api/rooms/**
    private static final String IMG_LAVANDA = "/api/products/754e03cc-aa3d-4b93-95df-b5b830f346c5/46033cf2-db12-4387-aa20-551bcf2c7824_lavanda.jpeg";
    private static final List<String> IMG_ROOM_A = List.of(
            "/api/rooms/6d70cfac-580e-4630-8157-f1c2235aaeeb/a3f1f5e6-8a6d-4f18-8846-bd89483e8276_hallwroom.jpg",
            "/api/rooms/6d70cfac-580e-4630-8157-f1c2235aaeeb/1906e360-ca0f-4248-9766-6e4df931ab64_hallwroom2.webp");
    private static final List<String> IMG_ROOM_B = List.of(
            "/api/rooms/37093996-1c54-40a4-a85e-15a256802d39/1a264bea-f8c5-427f-a1fb-b8cc6edeba2f_hallwroom.jpg",
            "/api/rooms/37093996-1c54-40a4-a85e-15a256802d39/95718914-f815-4274-a14d-206aa543ec69_hallwroom2.webp");

    @PersistenceContext
    private EntityManager em;
    private final PasswordEncoder passwordEncoder;
    private final JdbcTemplate jdbc;
    private final Random rnd = new Random(42);

    public DemoDataSeeder(PasswordEncoder passwordEncoder, JdbcTemplate jdbc) {
        this.passwordEncoder = passwordEncoder;
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Long products = em.createQuery("select count(p) from Product p", Long.class).getSingleResult();
        if (products > 0) {
            log.info("Seed demo saltato: il database contiene già dei prodotti.");
            return;
        }
        String hash = passwordEncoder.encode(DEMO_PASSWORD);

        List<Admin> admins = seedAdmins(hash);
        List<Product> catalog = seedProducts();
        List<Customer> customers = seedCustomers(hash);
        List<Room> rooms = seedRooms();
        em.flush();

        int orders = seedOrders(customers, catalog);
        int bookings = seedBookings(rooms, customers);
        seedAdminLogs(admins);
        em.flush();
        backdate();

        log.info("Seed demo completato: {} prodotti, {} clienti, {} ordini, {} camere, {} prenotazioni. Password account demo: {}",
                catalog.size(), customers.size(), orders, rooms.size(), bookings, DEMO_PASSWORD);
    }

    // ------------------------------------------------------------------ ADMIN
    private List<Admin> seedAdmins(String hash) {
        List<Admin> list = new ArrayList<>();
        list.add(admin("superadmin@demo.local", "Giovanni Del Friul", AdminRole.SUPER_ADMIN, hash));
        list.add(admin("reception@demo.local", "Laura Reception", AdminRole.RECEPTIONIST, hash));
        list.forEach(em::persist);
        return list;
    }

    private Admin admin(String email, String name, AdminRole role, String hash) {
        Admin a = new Admin();
        a.setEmail(email);
        a.setFullName(name);
        a.setRole(role);
        a.setPassword(hash);
        return a;
    }

    // ------------------------------------------------------------------ CATALOGO
    private List<Product> seedProducts() {
        Map<String, ProductCategory> cat = new LinkedHashMap<>();
        for (String[] c : new String[][]{
                {"Vini", "Vini del Friuli Venezia Giulia dalla nostra cantina."},
                {"Grappe e distillati", "Distillati artigianali da vinacce locali."},
                {"Miele e confetture", "Miele millefiori e confetture fatte in casa."},
                {"Lavanda", "Prodotti a base della lavanda coltivata in azienda."},
                {"Salumi e formaggi", "Specialità della tradizione friulana."},
                {"Confezioni regalo", "Cesti e box pronti da regalare."}}) {
            ProductCategory pc = new ProductCategory(c[0], c[1]);
            em.persist(pc);
            cat.put(c[0], pc);
        }

        List<Product> list = new ArrayList<>();
        list.add(product("Friulano DOC Colli Orientali 2024", "Bianco secco, note di mandorla e fiori di campo.", "14.50", "22", 120, cat.get("Vini"),
                Map.of("Formato", "0,75 L", "Annata", "2024", "Gradazione", "13% vol", "Vitigno", "Friulano"), null));
        list.add(product("Ribolla Gialla 2024", "Fresca e minerale, ideale come aperitivo.", "12.90", "22", 80, cat.get("Vini"),
                Map.of("Formato", "0,75 L", "Annata", "2024", "Gradazione", "12,5% vol", "Vitigno", "Ribolla Gialla"), null));
        list.add(product("Refosco dal Peduncolo Rosso 2022", "Rosso strutturato, affinato 12 mesi in botte.", "18.00", "22", 45, cat.get("Vini"),
                Map.of("Formato", "0,75 L", "Annata", "2022", "Gradazione", "13,5% vol", "Vitigno", "Refosco"), null));
        list.add(product("Picolit DOCG 2021", "Vino dolce da meditazione, produzione limitata.", "39.00", "22", 4, cat.get("Vini"),
                Map.of("Formato", "0,5 L", "Annata", "2021", "Gradazione", "14% vol"), null)); // scorta quasi esaurita
        list.add(product("Grappa di Friulano", "Distillata a bagnomaria in alambicco discontinuo.", "24.00", "22", 30, cat.get("Grappe e distillati"),
                Map.of("Formato", "0,5 L", "Gradazione", "42% vol"), null));
        list.add(product("Grappa alla lavanda", "Infusione di fiori di lavanda dell'azienda.", "26.00", "22", 0, cat.get("Grappe e distillati"),
                Map.of("Formato", "0,5 L", "Gradazione", "40% vol"), IMG_LAVANDA)); // esaurito
        list.add(product("Miele millefiori", "Raccolto tra i colli di Tarcento.", "9.50", "10", 60, cat.get("Miele e confetture"),
                Map.of("Formato", "500 g", "Origine", "Tarcento (UD)"), null));
        list.add(product("Confettura extra di susine", "65% di frutta, senza pectina aggiunta.", "6.80", "10", 40, cat.get("Miele e confetture"),
                Map.of("Formato", "340 g"), null));
        list.add(product("Mazzo di lavanda essiccata", "Lavanda angustifolia raccolta a mano.", "7.00", "22", 150, cat.get("Lavanda"),
                Map.of("Peso", "100 g", "Origine", "Ca' del Friul"), IMG_LAVANDA));
        list.add(product("Olio essenziale di lavanda", "Distillato in corrente di vapore.", "15.00", "22", 35, cat.get("Lavanda"),
                Map.of("Formato", "10 ml"), IMG_LAVANDA));
        list.add(product("Sacchetti profumati alla lavanda (3 pz)", "Per armadi e cassetti.", "8.50", "22", 90, cat.get("Lavanda"),
                Map.of("Pezzi", "3"), IMG_LAVANDA));
        list.add(product("Montasio DOP stagionato", "Stagionatura minima 10 mesi.", "16.90", "4", 25, cat.get("Salumi e formaggi"),
                Map.of("Peso", "circa 500 g", "Stagionatura", "10 mesi"), null));
        list.add(product("Prosciutto di San Daniele DOP affettato", "Busta in atmosfera protettiva.", "8.90", "10", 50, cat.get("Salumi e formaggi"),
                Map.of("Peso", "100 g"), null));
        list.add(product("Box regalo Friuli", "Friulano, miele millefiori e sacchetti alla lavanda.", "45.00", "22", 15, cat.get("Confezioni regalo"),
                Map.of("Contenuto", "3 prodotti"), IMG_LAVANDA));
        Product discontinued = product("Cesto natalizio 2025", "Edizione dello scorso anno, non più in vendita.", "59.00", "22", 3, cat.get("Confezioni regalo"),
                Map.of("Contenuto", "6 prodotti"), null);
        discontinued.setAvailable(false);
        list.add(discontinued);

        list.forEach(em::persist);
        return list;
    }

    private Product product(String name, String desc, String price, String vat, int stock, ProductCategory category,
                            Map<String, String> attrs, String image) {
        Product p = new Product();
        p.setName(name);
        p.setDescription(desc);
        p.setPrice(new BigDecimal(price));
        p.setVatRate(new BigDecimal(vat).setScale(2));
        p.setStockQuantity(stock);
        p.setCategory(category);
        p.setAttributes(new HashMap<>(attrs));
        p.setImageUrls(image == null ? new ArrayList<>() : new ArrayList<>(List.of(image)));
        return p;
    }

    // ------------------------------------------------------------------ CLIENTI
    private List<Customer> seedCustomers(String hash) {
        String[][] people = {
                {"cliente@demo.local", "Mario", "Rossi", "+39 333 1234567", "Via Udine", "12/A", "Tarcento", "33017", "UD", "Italia", "Citofonare Rossi"},
                {"giulia.bianchi@demo.local", "Giulia", "Bianchi", "+39 340 7654321", "Via Mercatovecchio", "5", "Udine", "33100", "UD", "Italia", null},
                {"luca.verdi@demo.local", "Luca", "Verdi", null, "Corso Italia", "88", "Trieste", "34122", "TS", "Italia", "Secondo piano"},
                {"anna.neri@demo.local", "Anna", "Neri", "+39 347 1112233", "Via Roma", "1", "Milano", "20121", "MI", "Italia", null},
                {"hans.muller@demo.local", "Hans", "Müller", "+43 660 1234567", "Mariahilfer Straße", "45", "Wien", "1060", "Wien", "Austria", null},
                {"sofia.gallo@demo.local", "Sofia", "Gallo", "+39 328 9998877", "Via Garibaldi", "22", "Pordenone", "33170", "PN", "Italia", null},
        };
        List<Customer> list = new ArrayList<>();
        for (String[] p : people) {
            Customer c = new Customer(p[0], hash, p[1], p[2], p[3]);
            Address a = new Address(c, p[4], p[5], p[6], p[7], p[8], p[9]);
            a.setAdditionalInfo(p[10]);
            a.setDefaultShipping(true);
            a.setDefaultBilling(true);
            c.addAddress(a);
            c.addLog(new CustomerLog(c, "REGISTERED", "Registrazione dal sito"));
            list.add(c);
        }
        // Mario ha anche un indirizzo di lavoro e ha cambiato la password
        Customer mario = list.get(0);
        Address work = new Address(mario, "Viale Venezia", "120", "Udine", "33100", "UD", "Italia");
        work.setAdditionalInfo("Ufficio, piano terra");
        mario.addAddress(work);
        mario.addLog(new CustomerLog(mario, "ADDRESS_UPDATED", "Aggiunto indirizzo di lavoro"));
        mario.addLog(new CustomerLog(mario, "PASSWORD_CHANGED", "Password aggiornata dall'area personale"));

        list.forEach(em::persist);
        return list;
    }

    // ------------------------------------------------------------------ ORDINI
    private int seedOrders(List<Customer> customers, List<Product> catalog) {
        List<Product> sellable = catalog.stream().filter(Product::isAvailable).toList();
        OrderStatus[] statuses = OrderStatus.values();
        int count = 0;
        for (int i = 0; i < 30; i++) {
            Customer c = customers.get(i % customers.size());
            Address ship = c.getAddresses().get(rnd.nextInt(c.getAddresses().size()));
            OrderStatus status = statuses[i % statuses.length];

            Order o = new Order();
            o.setCustomer(c);
            o.setShippingAddress(ship);
            o.setBillingAddress(c.getAddresses().get(0));
            o.setStatus(status);
            o.setPaymentStatus(switch (status) {
                case PENDING -> PaymentStatus.PENDING;
                case CANCELLED -> i % 2 == 0 ? PaymentStatus.FAILED : PaymentStatus.REFUNDED;
                default -> PaymentStatus.COMPLETED;
            });
            if (o.getPaymentStatus() != PaymentStatus.PENDING) o.setStripeSessionId("cs_test_demo_" + UUID.randomUUID());

            BigDecimal subtotal = BigDecimal.ZERO;
            List<Product> picked = new ArrayList<>(sellable);
            Collections.shuffle(picked, rnd);
            for (Product p : picked.subList(0, 1 + rnd.nextInt(4))) {
                OrderItem it = new OrderItem();
                it.setProduct(p);
                it.setQuantity(1 + rnd.nextInt(3));
                it.setPriceAtPurchase(p.getPrice());
                it.setVatRate(p.getVatRate());
                o.addItem(it);
                subtotal = subtotal.add(p.getPrice().multiply(BigDecimal.valueOf(it.getQuantity())));
            }
            // Stessa regola di OrderService.calculateShippingCost
            BigDecimal shipping = !"Italia".equalsIgnoreCase(ship.getCountry()) ? new BigDecimal("15.00")
                    : subtotal.compareTo(new BigDecimal("50.00")) >= 0 ? BigDecimal.ZERO : new BigDecimal("5.90");
            o.setShippingCost(shipping);
            o.setTotalAmount(subtotal.add(shipping).setScale(2, RoundingMode.HALF_UP));
            em.persist(o);
            count++;
        }
        return count;
    }

    // ------------------------------------------------------------------ CAMERE E PRENOTAZIONI
    private List<Room> seedRooms() {
        List<Room> list = new ArrayList<>();
        list.add(room("Camera Lavanda", "Matrimoniale con vista sui campi di lavanda.", "95.00", 2, IMG_ROOM_A,
                List.of("Wi-Fi", "Aria condizionata", "Bagno privato", "Colazione inclusa")));
        list.add(room("Camera Vigneto", "Doppia o matrimoniale affacciata sulle vigne.", "85.00", 2, IMG_ROOM_B,
                List.of("Wi-Fi", "Bagno privato", "Colazione inclusa")));
        list.add(room("Suite Collio", "Suite con salottino e vasca idromassaggio.", "160.00", 3, IMG_ROOM_A,
                List.of("Wi-Fi", "Aria condizionata", "Vasca idromassaggio", "Minibar", "Colazione inclusa")));
        list.add(room("Family Room", "Due ambienti, ideale per famiglie fino a 4 persone.", "130.00", 4, IMG_ROOM_B,
                List.of("Wi-Fi", "Culla su richiesta", "Bagno privato", "Colazione inclusa")));
        Room archived = room("Dependance (chiusa per lavori)", "Non prenotabile.", "70.00", 2, List.of(), List.of("Bagno privato"));
        archived.setArchived(true);
        list.add(archived);
        list.forEach(em::persist);
        return list;
    }

    private Room room(String name, String desc, String price, int capacity, List<String> images, List<String> amenities) {
        Room r = new Room();
        r.setName(name);
        r.setDescription(desc);
        r.setPricePerNight(new BigDecimal(price));
        r.setCapacity(capacity);
        r.setImageUrls(new ArrayList<>(images));
        r.setAmenities(new ArrayList<>(amenities));
        return r;
    }

    private int seedBookings(List<Room> rooms, List<Customer> customers) {
        LocalDate today = LocalDate.now();
        List<String> guests = new ArrayList<>(customers.stream().map(Customer::getEmail).toList());
        guests.add("ospite.esterno@example.com"); // prenotazione di un ospite non registrato
        int count = 0;
        for (Room room : rooms.stream().filter(r -> !r.isArchived()).toList()) {
            // Prenotazioni consecutive senza sovrapposizioni: da 60 giorni fa a 90 giorni avanti
            LocalDate cursor = today.minusDays(60 + rnd.nextInt(5));
            while (cursor.isBefore(today.plusDays(90))) {
                cursor = cursor.plusDays(2 + rnd.nextInt(8));
                int nights = 1 + rnd.nextInt(5);
                LocalDate out = cursor.plusDays(nights);
                ReservationStatus status = out.isBefore(today) ? (rnd.nextInt(6) == 0 ? ReservationStatus.CANCELLED : ReservationStatus.CONFIRMED)
                        : rnd.nextInt(4) == 0 ? ReservationStatus.PENDING : rnd.nextInt(8) == 0 ? ReservationStatus.CANCELLED : ReservationStatus.CONFIRMED;

                RoomReservation b = new RoomReservation();
                b.setRoom(room);
                b.setUserId(guests.get(rnd.nextInt(guests.size())));
                b.setCheckInDate(cursor);
                b.setCheckOutDate(out);
                b.setTotalPrice(room.getPricePerNight().multiply(BigDecimal.valueOf(nights)));
                b.setStatus(status);
                em.persist(b);
                count++;
                cursor = out;
            }
        }
        return count;
    }

    // ------------------------------------------------------------------ LOG
    private void seedAdminLogs(List<Admin> admins) {
        Admin sa = admins.get(0), rec = admins.get(1);
        em.persist(new AdminLog(sa, "CREATE_PRODUCT", "Creato il prodotto 'Box regalo Friuli'"));
        em.persist(new AdminLog(sa, "UPDATE_ROOM_PRICE", "Cambiato il prezzo della Suite Collio da 150 a 160"));
        em.persist(new AdminLog(sa, "ARCHIVE_ROOM", "Archiviata la Dependance per lavori"));
        em.persist(new AdminLog(rec, "CONFIRM_BOOKING", "Confermata prenotazione Camera Lavanda"));
        em.persist(new AdminLog(rec, "UPDATE_ORDER_STATUS", "Ordine passato a SHIPPED"));
    }

    // Le date di creazione non hanno setter (updatable = false): le distribuisco nel passato via SQL
    private void backdate() {
        jdbc.update("update customers set registration_date = now() - (random() * interval '365 days')");
        jdbc.update("update orders set created_at = now() - (random() * interval '120 days') where status <> 'PENDING'");
        jdbc.update("update orders set created_at = now() - (random() * interval '2 days') where status = 'PENDING'");
        jdbc.update("update room_reservations set created_at = check_in_date - (interval '1 day' * (5 + floor(random() * 40))), updated_at = check_in_date - (interval '1 day' * 3) where status <> 'PENDING'");
        jdbc.update("update room_reservations set created_at = now() - interval '1 hour', updated_at = now() - interval '1 hour' where created_at > now()");
        jdbc.update("update customer_logs set \"timestamp\" = now() - (random() * interval '200 days')");
        jdbc.update("update admin_logs set \"timestamp\" = now() - (random() * interval '30 days')");
    }
}
