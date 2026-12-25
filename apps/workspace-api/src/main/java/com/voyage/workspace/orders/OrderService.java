package com.voyage.workspace.orders;

import com.voyage.workspace.inventory.InventoryMovement;
import com.voyage.workspace.inventory.InventoryMovementRepository;
import com.voyage.workspace.inventory.MovementReason;
import com.voyage.workspace.products.SkuRepository;
import jakarta.transaction.Transactional;
import org.springframework.stereotype.Service;
import com.voyage.workspace.products.Sku;
import java.util.HashMap;
import java.util.TreeMap;

@Service
public class OrderService {

    private final OrderRepository orderRepo;
    private final SkuRepository skuRepo;
    private final InventoryMovementRepository movementRepo;

    public OrderService(OrderRepository orderRepo, SkuRepository skuRepo, InventoryMovementRepository movementRepo) {
        this.orderRepo = orderRepo;
        this.skuRepo = skuRepo;
        this.movementRepo = movementRepo;
    }

    @Transactional
    public Order create(OrderCreateRequest req) {
        if (req.items() == null || req.items().isEmpty()) {
            throw new IllegalArgumentException("Order must have at least 1 item");
        }

        // Check the combined demand while retaining individual lines and their prices.
        var quantities = new TreeMap<Long, Long>();
        for (var item : req.items()) {
            if (item == null || item.skuId() == null) throw new IllegalArgumentException("Missing skuId");
            if (item.qty() <= 0) throw new IllegalArgumentException("qty must be > 0");
            quantities.merge(item.skuId(), (long) item.qty(), Long::sum);
        }

        // All orders lock in SKU order so concurrent checkouts cannot spend the same stock.
        var skus = new HashMap<Long, Sku>();
        for (var entry : quantities.entrySet()) {
            var sku = skuRepo.lockForStockChange(entry.getKey())
                    .orElseThrow(() -> new IllegalArgumentException("Unknown skuId: " + entry.getKey()));
            if (!sku.isActive()) throw new IllegalArgumentException("SKU is inactive: " + sku.getId());
            long current = movementRepo.currentStock(sku.getId());
            if (current < entry.getValue()) {
                throw new IllegalArgumentException("Insufficient stock for skuId=" + sku.getId()
                        + " (current=" + current + ", requested=" + entry.getValue() + ")");
            }
            skus.put(sku.getId(), sku);
        }

        // 2) Create order + items
        Order order = new Order();
        order.setCustomerRef(req.customerRef());

        for (var item : req.items()) {
            OrderItem oi = new OrderItem();
            oi.setSku(skus.get(item.skuId()));
            oi.setQty(item.qty());
            oi.setUnitPrice(item.unitPrice());
            order.addItem(oi);
        }

        Order saved = orderRepo.save(order);

        // 3) Create SALE movements (negative)
        for (var oi : saved.getItems()) {
            InventoryMovement m = new InventoryMovement();
            m.setSku(oi.getSku());
            m.setDelta(-oi.getQty());
            m.setReason(MovementReason.SALE);
            m.setReference("ORDER:" + saved.getId());
            movementRepo.save(m);
        }

        return saved;
    }
}
