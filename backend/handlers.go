package main

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"
)

type ApiResponse[T any] struct {
	Data T `json:"data"`
}

type ErrorResponse struct {
	Error string `json:"error"`
}

func writeJSON(w http.ResponseWriter, status int, value interface{}) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func parseJSON[T any](r *http.Request, dst *T) error {
	return json.NewDecoder(r.Body).Decode(dst)
}

func RegisterHandler(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		Email    string `json:"email" validate:"required,email"`
		Password string `json:"password" validate:"required,min=6"`
		Name     string `json:"name" validate:"required"`
		Role     string `json:"role" validate:"omitempty,oneof=customer farmer admin"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	user, err := authService.Register(payload.Email, payload.Password, payload.Name, payload.Role)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, user)
}

func setSessionCookie(w http.ResponseWriter, r *http.Request, token string) {
	secure := r.TLS != nil && !strings.HasPrefix(r.Host, "localhost") && !strings.HasPrefix(r.Host, "127.0.0.1")
	http.SetCookie(w, &http.Cookie{
		Name:     "session_token",
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteLaxMode,
	})
}

func clearSessionCookie(w http.ResponseWriter, r *http.Request) {
	secure := r.TLS != nil && !strings.HasPrefix(r.Host, "localhost") && !strings.HasPrefix(r.Host, "127.0.0.1")
	http.SetCookie(w, &http.Cookie{
		Name:     "session_token",
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
	})
}

func LoginHandler(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		Email    string `json:"email" validate:"required,email"`
		Password string `json:"password" validate:"required"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	user, token, err := authService.Login(payload.Email, payload.Password)
	if err != nil {
		writeJSON(w, http.StatusUnauthorized, ErrorResponse{Error: err.Error()})
		return
	}
	setSessionCookie(w, r, token)
	writeJSON(w, http.StatusOK, user)
}

func LogoutHandler(w http.ResponseWriter, r *http.Request) {
	clearSessionCookie(w, r)
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func MeHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	writeJSON(w, http.StatusOK, user)
}

func ListUsersHandler(w http.ResponseWriter, r *http.Request) {
	users := store.ListUsers()
	writeJSON(w, http.StatusOK, users)
}

func UpdateMeHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	var payload struct {
		Email string `json:"email" validate:"required,email"`
		Name  string `json:"name" validate:"required"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	updated, err := store.UpdateUser(user.ID, payload.Email, payload.Name)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

func DeleteMeHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	store.DeleteUser(user.ID)
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func ListFarmsHandler(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, store.ListFarms())
}

func CreateFarmHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	var payload struct {
		Name        string `json:"name" validate:"required"`
		Address     string `json:"address" validate:"required"`
		Description string `json:"description" validate:"required"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	farm := store.CreateFarm(user.ID, payload.Name, payload.Address, payload.Description)
	writeJSON(w, http.StatusCreated, farm)
}

func GetFarmHandler(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(chi.URLParam(r, "id"))
	farm, ok := store.GetFarm(id)
	if !ok {
		writeJSON(w, http.StatusNotFound, ErrorResponse{Error: "farm not found"})
		return
	}
	writeJSON(w, http.StatusOK, farm)
}

func UpdateFarmHandler(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(chi.URLParam(r, "id"))
	var payload struct {
		Name        string `json:"name" validate:"required"`
		Address     string `json:"address" validate:"required"`
		Description string `json:"description" validate:"required"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	farm, err := store.UpdateFarm(id, payload.Name, payload.Address, payload.Description)
	if err != nil {
		writeJSON(w, http.StatusNotFound, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, farm)
}

func DeleteFarmHandler(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(chi.URLParam(r, "id"))
	if err := store.DeleteFarm(id); err != nil {
		writeJSON(w, http.StatusNotFound, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func FarmerDashboardHandler(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, store.FarmerDashboard())
}

func ListMyFarmsHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	writeJSON(w, http.StatusOK, store.ListFarmsByOwner(user.ID))
}

func ListProductsHandler(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, store.ListProducts())
}

func CreateProductHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	var payload struct {
		FarmID      int     `json:"farm_id" validate:"required"`
		Name        string  `json:"name" validate:"required"`
		Description string  `json:"description" validate:"required"`
		Price       float64 `json:"price" validate:"required,gt=0"`
		Stock       int     `json:"stock" validate:"required,gte=0"`
		Active      bool    `json:"active"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	product, err := store.CreateProduct(user.ID, payload.FarmID, payload.Name, payload.Description, payload.Price, payload.Stock, payload.Active)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, product)
}

func GetProductHandler(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(chi.URLParam(r, "id"))
	product, ok := store.GetProduct(id)
	if !ok {
		writeJSON(w, http.StatusNotFound, ErrorResponse{Error: "product not found"})
		return
	}
	writeJSON(w, http.StatusOK, product)
}

func UpdateProductHandler(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(chi.URLParam(r, "id"))
	var payload struct {
		FarmID      int     `json:"farm_id" validate:"required"`
		Name        string  `json:"name" validate:"required"`
		Description string  `json:"description" validate:"required"`
		Price       float64 `json:"price" validate:"required,gt=0"`
		Stock       int     `json:"stock" validate:"required,gte=0"`
		Active      bool    `json:"active"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	product, err := store.UpdateProduct(id, payload.FarmID, payload.Name, payload.Description, payload.Price, payload.Stock, payload.Active)
	if err != nil {
		writeJSON(w, http.StatusNotFound, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, product)
}

func DeleteProductHandler(w http.ResponseWriter, r *http.Request) {
	id, _ := strconv.Atoi(chi.URLParam(r, "id"))
	if err := store.DeleteProduct(id); err != nil {
		writeJSON(w, http.StatusNotFound, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func GetCartHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	writeJSON(w, http.StatusOK, store.GetCart(user.ID))
}

func AddCartItemHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	var payload struct {
		ProductID int `json:"product_id" validate:"required"`
		Quantity  int `json:"quantity" validate:"required,gt=0"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	cart, err := store.AddCartItem(user.ID, payload.ProductID, payload.Quantity)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, cart)
}

func RemoveCartItemHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	productId, _ := strconv.Atoi(chi.URLParam(r, "productId"))
	cart, err := store.RemoveCartItem(user.ID, productId)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, cart)
}

func ClearCartHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	cart := store.ClearCart(user.ID)
	writeJSON(w, http.StatusOK, cart)
}

func CheckoutHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	var payload struct {
		CouponCode string         `json:"coupon_code"`
		Currency   string         `json:"currency"`
		Items      []CheckoutItem `json:"items"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	if payload.Currency == "" {
		payload.Currency = "USD"
	}
	order, err := store.Checkout(user.ID, payload.CouponCode, payload.Currency, payload.Items)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, order)
}

func ListOrdersHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	if user.Role == "admin" {
		writeJSON(w, http.StatusOK, store.ListAllOrders())
		return
	}
	writeJSON(w, http.StatusOK, store.ListOrders(user.ID))
}

func GetOrderHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	id, _ := strconv.Atoi(chi.URLParam(r, "id"))
	order, ok := store.GetOrder(id)
	if !ok || (user.Role != "admin" && order.UserID != user.ID) {
		writeJSON(w, http.StatusNotFound, ErrorResponse{Error: "order not found"})
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func CancelOrderHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	id, _ := strconv.Atoi(chi.URLParam(r, "id"))
	order, err := store.CancelOrder(user.ID, id)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, order)
}

func ListCouponsHandler(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, store.ListCoupons())
}

func CreateCouponHandler(w http.ResponseWriter, r *http.Request) {
	var payload struct {
		Code          string  `json:"code" validate:"required"`
		DiscountType  string  `json:"discount_type" validate:"required,oneof=fixed percent"`
		DiscountValue float64 `json:"discount_value" validate:"required,gt=0"`
		UsageLimit    int     `json:"usage_limit" validate:"required,gte=0"`
		ExpiresAt     *string `json:"expires_at"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	coupon := store.CreateCoupon(payload.Code, payload.DiscountType, payload.DiscountValue, payload.UsageLimit, payload.ExpiresAt)
	writeJSON(w, http.StatusCreated, coupon)
}

func CreateReviewHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	var payload struct {
		ProductID int    `json:"product_id" validate:"required"`
		Rating    int    `json:"rating" validate:"required,min=1,max=5"`
		Comment   string `json:"comment" validate:"required"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	review := store.CreateReview(user.ID, payload.ProductID, payload.Rating, payload.Comment)
	writeJSON(w, http.StatusCreated, review)
}

func UpdateReviewHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	id, _ := strconv.Atoi(chi.URLParam(r, "id"))
	var payload struct {
		ProductID int    `json:"product_id" validate:"required"`
		Rating    int    `json:"rating" validate:"required,min=1,max=5"`
		Comment   string `json:"comment" validate:"required"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	review, err := store.UpdateReview(user.ID, id, payload.ProductID, payload.Rating, payload.Comment)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, review)
}

func DeleteReviewHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	id, _ := strconv.Atoi(chi.URLParam(r, "id"))
	if err := store.DeleteReview(user.ID, id); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func GetProductReviewsHandler(w http.ResponseWriter, r *http.Request) {
	productId, _ := strconv.Atoi(chi.URLParam(r, "productId"))
	writeJSON(w, http.StatusOK, store.ListReviewsByProduct(productId))
}

func MyReviewsHandler(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(ctxUserKey{}).(*User)
	writeJSON(w, http.StatusOK, store.ListReviewsByUser(user.ID))
}

func AdminDashboardHandler(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, store.AdminDashboard())
}

func AdminAuditHandler(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, store.ListAuditLogs())
}

func GetShipmentHandler(w http.ResponseWriter, r *http.Request) {
	orderId, _ := strconv.Atoi(chi.URLParam(r, "orderId"))
	shipment, ok := store.GetShipment(orderId)
	if !ok {
		writeJSON(w, http.StatusNotFound, ErrorResponse{Error: "shipment not found"})
		return
	}
	writeJSON(w, http.StatusOK, shipment)
}

func UpdateShipmentStatusHandler(w http.ResponseWriter, r *http.Request) {
	orderId, _ := strconv.Atoi(chi.URLParam(r, "orderId"))
	var payload struct {
		Status string `json:"status" validate:"required"`
	}
	if err := parseJSON(r, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: "invalid request payload"})
		return
	}
	shipment, err := store.UpdateShipmentStatus(orderId, payload.Status)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, ErrorResponse{Error: err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, shipment)
}
