package main

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"sync"
	"time"
)

type InMemoryStore struct {
	mu          sync.RWMutex
	users       map[int]*User
	sessions    map[string]int
	farms       map[int]*Farm
	products    map[int]*Product
	cart        map[int]*Cart
	orders      map[int]*Order
	orderItems  map[int][]OrderItem
	reviews     map[int]*Review
	coupons     map[int]*Coupon
	shipments   map[int]*Shipment
	nextIDCount int
}

var store = NewInMemoryStore()
var authService = NewAuthService(store)

func NewInMemoryStore() *InMemoryStore {
	return &InMemoryStore{
		users:       make(map[int]*User),
		sessions:    make(map[string]int),
		farms:       make(map[int]*Farm),
		products:    make(map[int]*Product),
		cart:        make(map[int]*Cart),
		orders:      make(map[int]*Order),
		orderItems:  make(map[int][]OrderItem),
		reviews:     make(map[int]*Review),
		coupons:     make(map[int]*Coupon),
		shipments:   make(map[int]*Shipment),
		nextIDCount: 1,
	}
}

func (s *InMemoryStore) allocateID() int {
	s.nextIDCount++
	return s.nextIDCount - 1
}

func (s *InMemoryStore) ListUsers() []*User {
	s.mu.RLock()
	defer s.mu.RUnlock()
	users := make([]*User, 0, len(s.users))
	for _, user := range s.users {
		users = append(users, user)
	}
	return users
}

func (s *InMemoryStore) UpdateUser(id int, email, name string) (*User, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	user, ok := s.users[id]
	if !ok {
		return nil, errors.New("user not found")
	}
	user.Email = email
	user.Name = name
	user.UpdatedAt = time.Now().UTC()
	return user, nil
}

func (s *InMemoryStore) DeleteUser(id int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.users, id)
	for token, userID := range s.sessions {
		if userID == id {
			delete(s.sessions, token)
		}
	}
}

func (s *InMemoryStore) CreateFarm(ownerID int, name, address, description string) *Farm {
	s.mu.Lock()
	defer s.mu.Unlock()
	farm := &Farm{
		ID:          s.allocateID(),
		OwnerID:     ownerID,
		Name:        name,
		Address:     address,
		Description: description,
		CreatedAt:   time.Now().UTC(),
		UpdatedAt:   time.Now().UTC(),
	}
	s.farms[farm.ID] = farm
	return farm
}

func (s *InMemoryStore) ListFarms() []*Farm {
	s.mu.RLock()
	defer s.mu.RUnlock()
	farms := make([]*Farm, 0, len(s.farms))
	for _, farm := range s.farms {
		farms = append(farms, farm)
	}
	return farms
}

func (s *InMemoryStore) ListFarmsByOwner(ownerID int) []*Farm {
	s.mu.RLock()
	defer s.mu.RUnlock()
	farms := make([]*Farm, 0)
	for _, farm := range s.farms {
		if farm.OwnerID == ownerID {
			farms = append(farms, farm)
		}
	}
	return farms
}

func (s *InMemoryStore) GetFarm(id int) (*Farm, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	farm, ok := s.farms[id]
	return farm, ok
}

func (s *InMemoryStore) UpdateFarm(id int, name, address, description string) (*Farm, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	farm, ok := s.farms[id]
	if !ok {
		return nil, errors.New("farm not found")
	}
	farm.Name = name
	farm.Address = address
	farm.Description = description
	farm.UpdatedAt = time.Now().UTC()
	return farm, nil
}

func (s *InMemoryStore) DeleteFarm(id int) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.farms[id]; !ok {
		return errors.New("farm not found")
	}
	delete(s.farms, id)
	return nil
}

func (s *InMemoryStore) ListProducts() []*Product {
	s.mu.RLock()
	defer s.mu.RUnlock()
	products := make([]*Product, 0, len(s.products))
	for _, product := range s.products {
		products = append(products, product)
	}
	return products
}

func (s *InMemoryStore) CreateProduct(ownerID, farmID int, name, description string, price float64, stock int, active bool) (*Product, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	farm, ok := s.farms[farmID]
	if !ok || farm.OwnerID != ownerID {
		return nil, errors.New("farm not found or unauthorized")
	}
	product := &Product{
		ID:          s.allocateID(),
		FarmID:      farmID,
		Name:        name,
		Description: description,
		Price:       price,
		RatingAvg:   0,
		RatingCount: 0,
		Active:      active,
		CreatedAt:   time.Now().UTC(),
		UpdatedAt:   time.Now().UTC(),
	}
	s.products[product.ID] = product
	return product, nil
}

func (s *InMemoryStore) GetProduct(id int) (*Product, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	product, ok := s.products[id]
	return product, ok
}

func (s *InMemoryStore) UpdateProduct(id, farmID int, name, description string, price float64, stock int, active bool) (*Product, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	product, ok := s.products[id]
	if !ok {
		return nil, errors.New("product not found")
	}
	if product.FarmID != farmID {
		return nil, errors.New("unauthorized farm")
	}
	product.Name = name
	product.Description = description
	product.Price = price
	product.UpdatedAt = time.Now().UTC()
	return product, nil
}

func (s *InMemoryStore) DeleteProduct(id int) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.products[id]; !ok {
		return errors.New("product not found")
	}
	delete(s.products, id)
	return nil
}

func (s *InMemoryStore) GetCart(userID int) *Cart {
	s.mu.RLock()
	cart, ok := s.cart[userID]
	s.mu.RUnlock()
	if ok {
		return cart
	}
	return &Cart{UserID: userID, Items: []CartItem{}}
}

func (s *InMemoryStore) AddCartItem(userID, productID, quantity int) (*Cart, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	product, ok := s.products[productID]
	if !ok {
		return nil, errors.New("product not found")
	}
	cart, ok := s.cart[userID]
	if !ok {
		cart = &Cart{UserID: userID, Items: []CartItem{}}
	}
	cart.Items = append(cart.Items, CartItem{ProductID: product.ID, ProductName: product.Name, Quantity: quantity, UnitPrice: product.Price, FarmID: product.FarmID})
	s.cart[userID] = cart
	return cart, nil
}

func (s *InMemoryStore) RemoveCartItem(userID, productID int) (*Cart, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	cart, ok := s.cart[userID]
	if !ok {
		return nil, errors.New("cart not found")
	}
	filtered := cart.Items[:0]
	for _, item := range cart.Items {
		if item.ProductID != productID {
			filtered = append(filtered, item)
		}
	}
	cart.Items = filtered
	s.cart[userID] = cart
	return cart, nil
}

func (s *InMemoryStore) ClearCart(userID int) *Cart {
	s.mu.Lock()
	defer s.mu.Unlock()
	cart := &Cart{UserID: userID, Items: []CartItem{}}
	s.cart[userID] = cart
	return cart
}

type CheckoutItem struct {
	ProductID int
	Quantity  int
}

func (s *InMemoryStore) Checkout(userID int, couponCode, currency string, items []CheckoutItem) (*Order, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	cart := s.cart[userID]
	if cart == nil || len(cart.Items) == 0 {
		return nil, errors.New("cart is empty")
	}
	order := &Order{
		ID:             s.allocateID(),
		UserID:         userID,
		CouponCode:     couponCode,
		Subtotal:       0,
		Discount:       0,
		ShippingFee:    0,
		Total:          0,
		Status:         "created",
		PaymentRef:     "",
		ShippingStatus: "pending",
		CreatedAt:      time.Now().UTC(),
		UpdatedAt:      time.Now().UTC(),
	}
	for _, item := range cart.Items {
		order.Subtotal += item.UnitPrice * float64(item.Quantity)
	}
	if couponCode != "" {
		for _, coupon := range s.coupons {
			if coupon.Code == couponCode && coupon.Active {
				order.Discount = coupon.DiscountValue
				break
			}
		}
	}
	order.Total = order.Subtotal - order.Discount + order.ShippingFee
	if order.Total < 0 {
		order.Total = 0
	}
	s.orders[order.ID] = order
	s.orderItems[order.ID] = []OrderItem{}
	for _, item := range cart.Items {
		s.orderItems[order.ID] = append(s.orderItems[order.ID], OrderItem{
			ID:          s.allocateID(),
			OrderID:     order.ID,
			ProductID:   item.ProductID,
			FarmID:      item.FarmID,
			ProductName: item.ProductName,
			Quantity:    item.Quantity,
			UnitPrice:   item.UnitPrice,
			CreatedAt:   time.Now().UTC(),
		})
	}
	s.cart[userID] = &Cart{UserID: userID, Items: []CartItem{}}
	return order, nil
}

func (s *InMemoryStore) ListOrders(userID int) []*Order {
	s.mu.RLock()
	defer s.mu.RUnlock()
	orders := make([]*Order, 0)
	for _, order := range s.orders {
		if order.UserID == userID {
			orders = append(orders, order)
		}
	}
	return orders
}

func (s *InMemoryStore) ListAllOrders() []*Order {
	s.mu.RLock()
	defer s.mu.RUnlock()
	orders := make([]*Order, 0, len(s.orders))
	for _, order := range s.orders {
		orders = append(orders, order)
	}
	return orders
}

func (s *InMemoryStore) GetOrder(id int) (*Order, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	order, ok := s.orders[id]
	return order, ok
}

func (s *InMemoryStore) CancelOrder(userID, id int) (*Order, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	order, ok := s.orders[id]
	if !ok {
		return nil, errors.New("order not found")
	}
	if order.UserID != userID && order.UserID != 0 {
		return nil, errors.New("unauthorized")
	}
	order.Status = "cancelled"
	order.UpdatedAt = time.Now().UTC()
	return order, nil
}

func (s *InMemoryStore) ListCoupons() []*Coupon {
	s.mu.RLock()
	defer s.mu.RUnlock()
	coupons := make([]*Coupon, 0, len(s.coupons))
	for _, coupon := range s.coupons {
		coupons = append(coupons, coupon)
	}
	return coupons
}

func (s *InMemoryStore) CreateCoupon(code, discountType string, discountValue float64, usageLimit int, expiresAt *string) *Coupon {
	s.mu.Lock()
	defer s.mu.Unlock()
	coupon := &Coupon{
		ID:            s.allocateID(),
		Code:          code,
		DiscountType:  discountType,
		DiscountValue: discountValue,
		UsageLimit:    usageLimit,
		UsedCount:     0,
		Active:        true,
		ExpiresAt:     expiresAt,
		CreatedAt:     time.Now().UTC(),
		UpdatedAt:     time.Now().UTC(),
	}
	s.coupons[coupon.ID] = coupon
	return coupon
}

func (s *InMemoryStore) CreateReview(userID, productID, rating int, comment string) *Review {
	s.mu.Lock()
	defer s.mu.Unlock()
	review := &Review{
		ID:        s.allocateID(),
		UserID:    userID,
		ProductID: productID,
		Rating:    rating,
		Comment:   comment,
		CreatedAt: time.Now().UTC(),
		UpdatedAt: time.Now().UTC(),
	}
	s.reviews[review.ID] = review
	return review
}

func (s *InMemoryStore) UpdateReview(userID, reviewID, productID, rating int, comment string) (*Review, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	review, ok := s.reviews[reviewID]
	if !ok || review.UserID != userID {
		return nil, errors.New("review not found or unauthorized")
	}
	review.ProductID = productID
	review.Rating = rating
	review.Comment = comment
	review.UpdatedAt = time.Now().UTC()
	return review, nil
}

func (s *InMemoryStore) DeleteReview(userID, reviewID int) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	review, ok := s.reviews[reviewID]
	if !ok || review.UserID != userID {
		return errors.New("review not found or unauthorized")
	}
	delete(s.reviews, reviewID)
	return nil
}

func (s *InMemoryStore) ListReviewsByProduct(productID int) []*Review {
	s.mu.RLock()
	defer s.mu.RUnlock()
	reviews := make([]*Review, 0)
	for _, review := range s.reviews {
		if review.ProductID == productID {
			reviews = append(reviews, review)
		}
	}
	return reviews
}

func (s *InMemoryStore) ListReviewsByUser(userID int) []*Review {
	s.mu.RLock()
	defer s.mu.RUnlock()
	reviews := make([]*Review, 0)
	for _, review := range s.reviews {
		if review.UserID == userID {
			reviews = append(reviews, review)
		}
	}
	return reviews
}

func (s *InMemoryStore) AdminDashboard() *DashboardStats {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return &DashboardStats{
		Users:      len(s.users),
		Farms:      len(s.farms),
		Products:   len(s.products),
		Orders:     len(s.orders),
		Revenue:    0,
		OpenOrders: len(s.orders),
		Reviews:    len(s.reviews),
		Coupons:    len(s.coupons),
	}
}

func (s *InMemoryStore) FarmerDashboard() *DashboardStats {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return &DashboardStats{
		Users:      len(s.users),
		Farms:      len(s.farms),
		Products:   len(s.products),
		Orders:     len(s.orders),
		Revenue:    0,
		OpenOrders: len(s.orders),
		Reviews:    len(s.reviews),
		Coupons:    len(s.coupons),
	}
}

func (s *InMemoryStore) ListAuditLogs() []*AuditLog {
	s.mu.RLock()
	defer s.mu.RUnlock()
	audit := make([]*AuditLog, 0, len(s.orders))
	for _, order := range s.orders {
		audit = append(audit, &AuditLog{
			ID:         s.allocateID(),
			Action:     "order_created",
			EntityType: "order",
			EntityID:   order.ID,
			Metadata:   fmt.Sprintf("order %d created", order.ID),
			CreatedAt:  time.Now().UTC(),
		})
	}
	return audit
}

func (s *InMemoryStore) GetShipment(orderID int) (*Shipment, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	shipment, ok := s.shipments[orderID]
	return shipment, ok
}

func (s *InMemoryStore) UpdateShipmentStatus(orderID int, status string) (*Shipment, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	shipment, ok := s.shipments[orderID]
	if !ok {
		return nil, errors.New("shipment not found")
	}
	shipment.Status = status
	shipment.UpdatedAt = time.Now().UTC()
	return shipment, nil
}

func (s *InMemoryStore) CreateSession(userID int) string {
	tokenBytes := make([]byte, 32)
	_, _ = rand.Read(tokenBytes)
	token := base64.RawURLEncoding.EncodeToString(tokenBytes)
	s.mu.Lock()
	defer s.mu.Unlock()
	s.sessions[token] = userID
	return token
}

func (s *InMemoryStore) ValidateSession(token string) (*User, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	userID, ok := s.sessions[token]
	if !ok {
		return nil, errors.New("invalid session")
	}
	user, ok := s.users[userID]
	if !ok {
		return nil, errors.New("invalid user")
	}
	return user, nil
}

func (s *InMemoryStore) CreateUser(email, name, passwordHash, role string) (*User, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, existing := range s.users {
		if existing.Email == email {
			return nil, errors.New("email already registered")
		}
	}
	user := &User{
		ID:           s.allocateID(),
		Email:        email,
		Name:         name,
		PasswordHash: passwordHash,
		Role:         UserRole(role),
		CreatedAt:    time.Now().UTC(),
		UpdatedAt:    time.Now().UTC(),
	}
	s.users[user.ID] = user
	return user, nil
}

func (s *InMemoryStore) FindUserByEmail(email string) (*User, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for _, user := range s.users {
		if user.Email == email {
			return user, true
		}
	}
	return nil, false
}
