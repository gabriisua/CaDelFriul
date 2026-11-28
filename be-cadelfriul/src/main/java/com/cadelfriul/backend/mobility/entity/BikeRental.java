package com.cadelfriul.backend.mobility.entity;

import com.cadelfriul.backend.hospitality.entity.RoomReservation;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

/**
 * Noleggio a giornata di una bici da parte di un ospite, sempre legato a un soggiorno.
 * Noleggio e cauzione si pagano in struttura: qui si registra cosa è stato incassato.
 */
@Entity
@Table(name = "bike_rentals")
public class BikeRental {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reservation_id")
    private RoomReservation reservation;

    /** Email dell'ospite (come RoomReservation.userId) */
    @Column(nullable = false)
    private String userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BikeType type;

    /** Bici fisica, assegnata alla consegna */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bike_id")
    private Bike bike;

    /** Primo e ultimo giorno di noleggio, entrambi inclusi */
    @Column(nullable = false)
    private LocalDate startDate;

    @Column(nullable = false)
    private LocalDate endDate;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal pricePerDay;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal totalPrice;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal depositAmount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BikeRentalStatus status = BikeRentalStatus.BOOKED;

    /** Noleggio incassato in struttura */
    @Column(nullable = false)
    private boolean paid;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private DepositStatus depositStatus = DepositStatus.NOT_RECEIVED;

    @Column(precision = 10, scale = 2)
    private BigDecimal depositRetained;

    private Integer kmDriven;

    @Column(columnDefinition = "TEXT")
    private String returnNotes;

    private LocalDateTime pickedUpAt;
    private LocalDateTime returnedAt;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    public long getDays() {
        return ChronoUnit.DAYS.between(startDate, endDate) + 1;
    }

    public UUID getId() { return id; }
    public RoomReservation getReservation() { return reservation; }
    public void setReservation(RoomReservation reservation) { this.reservation = reservation; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public BikeType getType() { return type; }
    public void setType(BikeType type) { this.type = type; }
    public Bike getBike() { return bike; }
    public void setBike(Bike bike) { this.bike = bike; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public BigDecimal getPricePerDay() { return pricePerDay; }
    public void setPricePerDay(BigDecimal pricePerDay) { this.pricePerDay = pricePerDay; }
    public BigDecimal getTotalPrice() { return totalPrice; }
    public void setTotalPrice(BigDecimal totalPrice) { this.totalPrice = totalPrice; }
    public BigDecimal getDepositAmount() { return depositAmount; }
    public void setDepositAmount(BigDecimal depositAmount) { this.depositAmount = depositAmount; }
    public BikeRentalStatus getStatus() { return status; }
    public void setStatus(BikeRentalStatus status) { this.status = status; this.updatedAt = LocalDateTime.now(); }
    public boolean isPaid() { return paid; }
    public void setPaid(boolean paid) { this.paid = paid; }
    public DepositStatus getDepositStatus() { return depositStatus; }
    public void setDepositStatus(DepositStatus depositStatus) { this.depositStatus = depositStatus; }
    public BigDecimal getDepositRetained() { return depositRetained; }
    public void setDepositRetained(BigDecimal depositRetained) { this.depositRetained = depositRetained; }
    public Integer getKmDriven() { return kmDriven; }
    public void setKmDriven(Integer kmDriven) { this.kmDriven = kmDriven; }
    public String getReturnNotes() { return returnNotes; }
    public void setReturnNotes(String returnNotes) { this.returnNotes = returnNotes; }
    public LocalDateTime getPickedUpAt() { return pickedUpAt; }
    public void setPickedUpAt(LocalDateTime pickedUpAt) { this.pickedUpAt = pickedUpAt; }
    public LocalDateTime getReturnedAt() { return returnedAt; }
    public void setReturnedAt(LocalDateTime returnedAt) { this.returnedAt = returnedAt; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}
