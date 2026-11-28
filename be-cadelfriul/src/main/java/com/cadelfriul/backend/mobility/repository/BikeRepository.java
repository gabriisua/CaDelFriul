package com.cadelfriul.backend.mobility.repository;

import com.cadelfriul.backend.mobility.entity.Bike;
import com.cadelfriul.backend.mobility.entity.BikeStatus;
import com.cadelfriul.backend.mobility.entity.BikeType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface BikeRepository extends JpaRepository<Bike, UUID> {
    List<Bike> findAllByOrderByTypeAscLabelAsc();
    long countByTypeAndStatusIn(BikeType type, Collection<BikeStatus> statuses);
    boolean existsByFrameNumberIgnoreCase(String frameNumber);
    boolean existsByFrameNumberIgnoreCaseAndIdNot(String frameNumber, UUID id);
}
