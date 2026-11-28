package com.cadelfriul.backend.mobility.service;

import com.cadelfriul.backend.mobility.dto.BikeDtos.*;
import com.cadelfriul.backend.mobility.entity.*;
import com.cadelfriul.backend.mobility.repository.BikeMaintenanceRepository;
import com.cadelfriul.backend.mobility.repository.BikeRateRepository;
import com.cadelfriul.backend.mobility.repository.BikeRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;

/** Tariffe, flotta e manutenzione delle bici. */
@Service
@Transactional
public class BikeFleetService {

    /** Stati che contano come flotta noleggiabile (le bici in uso torneranno; quelle in manutenzione no) */
    public static final EnumSet<BikeStatus> FLEET = EnumSet.of(BikeStatus.AVAILABLE, BikeStatus.IN_USE);

    private final BikeRepository bikes;
    private final BikeRateRepository rates;
    private final BikeMaintenanceRepository logs;

    public BikeFleetService(BikeRepository bikes, BikeRateRepository rates, BikeMaintenanceRepository logs) {
        this.bikes = bikes;
        this.rates = rates;
        this.logs = logs;
    }

    // ---------------------------------------------------------------- tariffe
    @Transactional(readOnly = true)
    public List<BikeRateResponse> listRates() {
        return Arrays.stream(BikeType.values())
                .map(t -> rates.findById(t).orElse(null))
                .filter(r -> r != null)
                .map(r -> BikeRateResponse.of(r, bikes.countByTypeAndStatusIn(r.getType(), FLEET)))
                .toList();
    }

    public BikeRateResponse updateRate(BikeType type, BikeRateRequest req) {
        BikeRate rate = rates.findById(type).orElseGet(() -> new BikeRate(type, req.displayName(), null, req.pricePerDay(), req.depositAmount(), null));
        rate.setDisplayName(req.displayName());
        rate.setDescription(req.description());
        rate.setPricePerDay(req.pricePerDay());
        rate.setDepositAmount(req.depositAmount());
        rate.setImageUrl(req.imageUrl());
        rates.save(rate);
        return BikeRateResponse.of(rate, bikes.countByTypeAndStatusIn(type, FLEET));
    }

    // ---------------------------------------------------------------- flotta
    @Transactional(readOnly = true)
    public List<BikeResponse> listBikes() {
        return bikes.findAllByOrderByTypeAscLabelAsc().stream().map(BikeResponse::of).toList();
    }

    public BikeResponse createBike(BikeRequest req) {
        if (bikes.existsByFrameNumberIgnoreCase(req.frameNumber().trim())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esiste già una bici con questo numero di telaio.");
        }
        Bike b = new Bike();
        apply(b, req);
        if (req.totalKm() != null) b.setTotalKm(req.totalKm());
        b.setLastServiceDate(LocalDate.now());
        bikes.save(b);
        return BikeResponse.of(b);
    }

    public BikeResponse updateBike(UUID id, BikeRequest req) {
        Bike b = get(id);
        if (bikes.existsByFrameNumberIgnoreCaseAndIdNot(req.frameNumber().trim(), id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esiste già una bici con questo numero di telaio.");
        }
        if (b.getStatus() == BikeStatus.IN_USE && b.getType() != req.type()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La bici è in uso: non si può cambiarne il tipo ora.");
        }
        apply(b, req);
        return BikeResponse.of(b);
    }

    private void apply(Bike b, BikeRequest req) {
        b.setFrameNumber(req.frameNumber().trim());
        b.setLabel(req.label().trim());
        b.setType(req.type());
        b.setSize(req.size());
        if (req.serviceIntervalKm() != null) b.setServiceIntervalKm(req.serviceIntervalKm());
        if (req.serviceIntervalDays() != null) b.setServiceIntervalDays(req.serviceIntervalDays());
        b.setNotes(req.notes());
    }

    // ---------------------------------------------------------------- manutenzione
    public BikeResponse maintenance(UUID id, MaintenanceRequest req, String adminEmail) {
        Bike b = get(id);
        String note = req.description() == null || req.description().isBlank() ? null : req.description().trim();
        switch (req.action()) {
            case OUT_OF_SERVICE -> {
                requireNotInUse(b);
                if (b.getStatus() == BikeStatus.RETIRED) throw conflict("La bici è dismessa.");
                b.setStatus(BikeStatus.MAINTENANCE);
                logs.save(new BikeMaintenance(b, MaintenanceType.OUT_OF_SERVICE, note != null ? note : "Messa fuori servizio", req.cost(), adminEmail));
            }
            case COMPLETE -> {
                if (b.getStatus() != BikeStatus.MAINTENANCE) throw conflict("La bici non è in manutenzione.");
                b.setStatus(BikeStatus.AVAILABLE);
                b.setKmSinceService(0);
                b.setDaysSinceService(0);
                b.setLastServiceDate(LocalDate.now());
                logs.save(new BikeMaintenance(b, MaintenanceType.SERVICE_COMPLETED, note != null ? note : "Manutenzione completata", req.cost(), adminEmail));
            }
            case RETIRE -> {
                requireNotInUse(b);
                b.setStatus(BikeStatus.RETIRED);
                logs.save(new BikeMaintenance(b, MaintenanceType.RETIRED, note != null ? note : "Bici dismessa", req.cost(), adminEmail));
            }
            case NOTE -> {
                if (note == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Scrivi la nota.");
                logs.save(new BikeMaintenance(b, MaintenanceType.NOTE, note, req.cost(), adminEmail));
            }
        }
        return BikeResponse.of(b);
    }

    @Transactional(readOnly = true)
    public List<MaintenanceResponse> logs(UUID bikeId) {
        get(bikeId);
        return logs.findByBike_IdOrderByCreatedAtDesc(bikeId).stream().map(MaintenanceResponse::of).toList();
    }

    Bike get(UUID id) {
        return bikes.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bici non trovata"));
    }

    private void requireNotInUse(Bike b) {
        if (b.getStatus() == BikeStatus.IN_USE) throw conflict("La bici è in uso da un ospite: registra prima la riconsegna.");
    }

    private static ResponseStatusException conflict(String msg) {
        return new ResponseStatusException(HttpStatus.CONFLICT, msg);
    }
}
