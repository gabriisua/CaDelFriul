package com.cadelfriul.backend.mobility.entity;

public enum MaintenanceType {
    /** Messa fuori servizio (manuale o automatica per soglia km/giorni) */
    OUT_OF_SERVICE,
    /** Danno segnalato alla riconsegna */
    DAMAGE,
    /** Intervento completato: bici di nuovo disponibile, contatori azzerati */
    SERVICE_COMPLETED,
    RETIRED,
    NOTE
}
