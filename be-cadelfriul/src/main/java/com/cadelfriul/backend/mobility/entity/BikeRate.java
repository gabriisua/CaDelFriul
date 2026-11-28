package com.cadelfriul.backend.mobility.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

/** Tariffa per tipologia: prezzo al giorno e cauzione da lasciare al ritiro (entrambi pagati in struttura). */
@Entity
@Table(name = "bike_rates")
public class BikeRate {

    @Id
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private BikeType type;

    @Column(nullable = false)
    private String displayName;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal pricePerDay;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal depositAmount;

    private String imageUrl;

    public BikeRate() {}

    public BikeRate(BikeType type, String displayName, String description, BigDecimal pricePerDay, BigDecimal depositAmount, String imageUrl) {
        this.type = type;
        this.displayName = displayName;
        this.description = description;
        this.pricePerDay = pricePerDay;
        this.depositAmount = depositAmount;
        this.imageUrl = imageUrl;
    }

    public BikeType getType() { return type; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public BigDecimal getPricePerDay() { return pricePerDay; }
    public void setPricePerDay(BigDecimal pricePerDay) { this.pricePerDay = pricePerDay; }
    public BigDecimal getDepositAmount() { return depositAmount; }
    public void setDepositAmount(BigDecimal depositAmount) { this.depositAmount = depositAmount; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
}
