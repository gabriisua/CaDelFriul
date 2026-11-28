package com.cadelfriul.backend.mobility.service;

import com.cadelfriul.backend.hospitality.entity.ReservationStatus;
import com.cadelfriul.backend.hospitality.entity.RoomReservation;
import com.cadelfriul.backend.hospitality.event.ReservationCancelledEvent;
import com.cadelfriul.backend.hospitality.repository.RoomReservationRepository;
import com.cadelfriul.backend.mobility.dto.BikeDtos.*;
import com.cadelfriul.backend.mobility.entity.*;
import com.cadelfriul.backend.mobility.repository.BikeMaintenanceRepository;
import com.cadelfriul.backend.mobility.repository.BikeRateRepository;
import com.cadelfriul.backend.mobility.repository.BikeRentalRepository;
import com.cadelfriul.backend.mobility.repository.BikeRepository;
import org.springframework.context.event.EventListener;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;

/**
 * Noleggi a giornata per gli ospiti. Regole:
 * - solo con una prenotazione camera CONFERMATA dello stesso ospite, e solo nei giorni del soggiorno;
 * - disponibilità per tipologia e per giorno = bici in flotta (disponibili o in uso) meno noleggi attivi;
 * - noleggio e cauzione si pagano in struttura: il backoffice registra incasso e cauzione;
 * - alla riconsegna si inseriscono i km: oltre la soglia, o con un danno, la bici va in manutenzione da sola.
 */
@Service
@Transactional
public class BikeRentalService {

    static final EnumSet<BikeRentalStatus> ACTIVE = EnumSet.of(BikeRentalStatus.BOOKED, BikeRentalStatus.PICKED_UP);
    private static final int MAX_DAYS_AHEAD = 365;

    private final BikeRentalRepository rentals;
    private final BikeRepository bikes;
    private final BikeRateRepository rates;
    private final BikeMaintenanceRepository logs;
    private final RoomReservationRepository reservations;

    public BikeRentalService(BikeRentalRepository rentals, BikeRepository bikes, BikeRateRepository rates,
                             BikeMaintenanceRepository logs, RoomReservationRepository reservations) {
        this.rentals = rentals;
        this.bikes = bikes;
        this.rates = rates;
        this.logs = logs;
        this.reservations = reservations;
    }

    // ---------------------------------------------------------------- disponibilità
    @Transactional(readOnly = true)
    public AvailabilityResponse availability(BikeType type, LocalDate from, LocalDate to) {
        if (to.isBefore(from)) throw bad("La data finale è prima di quella iniziale.");
        if (ChronoUnit.DAYS.between(from, to) > 92) throw bad("Intervallo troppo lungo (massimo 3 mesi).");
        long fleet = bikes.countByTypeAndStatusIn(type, BikeFleetService.FLEET);
        List<BikeRental> active = rentals.findActiveOverlapping(type, from, to, ACTIVE);
        List<DayAvailability> days = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            final LocalDate day = d;
            long used = active.stream().filter(r -> !r.getStartDate().isAfter(day) && !r.getEndDate().isBefore(day)).count();
            days.add(new DayAvailability(day, Math.max(0, fleet - used)));
        }
        return new AvailabilityResponse(type, fleet, days);
    }

    // ---------------------------------------------------------------- ospite
    public List<RentalResponse> book(String userId, RentalRequest req) {
        LocalDate today = LocalDate.now();
        int quantity = req.quantity() == null ? 1 : req.quantity();
        if (req.endDate().isBefore(req.startDate())) throw bad("L'ultimo giorno è prima del primo.");
        if (req.startDate().isBefore(today)) throw bad("Non si può noleggiare per giorni passati.");
        if (req.startDate().isAfter(today.plusDays(MAX_DAYS_AHEAD))) throw bad("Data troppo lontana.");

        RoomReservation stay = reservations.findById(req.reservationId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Soggiorno non trovato."));
        if (!stay.getUserId().equalsIgnoreCase(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Il soggiorno non è tuo.");
        }
        if (stay.getStatus() != ReservationStatus.CONFIRMED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Le bici si noleggiano solo con un soggiorno confermato.");
        }
        if (req.startDate().isBefore(stay.getCheckInDate()) || req.endDate().isAfter(stay.getCheckOutDate())) {
            throw bad("Le bici si noleggiano solo nei giorni del soggiorno (" + stay.getCheckInDate() + " – " + stay.getCheckOutDate() + ").");
        }

        // Blocco la tipologia: due ospiti non possono prendere l'ultima bici nello stesso istante
        BikeRate rate = rates.findByTypeForUpdate(req.type())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Tipologia di bici non disponibile."));
        long minAvailable = availability(req.type(), req.startDate(), req.endDate()).days().stream()
                .mapToLong(DayAvailability::available).min().orElse(0);
        if (minAvailable < quantity) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, minAvailable == 0
                    ? "Nessuna bici di questo tipo libera in tutti i giorni scelti."
                    : "Ne restano solo " + minAvailable + " libere in tutti i giorni scelti.");
        }

        List<RentalResponse> out = new ArrayList<>();
        for (int i = 0; i < quantity; i++) {
            BikeRental r = new BikeRental();
            r.setReservation(stay);
            r.setUserId(stay.getUserId());
            r.setType(req.type());
            r.setStartDate(req.startDate());
            r.setEndDate(req.endDate());
            r.setPricePerDay(rate.getPricePerDay());
            r.setTotalPrice(rate.getPricePerDay().multiply(BigDecimal.valueOf(r.getDays())));
            r.setDepositAmount(rate.getDepositAmount());
            rentals.save(r);
            out.add(RentalResponse.of(r));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public List<RentalResponse> mine(String userId) {
        return rentals.findByUserIdOrderByStartDateDesc(userId).stream().map(RentalResponse::of).toList();
    }

    /** L'ospite può annullare fino al giorno prima dell'inizio. */
    public RentalResponse cancelByGuest(String userId, UUID id) {
        BikeRental r = get(id);
        if (!r.getUserId().equalsIgnoreCase(userId)) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Il noleggio non è tuo.");
        if (r.getStatus() != BikeRentalStatus.BOOKED) throw conflict("Il noleggio non è più annullabile.");
        if (!r.getStartDate().isAfter(LocalDate.now())) throw conflict("Il noleggio inizia oggi: per annullarlo rivolgiti alla reception.");
        r.setStatus(BikeRentalStatus.CANCELLED);
        return RentalResponse.of(r);
    }

    // ---------------------------------------------------------------- backoffice
    @Transactional(readOnly = true)
    public List<RentalResponse> list(LocalDate from) {
        List<BikeRental> list = from != null ? rentals.findFrom(from) : rentals.findAllByOrderByStartDateDesc();
        return list.stream().map(RentalResponse::of).toList();
    }

    public RentalResponse cancelByStaff(UUID id) {
        BikeRental r = get(id);
        if (r.getStatus() != BikeRentalStatus.BOOKED) throw conflict("Si possono annullare solo i noleggi non ancora consegnati.");
        r.setStatus(BikeRentalStatus.CANCELLED);
        return RentalResponse.of(r);
    }

    /** Consegna: si assegna la bici fisica e si registra cosa è stato incassato. */
    public RentalResponse pickup(UUID id, PickupRequest req) {
        BikeRental r = get(id);
        if (r.getStatus() != BikeRentalStatus.BOOKED) throw conflict("Il noleggio non è in attesa di consegna.");
        if (r.getEndDate().isBefore(LocalDate.now())) throw conflict("Il periodo di noleggio è già finito.");
        if (r.getStartDate().isAfter(LocalDate.now())) throw conflict("Il noleggio inizia il " + r.getStartDate() + ": la bici si consegna da quel giorno.");
        Bike bike = bikes.findById(req.bikeId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bici non trovata"));
        if (bike.getType() != r.getType()) throw conflict("La bici scelta non è del tipo prenotato.");
        if (bike.getStatus() != BikeStatus.AVAILABLE) throw conflict("La bici " + bike.getLabel() + " non è disponibile in rimessa.");

        bike.setStatus(BikeStatus.IN_USE);
        r.setBike(bike);
        r.setPaid(req.paid());
        r.setDepositStatus(req.depositReceived() ? DepositStatus.HELD : DepositStatus.NOT_RECEIVED);
        r.setPickedUpAt(LocalDateTime.now());
        r.setStatus(BikeRentalStatus.PICKED_UP);
        return RentalResponse.of(r);
    }

    /** Riconsegna: km percorsi, eventuale danno, esito della cauzione. Può mandare la bici in manutenzione. */
    public RentalResponse giveBack(UUID id, ReturnRequest req, String staffEmail) {
        BikeRental r = get(id);
        if (r.getStatus() != BikeRentalStatus.PICKED_UP) throw conflict("La bici non risulta consegnata.");
        Bike bike = r.getBike();

        if (r.getDepositStatus() == DepositStatus.HELD) {
            if (req.depositOutcome() == DepositStatus.RETAINED) {
                BigDecimal kept = req.depositRetained();
                if (kept == null || kept.signum() <= 0) throw bad("Indica quanto della cauzione viene trattenuto.");
                if (kept.compareTo(r.getDepositAmount()) > 0) throw bad("Non si può trattenere più della cauzione versata.");
                r.setDepositRetained(kept);
                r.setDepositStatus(DepositStatus.RETAINED);
            } else if (req.depositOutcome() == DepositStatus.RETURNED) {
                r.setDepositStatus(DepositStatus.RETURNED);
            } else {
                throw bad("Indica se la cauzione è restituita o trattenuta.");
            }
        }

        long daysUsed = Math.max(1, ChronoUnit.DAYS.between(r.getPickedUpAt().toLocalDate(), LocalDate.now()) + 1);
        bike.setTotalKm(bike.getTotalKm() + req.kmDriven());
        bike.setKmSinceService(bike.getKmSinceService() + req.kmDriven());
        bike.setDaysSinceService(bike.getDaysSinceService() + (int) daysUsed);

        String notes = req.notes() == null || req.notes().isBlank() ? null : req.notes().trim();
        if (req.damaged()) {
            bike.setStatus(BikeStatus.MAINTENANCE);
            logs.save(new BikeMaintenance(bike, MaintenanceType.DAMAGE,
                    "Danno alla riconsegna" + (notes != null ? ": " + notes : ""), null, staffEmail));
        } else if (bike.isServiceDue()) {
            bike.setStatus(BikeStatus.MAINTENANCE);
            logs.save(new BikeMaintenance(bike, MaintenanceType.OUT_OF_SERVICE,
                    "Manutenzione programmata automatica: " + bike.getKmSinceService() + " km e "
                            + bike.getDaysSinceService() + " giorni dall'ultimo intervento", null, "sistema"));
        } else {
            bike.setStatus(BikeStatus.AVAILABLE);
        }

        r.setKmDriven(req.kmDriven());
        r.setReturnNotes(notes);
        r.setPaid(r.isPaid() || req.paid());
        r.setReturnedAt(LocalDateTime.now());
        r.setStatus(BikeRentalStatus.RETURNED);
        return RentalResponse.of(r);
    }

    /** Soggiorno annullato: i noleggi non ancora consegnati vengono annullati. */
    @EventListener
    public void onReservationCancelled(ReservationCancelledEvent event) {
        rentals.findByReservation_IdAndStatus(event.reservationId(), BikeRentalStatus.BOOKED)
                .forEach(r -> r.setStatus(BikeRentalStatus.CANCELLED));
    }

    private BikeRental get(UUID id) {
        return rentals.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Noleggio non trovato"));
    }

    private static ResponseStatusException bad(String msg) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, msg);
    }

    private static ResponseStatusException conflict(String msg) {
        return new ResponseStatusException(HttpStatus.CONFLICT, msg);
    }
}
