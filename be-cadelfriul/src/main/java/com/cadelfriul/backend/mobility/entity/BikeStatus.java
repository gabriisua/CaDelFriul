package com.cadelfriul.backend.mobility.entity;

public enum BikeStatus {
    /** In rimessa, noleggiabile */
    AVAILABLE,
    /** Consegnata a un ospite */
    IN_USE,
    /** Fuori servizio finché un amministratore non la rimette disponibile */
    MAINTENANCE,
    /** Dismessa: non conta più nella flotta */
    RETIRED
}
