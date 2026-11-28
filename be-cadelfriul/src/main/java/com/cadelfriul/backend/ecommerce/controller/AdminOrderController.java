package com.cadelfriul.backend.ecommerce.controller;

import com.cadelfriul.backend.ecommerce.dto.OrderResponse;
import com.cadelfriul.backend.ecommerce.dto.OrderStatusUpdateRequest;
import com.cadelfriul.backend.ecommerce.service.OrderService;
import com.cadelfriul.backend.ecommerce.service.StripePaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin/orders")
@PreAuthorize("hasRole('SUPER_ADMIN')")
@Tag(name = "Admin Orders", description = "Admin endpoints for managing all orders")
public class AdminOrderController {

    private final OrderService orderService;
    private final StripePaymentService stripePaymentService;

    public AdminOrderController(OrderService orderService, StripePaymentService stripePaymentService) {
        this.orderService = orderService;
        this.stripePaymentService = stripePaymentService;
    }

    @PostMapping("/{id}/refund")
    @Operation(summary = "Rimborso totale su Stripe", description = "Rimborsa l'ordine; se non ancora spedito lo annulla e rimette la merce a magazzino")
    public ResponseEntity<OrderResponse> refundOrder(@PathVariable UUID id) {
        return ResponseEntity.ok(orderService.refundOrder(id, stripePaymentService));
    }

    @GetMapping
    @Operation(summary = "List all orders", description = "Get all orders across all customers")
    public ResponseEntity<List<OrderResponse>> getAllOrders() {
        return ResponseEntity.ok(orderService.getAllOrders());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get order by ID", description = "Get detailed information about a specific order")
    public ResponseEntity<OrderResponse> getOrderById(@PathVariable UUID id) {
        return ResponseEntity.ok(orderService.getOrderById(id));
    }

    @PutMapping("/{id}/status")
    @Operation(summary = "Update order status", description = "Update the status of an order")
    public ResponseEntity<OrderResponse> updateOrderStatus(@PathVariable UUID id,
                                                           @Valid @RequestBody OrderStatusUpdateRequest request) {
        return ResponseEntity.ok(orderService.updateOrderStatus(id, request.status()));
    }
}
