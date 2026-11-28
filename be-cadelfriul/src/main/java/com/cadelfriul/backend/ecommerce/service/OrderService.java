package com.cadelfriul.backend.ecommerce.service;

import com.cadelfriul.backend.core.user.entity.Address;
import com.cadelfriul.backend.core.user.entity.Customer;
import com.cadelfriul.backend.core.user.repository.AddressRepository;
import com.cadelfriul.backend.core.user.repository.CustomerRepository;
import com.cadelfriul.backend.ecommerce.dto.OrderItemRequest;
import com.cadelfriul.backend.ecommerce.dto.OrderItemResponse;
import com.cadelfriul.backend.ecommerce.dto.OrderRequest;
import com.cadelfriul.backend.ecommerce.dto.OrderResponse;
import com.cadelfriul.backend.ecommerce.entity.Order;
import com.cadelfriul.backend.ecommerce.entity.OrderItem;
import com.cadelfriul.backend.ecommerce.entity.OrderStatus;
import com.cadelfriul.backend.ecommerce.entity.Product;
import com.cadelfriul.backend.ecommerce.repository.OrderRepository;
import com.cadelfriul.backend.ecommerce.repository.ProductRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import com.cadelfriul.backend.ecommerce.entity.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class OrderService {

    private final OrderRepository orderRepository;
    private final CustomerRepository customerRepository;
    private final AddressRepository addressRepository;
    private final ProductRepository productRepository;

    public OrderService(OrderRepository orderRepository,
                        CustomerRepository customerRepository,
                        AddressRepository addressRepository,
                        ProductRepository productRepository) {
        this.orderRepository = orderRepository;
        this.customerRepository = customerRepository;
        this.addressRepository = addressRepository;
        this.productRepository = productRepository;
    }

    public OrderResponse createOrder(UUID customerId, OrderRequest request) {
        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new RuntimeException("Customer not found with id: " + customerId));

        Address shippingAddress = addressRepository.findByIdAndCustomerId(request.getShippingAddressId(), customerId)
                .orElseThrow(() -> new RuntimeException("Address not found with id: " + request.getShippingAddressId() + " for customer: " + customerId));

        Order order = new Order();
        order.setCustomer(customer);
        order.setShippingAddress(shippingAddress);

        Address billingAddress;
        if (request.getBillingAddressId() != null) {
            billingAddress = addressRepository.findByIdAndCustomerId(request.getBillingAddressId(), customerId)
                    .orElseThrow(() -> new RuntimeException("Address not found with id: " + request.getBillingAddressId() + " for customer: " + customerId));
        } else {
            billingAddress = shippingAddress;
        }
        order.setBillingAddress(billingAddress);

        BigDecimal subtotal = BigDecimal.ZERO;

        for (OrderItemRequest itemRequest : request.getItems()) {
            Product product = productRepository.findByIdForUpdate(itemRequest.getProductId())
                    .orElseThrow(() -> new RuntimeException("Product not found with id: " + itemRequest.getProductId()));

            if (!product.isAvailable()) {
                throw new RuntimeException("Product '" + product.getName() + "' is not available");
            }

            if (product.getStockQuantity() < itemRequest.getQuantity()) {
                throw new RuntimeException("Insufficient stock for product '" + product.getName()
                        + "': requested " + itemRequest.getQuantity()
                        + ", available " + product.getStockQuantity());
            }

            product.setStockQuantity(product.getStockQuantity() - itemRequest.getQuantity());

            OrderItem orderItem = new OrderItem();
            orderItem.setProduct(product);
            orderItem.setQuantity(itemRequest.getQuantity());
            orderItem.setPriceAtPurchase(product.getPrice());
            orderItem.setVatRate(product.getVatRate());

            order.addItem(orderItem);

            subtotal = subtotal.add(product.getPrice().multiply(BigDecimal.valueOf(itemRequest.getQuantity())));
        }

        BigDecimal shippingCost = calculateShippingCost(shippingAddress, subtotal);
        order.setShippingCost(shippingCost);
        order.setTotalAmount(subtotal.add(shippingCost));

        Order savedOrder = orderRepository.save(order);
        return toResponse(savedOrder);
    }

    private BigDecimal calculateShippingCost(Address address, BigDecimal subtotal) {
        if (!"IT".equalsIgnoreCase(address.getCountry()) && !"Italia".equalsIgnoreCase(address.getCountry())) {
            return new BigDecimal("15.00");
        }

        BigDecimal freeShippingThreshold = new BigDecimal("50.00");

        if (subtotal.compareTo(freeShippingThreshold) >= 0) {
            return BigDecimal.ZERO;
        }

        return new BigDecimal("5.90");
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getCustomerOrders(UUID customerId) {
        customerRepository.findById(customerId)
                .orElseThrow(() -> new RuntimeException("Customer not found with id: " + customerId));

        return orderRepository.findByCustomerIdWithDetails(customerId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrders() {
        return orderRepository.findAllWithDetails()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderById(UUID orderId) {
        Order order = orderRepository.findByIdWithDetails(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found with id: " + orderId));
        return toResponse(order);
    }

    public OrderResponse updateOrderStatus(UUID orderId, OrderStatus status) {
        Order order = orderRepository.findByIdWithDetails(orderId)
                .orElseThrow(() -> new RuntimeException("Order not found with id: " + orderId));
        if (status == OrderStatus.CANCELLED) {
            cancelAndRestock(order);
        } else {
            order.setStatus(status);
        }
        Order savedOrder = orderRepository.save(order);
        return toResponse(savedOrder);
    }

    /**
     * Annulla l'ordine e rimette a magazzino i pezzi, una sola volta (idempotente).
     * Lo stock viene scalato alla creazione dell'ordine: senza questo, ogni carrello abbandonato
     * o ordine annullato toglieva merce dal negozio per sempre.
     */
    public void cancelAndRestock(Order order) {
        if (order.getStatus() == OrderStatus.CANCELLED) return;
        for (OrderItem item : order.getItems()) {
            productRepository.findByIdForUpdate(item.getProduct().getId()).ifPresent(p ->
                    p.setStockQuantity(p.getStockQuantity() + item.getQuantity()));
        }
        order.setStatus(OrderStatus.CANCELLED);
        if (order.getPaymentStatus() == PaymentStatus.PENDING) order.setPaymentStatus(PaymentStatus.FAILED);
    }

    /** Checkout Stripe scaduto o abbandonato: l'ordine non pagato viene annullato e lo stock ripristinato. */
    public void expireUnpaidOrder(String stripeSessionId) {
        orderRepository.findByStripeSessionId(stripeSessionId).ifPresent(order -> {
            if (order.getStatus() == OrderStatus.PENDING) {
                cancelAndRestock(order);
                orderRepository.save(order);
            }
        });
    }

    /** Ordini rimasti non pagati oltre le 24 ore (durata massima di una sessione Stripe). */
    public int cancelStaleUnpaidOrders() {
        List<Order> stale = orderRepository.findByStatusAndCreatedAtBefore(OrderStatus.PENDING, java.time.LocalDateTime.now().minusHours(24));
        stale.forEach(o -> { cancelAndRestock(o); orderRepository.save(o); });
        return stale.size();
    }

    /** Rimborso totale su Stripe dal backoffice; l'ordine viene annullato e la merce torna a magazzino. */
    public OrderResponse refundOrder(UUID orderId, StripePaymentService stripe) {
        Order order = orderRepository.findByIdWithDetails(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ordine non trovato"));
        if (order.getPaymentStatus() == PaymentStatus.REFUNDED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "L'ordine è già stato rimborsato.");
        }
        if (order.getPaymentStatus() != PaymentStatus.COMPLETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "L'ordine non risulta pagato: non c'è nulla da rimborsare.");
        }
        try {
            stripe.refund(order.getStripePaymentIntentId(), order.getStripeSessionId());
        } catch (com.stripe.exception.StripeException | IllegalStateException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Stripe ha rifiutato il rimborso: " + e.getMessage());
        }
        // Se è già stato spedito la merce non è a magazzino: si annulla solo se non ancora spedito
        if (order.getStatus() != OrderStatus.SHIPPED && order.getStatus() != OrderStatus.DELIVERED) {
            cancelAndRestock(order);
        }
        order.setPaymentStatus(PaymentStatus.REFUNDED);
        return toResponse(orderRepository.save(order));
    }

    private OrderResponse toResponse(Order order) {
        List<OrderItemResponse> itemResponses = order.getItems().stream()
                .map(OrderItemResponse::new)
                .toList();
        return new OrderResponse(order, itemResponses);
    }
}
