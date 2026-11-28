package com.cadelfriul.backend.mobility.entity;

/** Cauzione versata in struttura al ritiro della bici. */
public enum DepositStatus {
    NOT_RECEIVED,
    HELD,
    RETURNED,
    /** Trattenuta, in tutto o in parte, per guasti o danni */
    RETAINED
}
