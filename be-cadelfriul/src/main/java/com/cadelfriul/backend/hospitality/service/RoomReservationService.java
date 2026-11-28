package com.cadelfriul.backend.hospitality.service;

import com.cadelfriul.backend.core.exception.RoomNotAvailableException;
import com.cadelfriul.backend.hospitality.dto.RoomReservationRequestDTO;
import com.cadelfriul.backend.hospitality.dto.RoomReservationResponseDTO;
import com.cadelfriul.backend.hospitality.entity.ReservationStatus;
import com.cadelfriul.backend.hospitality.entity.Room;
import com.cadelfriul.backend.hospitality.entity.RoomReservation;
import com.cadelfriul.backend.hospitality.repository.RoomReservationRepository;
import com.cadelfriul.backend.hospitality.repository.RoomRepository;
import com.cadelfriul.backend.hospitality.event.ReservationCancelledEvent;
import com.cadelfriul.backend.ecommerce.service.StripePaymentService;
import com.stripe.exception.StripeException;
import org.springframework.context.ApplicationEventPublisher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;
import java.util.UUID;

@Service
@Transactional
public class RoomReservationService {

    private static final Logger log = LoggerFactory.getLogger(RoomReservationService.class);

    private static final int EXPIRED_PENDING_THRESHOLD_MINUTES = 30;

    private final RoomReservationRepository roomReservationRepository;
    private final RoomRepository roomRepository;
    private final StripePaymentService stripePaymentService;
    private final ApplicationEventPublisher events;

    public RoomReservationService(RoomReservationRepository roomReservationRepository, RoomRepository roomRepository,
                                  StripePaymentService stripePaymentService, ApplicationEventPublisher events) {
        this.roomReservationRepository = roomReservationRepository;
        this.roomRepository = roomRepository;
        this.stripePaymentService = stripePaymentService;
        this.events = events;
    }

    /** Esito della conferma dopo il pagamento. */
    public enum ConfirmOutcome { CONFIRMED, CONFLICT_REFUNDED, CONFLICT_REFUND_FAILED, NOT_FOUND }

    private LocalDateTime pendingSince() {
        return LocalDateTime.now().minusMinutes(EXPIRED_PENDING_THRESHOLD_MINUTES);
    }

    public RoomReservationResponseDTO createReservation(RoomReservationRequestDTO request, String userId) {
        if (!request.getCheckOutDate().isAfter(request.getCheckInDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Check-out date must be after check-in date");
        }

        // Blocco la camera: due richieste contemporanee sulle stesse date vengono serializzate
        Room room = roomRepository.findByIdForUpdate(request.getRoomId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Room not found with id: " + request.getRoomId()));

        List<RoomReservation> overlaps = roomReservationRepository.findBlockingReservations(
                room.getId(),
                request.getCheckInDate(),
                request.getCheckOutDate(),
                pendingSince(),
                new UUID(0L, 0L)
        );

        if (!overlaps.isEmpty()) {
            throw new RoomNotAvailableException("Room is not available for the selected dates");
        }

        if (room.isArchived()) {
            throw new RoomNotAvailableException("Room is not available for the selected dates");
        }

        long nights = ChronoUnit.DAYS.between(request.getCheckInDate(), request.getCheckOutDate());
        BigDecimal totalPrice = room.getPricePerNight().multiply(BigDecimal.valueOf(nights));

        RoomReservation reservation = new RoomReservation();
        reservation.setRoom(room);
        reservation.setUserId(userId);
        reservation.setCheckInDate(request.getCheckInDate());
        reservation.setCheckOutDate(request.getCheckOutDate());
        reservation.setTotalPrice(totalPrice);
        reservation.setUpdatedAt(LocalDateTime.now());

        roomReservationRepository.save(reservation);
        return new RoomReservationResponseDTO(reservation);
    }

    @Transactional(readOnly = true)
    public List<LocalDate> getBookedDates(UUID roomId) {
        return expandBookedDates(roomReservationRepository.findByRoom_IdAndStatus(roomId, ReservationStatus.CONFIRMED));
    }

    /**
     * Expands each reservation's [checkInDate, checkOutDate) range into its individual dates
     * (check-in inclusive, check-out exclusive), de-duplicated and sorted ascending.
     * Does not touch reservation.getRoom() — it is LAZY; the query already filtered by room.id.
     */
    static List<LocalDate> expandBookedDates(List<RoomReservation> reservations) {
        TreeSet<LocalDate> bookedDates = new TreeSet<>();
        for (RoomReservation reservation : reservations) {
            LocalDate date = reservation.getCheckInDate();
            LocalDate checkOutDate = reservation.getCheckOutDate();
            long nights = ChronoUnit.DAYS.between(date, checkOutDate);
            for (long i = 0; i < nights; i++) {
                bookedDates.add(date.plusDays(i));
            }
        }
        return new ArrayList<>(bookedDates);
    }

    @Transactional(readOnly = true)
    public List<RoomReservationResponseDTO> getReservationsForUser(String userId) {
        return roomReservationRepository.findByUserId(userId)
                .stream()
                .map(RoomReservationResponseDTO::new)
                .toList();
    }

    @Transactional(readOnly = true)
    public Page<RoomReservationResponseDTO> getAllReservations(Pageable pageable) {
        return roomReservationRepository.findAll(applyDefaultSortIfUnsorted(pageable)).map(RoomReservationResponseDTO::new);
    }

    /**
     * Applies a default createdAt DESC (newest-first) sort when the client sent no explicit
     * sort; an explicitly supplied sort is passed through untouched. Page number and size are
     * preserved (Pageable.withSort is not part of the Pageable contract in Spring Data Commons
     * 4.1.0, so a fresh PageRequest with the same page/size is built instead).
     */
    static Pageable applyDefaultSortIfUnsorted(Pageable pageable) {
        return pageable.getSort().isUnsorted()
                ? PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), Sort.by(Sort.Direction.DESC, "createdAt"))
                : pageable;
    }

    public RoomReservationResponseDTO updateReservationStatus(UUID id, ReservationStatus status) {
        RoomReservation reservation = roomReservationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Reservation not found with id: " + id));

        if (status == ReservationStatus.CONFIRMED && reservation.getStatus() != ReservationStatus.CONFIRMED) {
            roomRepository.findByIdForUpdate(reservation.getRoom().getId());
            boolean taken = !roomReservationRepository.findBlockingReservations(
                    reservation.getRoom().getId(), reservation.getCheckInDate(), reservation.getCheckOutDate(),
                    pendingSince(), reservation.getId()).isEmpty();
            if (taken) {
                throw new RoomNotAvailableException("La camera è già occupata in queste date: non si può confermare.");
            }
        }

        boolean cancelling = status == ReservationStatus.CANCELLED && reservation.getStatus() != ReservationStatus.CANCELLED;
        reservation.setStatus(status);
        reservation.setUpdatedAt(LocalDateTime.now());
        roomReservationRepository.save(reservation);
        if (cancelling) events.publishEvent(new ReservationCancelledEvent(reservation.getId()));
        return new RoomReservationResponseDTO(reservation);
    }

    public void attachCheckoutSession(UUID reservationId, String sessionId) {
        roomReservationRepository.findById(reservationId).ifPresent(r -> {
            r.setStripeSessionId(sessionId);
            roomReservationRepository.save(r);
        });
    }

    /**
     * Rimborso totale su Stripe dal backoffice. La prenotazione viene anche annullata
     * (libera la camera). Errore 409 se non c'è un pagamento online o se è già rimborsata.
     */
    public RoomReservationResponseDTO refundReservation(UUID id) {
        RoomReservation reservation = roomReservationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Prenotazione non trovata"));
        if (reservation.getRefundedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La prenotazione è già stata rimborsata.");
        }
        if (reservation.getStripePaymentIntentId() == null && reservation.getStripeSessionId() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Nessun pagamento online collegato: il rimborso va gestito a mano.");
        }
        try {
            stripePaymentService.refund(reservation.getStripePaymentIntentId(), reservation.getStripeSessionId());
        } catch (StripeException | IllegalStateException e) {
            log.warn("Rimborso della prenotazione {} non riuscito: {}", id, e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Stripe ha rifiutato il rimborso: " + e.getMessage());
        }
        boolean cancelling = reservation.getStatus() != ReservationStatus.CANCELLED;
        reservation.setRefundedAt(LocalDateTime.now());
        reservation.setStatus(ReservationStatus.CANCELLED);
        reservation.setUpdatedAt(LocalDateTime.now());
        roomReservationRepository.save(reservation);
        if (cancelling) events.publishEvent(new ReservationCancelledEvent(reservation.getId()));
        return new RoomReservationResponseDTO(reservation);
    }

    public boolean cancelReservation(UUID reservationId) {
        return roomReservationRepository.findById(reservationId)
                .map(reservation -> {
                    if (reservation.getStatus() != ReservationStatus.CANCELLED) {
                        events.publishEvent(new ReservationCancelledEvent(reservation.getId()));
                    }
                    reservation.setStatus(ReservationStatus.CANCELLED);
                    reservation.setUpdatedAt(LocalDateTime.now());
                    roomReservationRepository.save(reservation);
                    return true;
                })
                .orElse(false);
    }

    /** Compatibilità: conferma senza PaymentIntent noto. */
    public boolean confirmReservationIfAvailable(UUID reservationId) {
        return confirmAfterPayment(reservationId, null) != ConfirmOutcome.NOT_FOUND;
    }

    /**
     * Chiamata dal webhook a pagamento riuscito. Se nel frattempo le date sono state confermate
     * a un altro ospite, la prenotazione viene annullata e il pagamento rimborsato subito
     * (prima il cliente pagava e restava senza camera e senza rimborso).
     */
    public ConfirmOutcome confirmAfterPayment(UUID reservationId, String paymentIntentId) {
        RoomReservation reservation = roomReservationRepository.findById(reservationId).orElse(null);
        if (reservation == null) return ConfirmOutcome.NOT_FOUND;

        if (paymentIntentId != null) reservation.setStripePaymentIntentId(paymentIntentId);
        roomRepository.findByIdForUpdate(reservation.getRoom().getId());
        List<RoomReservation> confirmedOverlaps = roomReservationRepository.findOverlappingReservations(
                reservation.getRoom().getId(), reservation.getCheckInDate(), reservation.getCheckOutDate())
                .stream().filter(r -> !r.getId().equals(reservationId)).toList();

        reservation.setUpdatedAt(LocalDateTime.now());
        if (confirmedOverlaps.isEmpty()) {
            reservation.setStatus(ReservationStatus.CONFIRMED);
            roomReservationRepository.save(reservation);
            return ConfirmOutcome.CONFIRMED;
        }

        reservation.setStatus(ReservationStatus.CANCELLED);
        ConfirmOutcome outcome;
        try {
            stripePaymentService.refund(reservation.getStripePaymentIntentId(), reservation.getStripeSessionId());
            reservation.setRefundedAt(LocalDateTime.now());
            outcome = ConfirmOutcome.CONFLICT_REFUNDED;
            log.warn("Prenotazione {} pagata su date già occupate: annullata e rimborsata", reservationId);
        } catch (StripeException | IllegalStateException e) {
            outcome = ConfirmOutcome.CONFLICT_REFUND_FAILED;
            log.error("Prenotazione {} pagata su date occupate: RIMBORSO NON RIUSCITO ({}). Va rimborsata a mano.", reservationId, e.getMessage());
        }
        roomReservationRepository.save(reservation);
        return outcome;
    }

    public int cancelExpiredPendingReservations() {
        LocalDateTime threshold = LocalDateTime.now().minusMinutes(EXPIRED_PENDING_THRESHOLD_MINUTES);
        List<RoomReservation> expired = roomReservationRepository
                .findByStatusAndCreatedAtBefore(ReservationStatus.PENDING, threshold);
        int count = 0;
        for (RoomReservation reservation : expired) {
            expireReservation(reservation);
            events.publishEvent(new ReservationCancelledEvent(reservation.getId()));
            roomReservationRepository.save(reservation);
            count++;
        }
        log.info("Automatically cancelled {} expired PENDING reservation(s)", count);
        return count;
    }

    static void expireReservation(RoomReservation reservation) {
        reservation.setStatus(ReservationStatus.CANCELLED);
        reservation.setUpdatedAt(LocalDateTime.now());
    }
}
