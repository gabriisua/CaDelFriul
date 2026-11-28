package com.cadelfriul.backend.mobility.controller;

import com.cadelfriul.backend.mobility.dto.BikeDtos.*;
import com.cadelfriul.backend.mobility.entity.BikeType;
import com.cadelfriul.backend.mobility.service.BikeFleetService;
import com.cadelfriul.backend.mobility.service.BikeRentalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Backoffice bici. Consegne, riconsegne e manutenzione sono lavoro di banco: aperte anche alla reception.
 * Tariffe e anagrafica della flotta restano all'amministratore.
 */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAnyRole('SUPER_ADMIN', 'RECEPTIONIST')")
@Tag(name = "Bici (backoffice)", description = "Flotta, tariffe, noleggi e manutenzione")
public class AdminBikeController {

    private final BikeFleetService fleet;
    private final BikeRentalService rentals;

    public AdminBikeController(BikeFleetService fleet, BikeRentalService rentals) {
        this.fleet = fleet;
        this.rentals = rentals;
    }

    private static String me() {
        return SecurityContextHolder.getContext().getAuthentication().getName();
    }

    // ---------------------------------------------------------------- noleggi
    @GetMapping("/bike-rentals")
    @Operation(summary = "Noleggi; con from= solo quelli che finiscono da quella data in poi")
    public ResponseEntity<List<RentalResponse>> list(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from) {
        return ResponseEntity.ok(rentals.list(from));
    }

    @PostMapping("/bike-rentals/{id}/pickup")
    @Operation(summary = "Consegna: assegna la bici e registra incasso e cauzione")
    public ResponseEntity<RentalResponse> pickup(@PathVariable UUID id, @Valid @RequestBody PickupRequest req) {
        return ResponseEntity.ok(rentals.pickup(id, req));
    }

    @PostMapping("/bike-rentals/{id}/return")
    @Operation(summary = "Riconsegna: km, danni, esito cauzione")
    public ResponseEntity<RentalResponse> giveBack(@PathVariable UUID id, @Valid @RequestBody ReturnRequest req) {
        return ResponseEntity.ok(rentals.giveBack(id, req, me()));
    }

    @PostMapping("/bike-rentals/{id}/cancel")
    @Operation(summary = "Annulla un noleggio non ancora consegnato")
    public ResponseEntity<RentalResponse> cancel(@PathVariable UUID id) {
        return ResponseEntity.ok(rentals.cancelByStaff(id));
    }

    // ---------------------------------------------------------------- flotta
    @GetMapping("/bikes")
    public ResponseEntity<List<BikeResponse>> bikes() {
        return ResponseEntity.ok(fleet.listBikes());
    }

    @PostMapping("/bikes")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<BikeResponse> create(@Valid @RequestBody BikeRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(fleet.createBike(req));
    }

    @PutMapping("/bikes/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<BikeResponse> update(@PathVariable UUID id, @Valid @RequestBody BikeRequest req) {
        return ResponseEntity.ok(fleet.updateBike(id, req));
    }

    @PostMapping("/bikes/{id}/maintenance")
    @Operation(summary = "Fuori servizio, manutenzione completata, dismissione o nota")
    public ResponseEntity<BikeResponse> maintenance(@PathVariable UUID id, @Valid @RequestBody MaintenanceRequest req) {
        return ResponseEntity.ok(fleet.maintenance(id, req, me()));
    }

    @GetMapping("/bikes/{id}/maintenance")
    public ResponseEntity<List<MaintenanceResponse>> logs(@PathVariable UUID id) {
        return ResponseEntity.ok(fleet.logs(id));
    }

    // ---------------------------------------------------------------- tariffe
    @PutMapping("/bike-rates/{type}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<BikeRateResponse> updateRate(@PathVariable BikeType type, @Valid @RequestBody BikeRateRequest req) {
        return ResponseEntity.ok(fleet.updateRate(type, req));
    }
}
