package com.cadelfriul.backend.ecommerce.scheduler;

import com.cadelfriul.backend.ecommerce.service.OrderService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Ogni ora annulla gli ordini non pagati da più di 24 ore e rimette i pezzi a magazzino. */
@Component
public class UnpaidOrderCleanupScheduler {

    private static final Logger log = LoggerFactory.getLogger(UnpaidOrderCleanupScheduler.class);
    private final OrderService orderService;

    public UnpaidOrderCleanupScheduler(OrderService orderService) {
        this.orderService = orderService;
    }

    @Scheduled(fixedRate = 3_600_000, initialDelay = 60_000)
    public void cleanup() {
        int n = orderService.cancelStaleUnpaidOrders();
        if (n > 0) log.info("Annullati {} ordini non pagati da oltre 24 ore (stock ripristinato)", n);
    }
}
