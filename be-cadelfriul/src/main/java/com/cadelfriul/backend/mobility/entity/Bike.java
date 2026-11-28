package com.cadelfriul.backend.mobility.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/** Bici fisica della flotta, identificata dal numero di telaio. */
@Entity
@Table(name = "bikes")
public class Bike {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true)
    private String frameNumber;

    /** Nome breve usato in rimessa, es. "Gravel 02" */
    @Column(nullable = false)
    private String label;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BikeType type;

    /** Taglia del telaio (S, M, L, XL) */
    private String size;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BikeStatus status = BikeStatus.AVAILABLE;

    @Column(nullable = false)
    private int totalKm;

    @Column(nullable = false)
    private int kmSinceService;

    @Column(nullable = false)
    private int daysSinceService;

    /** Soglie oltre le quali la bici va in manutenzione automaticamente alla riconsegna */
    @Column(nullable = false)
    private int serviceIntervalKm = 1000;

    @Column(nullable = false)
    private int serviceIntervalDays = 60;

    private LocalDate lastServiceDate;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public boolean isServiceDue() {
        return kmSinceService >= serviceIntervalKm || daysSinceService >= serviceIntervalDays;
    }

    public UUID getId() { return id; }
    public String getFrameNumber() { return frameNumber; }
    public void setFrameNumber(String frameNumber) { this.frameNumber = frameNumber; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public BikeType getType() { return type; }
    public void setType(BikeType type) { this.type = type; }
    public String getSize() { return size; }
    public void setSize(String size) { this.size = size; }
    public BikeStatus getStatus() { return status; }
    public void setStatus(BikeStatus status) { this.status = status; }
    public int getTotalKm() { return totalKm; }
    public void setTotalKm(int totalKm) { this.totalKm = totalKm; }
    public int getKmSinceService() { return kmSinceService; }
    public void setKmSinceService(int kmSinceService) { this.kmSinceService = kmSinceService; }
    public int getDaysSinceService() { return daysSinceService; }
    public void setDaysSinceService(int daysSinceService) { this.daysSinceService = daysSinceService; }
    public int getServiceIntervalKm() { return serviceIntervalKm; }
    public void setServiceIntervalKm(int serviceIntervalKm) { this.serviceIntervalKm = serviceIntervalKm; }
    public int getServiceIntervalDays() { return serviceIntervalDays; }
    public void setServiceIntervalDays(int serviceIntervalDays) { this.serviceIntervalDays = serviceIntervalDays; }
    public LocalDate getLastServiceDate() { return lastServiceDate; }
    public void setLastServiceDate(LocalDate lastServiceDate) { this.lastServiceDate = lastServiceDate; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
