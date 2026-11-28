package com.cadelfriul.backend.mobility.repository;

import com.cadelfriul.backend.mobility.entity.BikeRate;
import com.cadelfriul.backend.mobility.entity.BikeType;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface BikeRateRepository extends JpaRepository<BikeRate, BikeType> {

    /** Blocca la tariffa della tipologia: serializza le prenotazioni concorrenti dello stesso tipo. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM BikeRate r WHERE r.type = :type")
    Optional<BikeRate> findByTypeForUpdate(@Param("type") BikeType type);
}
