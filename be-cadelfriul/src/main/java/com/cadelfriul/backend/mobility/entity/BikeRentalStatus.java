package com.cadelfriul.backend.mobility.entity;

public enum BikeRentalStatus {
    /** Prenotato dall'ospite, bici non ancora consegnata */
    BOOKED,
    /** Bici consegnata */
    PICKED_UP,
    /** Bici riconsegnata, noleggio chiuso */
    RETURNED,
    CANCELLED
}
