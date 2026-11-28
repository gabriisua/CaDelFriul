package com.cadelfriul.backend.mobility.repository;

import com.cadelfriul.backend.mobility.entity.BikeMaintenance;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BikeMaintenanceRepository extends JpaRepository<BikeMaintenance, UUID> {
    List<BikeMaintenance> findByBike_IdOrderByCreatedAtDesc(UUID bikeId);
}
