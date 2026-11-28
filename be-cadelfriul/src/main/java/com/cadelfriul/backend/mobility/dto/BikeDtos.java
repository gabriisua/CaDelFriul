package com.cadelfriul.backend.mobility.dto;

import com.cadelfriul.backend.mobility.entity.*;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** DTO del modulo noleggio bici (record immutabili). */
public final class BikeDtos {
    private BikeDtos() {}

    // ---------------------------------------------------------------- tariffe
    public record BikeRateResponse(BikeType type, String displayName, String description,
                                   BigDecimal pricePerDay, BigDecimal depositAmount, String imageUrl, long fleetSize) {
        public static BikeRateResponse of(BikeRate r, long fleetSize) {
            return new BikeRateResponse(r.getType(), r.getDisplayName(), r.getDescription(),
                    r.getPricePerDay(), r.getDepositAmount(), r.getImageUrl(), fleetSize);
        }
    }

    public record BikeRateRequest(@NotBlank String displayName, String description,
                                  @NotNull @DecimalMin("0.00") BigDecimal pricePerDay,
                                  @NotNull @DecimalMin("0.00") BigDecimal depositAmount, String imageUrl) {}

    // ---------------------------------------------------------------- disponibilità
    public record DayAvailability(LocalDate date, long available) {}

    public record AvailabilityResponse(BikeType type, long fleetSize, List<DayAvailability> days) {}

    // ---------------------------------------------------------------- flotta
    public record BikeResponse(UUID id, String frameNumber, String label, BikeType type, String size, BikeStatus status,
                               int totalKm, int kmSinceService, int daysSinceService,
                               int serviceIntervalKm, int serviceIntervalDays, boolean serviceDue,
                               LocalDate lastServiceDate, String notes) {
        public static BikeResponse of(Bike b) {
            return new BikeResponse(b.getId(), b.getFrameNumber(), b.getLabel(), b.getType(), b.getSize(), b.getStatus(),
                    b.getTotalKm(), b.getKmSinceService(), b.getDaysSinceService(),
                    b.getServiceIntervalKm(), b.getServiceIntervalDays(), b.isServiceDue(),
                    b.getLastServiceDate(), b.getNotes());
        }
    }

    public record BikeRequest(@NotBlank String frameNumber, @NotBlank String label, @NotNull BikeType type, String size,
                              @Min(0) Integer totalKm, @Min(50) Integer serviceIntervalKm, @Min(1) Integer serviceIntervalDays,
                              String notes) {}

    public enum MaintenanceAction { OUT_OF_SERVICE, COMPLETE, RETIRE, NOTE }

    public record MaintenanceRequest(@NotNull MaintenanceAction action, String description,
                                     @DecimalMin("0.00") BigDecimal cost) {}

    public record MaintenanceResponse(UUID id, MaintenanceType type, String description, int kmAtEvent,
                                      BigDecimal cost, String recordedBy, LocalDateTime createdAt) {
        public static MaintenanceResponse of(BikeMaintenance m) {
            return new MaintenanceResponse(m.getId(), m.getType(), m.getDescription(), m.getKmAtEvent(),
                    m.getCost(), m.getRecordedBy(), m.getCreatedAt());
        }
    }

    // ---------------------------------------------------------------- noleggi
    public record RentalRequest(@NotNull UUID reservationId, @NotNull BikeType type,
                                @NotNull LocalDate startDate, @NotNull LocalDate endDate,
                                @Min(1) @Max(6) Integer quantity) {}

    public record PickupRequest(@NotNull UUID bikeId, boolean paid, boolean depositReceived) {}

    public record ReturnRequest(@NotNull @Min(0) @Max(2000) Integer kmDriven, boolean damaged, String notes,
                                boolean paid, @NotNull DepositStatus depositOutcome,
                                @DecimalMin("0.00") BigDecimal depositRetained) {}

    public record RentalResponse(UUID id, UUID reservationId, String roomName, LocalDate checkInDate, LocalDate checkOutDate,
                                 String userId, BikeType type, UUID bikeId, String bikeLabel, String bikeFrameNumber,
                                 LocalDate startDate, LocalDate endDate, long days,
                                 BigDecimal pricePerDay, BigDecimal totalPrice, BigDecimal depositAmount,
                                 BikeRentalStatus status, boolean paid, DepositStatus depositStatus, BigDecimal depositRetained,
                                 Integer kmDriven, String returnNotes, LocalDateTime pickedUpAt, LocalDateTime returnedAt,
                                 LocalDateTime createdAt) {
        public static RentalResponse of(BikeRental r) {
            var res = r.getReservation();
            var bike = r.getBike();
            return new RentalResponse(r.getId(), res.getId(), res.getRoom().getName(), res.getCheckInDate(), res.getCheckOutDate(),
                    r.getUserId(), r.getType(), bike != null ? bike.getId() : null, bike != null ? bike.getLabel() : null,
                    bike != null ? bike.getFrameNumber() : null,
                    r.getStartDate(), r.getEndDate(), r.getDays(), r.getPricePerDay(), r.getTotalPrice(), r.getDepositAmount(),
                    r.getStatus(), r.isPaid(), r.getDepositStatus(), r.getDepositRetained(), r.getKmDriven(), r.getReturnNotes(),
                    r.getPickedUpAt(), r.getReturnedAt(), r.getCreatedAt());
        }
    }
}
