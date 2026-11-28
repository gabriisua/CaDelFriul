package com.cadelfriul.backend.hospitality.event;

import java.util.UUID;

/** Pubblicato quando una prenotazione camera passa ad annullata: gli altri moduli (es. e-bike) liberano ciò che vi era collegato. */
public record ReservationCancelledEvent(UUID reservationId) {
}
