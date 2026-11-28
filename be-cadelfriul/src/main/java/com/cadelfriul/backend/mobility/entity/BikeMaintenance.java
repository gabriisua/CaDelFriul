package com.cadelfriul.backend.mobility.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/** Registro degli interventi e dei cambi di stato di una bici. */
@Entity
@Table(name = "bike_maintenance_logs")
public class BikeMaintenance {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "bike_id")
    private Bike bike;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MaintenanceType type;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** Km totali della bici al momento dell'evento */
    private int kmAtEvent;

    @Column(precision = 10, scale = 2)
    private BigDecimal cost;

    /** Email di chi ha registrato l'evento, "sistema" se automatico */
    @Column(nullable = false)
    private String recordedBy;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public BikeMaintenance() {}

    public BikeMaintenance(Bike bike, MaintenanceType type, String description, BigDecimal cost, String recordedBy) {
        this.bike = bike;
        this.type = type;
        this.description = description;
        this.cost = cost;
        this.recordedBy = recordedBy;
        this.kmAtEvent = bike.getTotalKm();
    }

    public UUID getId() { return id; }
    public Bike getBike() { return bike; }
    public MaintenanceType getType() { return type; }
    public String getDescription() { return description; }
    public int getKmAtEvent() { return kmAtEvent; }
    public BigDecimal getCost() { return cost; }
    public String getRecordedBy() { return recordedBy; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
