package com.cadelfriul.backend.mobility.controller;

import com.cadelfriul.backend.mobility.dto.BikeDtos.AvailabilityResponse;
import com.cadelfriul.backend.mobility.dto.BikeDtos.BikeRateResponse;
import com.cadelfriul.backend.mobility.entity.BikeType;
import com.cadelfriul.backend.mobility.service.BikeFleetService;
import com.cadelfriul.backend.mobility.service.BikeRentalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/bikes")
@Tag(name = "Bici (pubblico)", description = "Tariffe e disponibilità delle bici a noleggio")
public class PublicBikeController {

    private final BikeFleetService fleet;
    private final BikeRentalService rentals;

    public PublicBikeController(BikeFleetService fleet, BikeRentalService rentals) {
        this.fleet = fleet;
        this.rentals = rentals;
    }

    @GetMapping("/rates")
    @Operation(summary = "Tipologie di bici con prezzo al giorno, cauzione e numero di bici in flotta")
    public ResponseEntity<List<BikeRateResponse>> rates() {
        return ResponseEntity.ok(fleet.listRates());
    }

    @GetMapping("/availability")
    @Operation(summary = "Bici libere per giorno di una tipologia (from e to inclusi)")
    public ResponseEntity<AvailabilityResponse> availability(
            @RequestParam BikeType type,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(rentals.availability(type, from, to));
    }
}
