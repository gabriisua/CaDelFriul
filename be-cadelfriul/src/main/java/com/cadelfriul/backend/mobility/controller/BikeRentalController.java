package com.cadelfriul.backend.mobility.controller;

import com.cadelfriul.backend.mobility.dto.BikeDtos.RentalRequest;
import com.cadelfriul.backend.mobility.dto.BikeDtos.RentalResponse;
import com.cadelfriul.backend.mobility.service.BikeRentalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/bike-rentals")
@Tag(name = "Noleggio bici (ospite)", description = "Prenotazione di bici a giornata durante il soggiorno")
public class BikeRentalController {

    private final BikeRentalService rentals;

    public BikeRentalController(BikeRentalService rentals) {
        this.rentals = rentals;
    }

    private static String me() {
        return SecurityContextHolder.getContext().getAuthentication().getName();
    }

    @PostMapping
    @Operation(summary = "Prenota una o più bici per alcuni giorni del proprio soggiorno (pagamento in struttura)")
    public ResponseEntity<List<RentalResponse>> book(@Valid @RequestBody RentalRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(rentals.book(me(), request));
    }

    @GetMapping("/me")
    @Operation(summary = "I miei noleggi")
    public ResponseEntity<List<RentalResponse>> mine() {
        return ResponseEntity.ok(rentals.mine(me()));
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Annulla un mio noleggio (fino al giorno prima)")
    public ResponseEntity<RentalResponse> cancel(@PathVariable UUID id) {
        return ResponseEntity.ok(rentals.cancelByGuest(me(), id));
    }
}
