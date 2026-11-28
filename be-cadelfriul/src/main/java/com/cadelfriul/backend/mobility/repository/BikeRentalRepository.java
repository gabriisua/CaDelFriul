package com.cadelfriul.backend.mobility.repository;

import com.cadelfriul.backend.mobility.entity.BikeRental;
import com.cadelfriul.backend.mobility.entity.BikeRentalStatus;
import com.cadelfriul.backend.mobility.entity.BikeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface BikeRentalRepository extends JpaRepository<BikeRental, UUID> {

    /** Noleggi attivi (prenotati o in corso) di una tipologia che toccano l'intervallo [from, to]. */
    @Query("SELECT r FROM BikeRental r WHERE r.type = :type AND r.status IN :statuses " +
           "AND r.startDate <= :to AND r.endDate >= :from")
    List<BikeRental> findActiveOverlapping(@Param("type") BikeType type,
                                           @Param("from") LocalDate from,
                                           @Param("to") LocalDate to,
                                           @Param("statuses") Collection<BikeRentalStatus> statuses);

    List<BikeRental> findByUserIdOrderByStartDateDesc(String userId);

    List<BikeRental> findByReservation_IdAndStatus(UUID reservationId, BikeRentalStatus status);

    List<BikeRental> findByBike_IdAndStatus(UUID bikeId, BikeRentalStatus status);

    @Query("SELECT r FROM BikeRental r WHERE r.endDate >= :from ORDER BY r.startDate ASC")
    List<BikeRental> findFrom(@Param("from") LocalDate from);

    List<BikeRental> findAllByOrderByStartDateDesc();
}
