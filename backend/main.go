package main

import (
	"log"
	"net/http"
	"os"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/cors"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	r := chi.NewRouter()
	r.Use(SecurityHeaders)
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"https://localhost:5173", "https://127.0.0.1:5173", "http://localhost:5173", "http://127.0.0.1:5173"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	r.Route("/auth", func(r chi.Router) {
		r.Post("/register", RegisterHandler)
		r.Post("/login", LoginHandler)
		r.Post("/logout", AuthRequired(LogoutHandler))
	})

	r.Get("/me", AuthRequired(MeHandler))
	r.Route("/users", func(r chi.Router) {
		r.With(AuthMiddleware).Get("/", ListUsersHandler)
		r.With(AuthMiddleware).Put("/", UpdateMeHandler)
		r.With(AuthMiddleware).Delete("/", DeleteMeHandler)
	})

	r.Route("/farms", func(r chi.Router) {
		r.Get("/", ListFarmsHandler)
		r.With(AuthMiddleware).Post("/", CreateFarmHandler)
		r.Get("/{id}", GetFarmHandler)
		r.With(AuthMiddleware).Put("/{id}", UpdateFarmHandler)
		r.With(AuthMiddleware).Delete("/{id}", DeleteFarmHandler)
	})

	r.Route("/farmer", func(r chi.Router) {
		r.With(AuthMiddleware).Get("/", FarmerDashboardHandler)
		r.With(AuthMiddleware).Get("/farms", ListMyFarmsHandler)
		r.With(AuthMiddleware).Get("/dashboard", FarmerDashboardHandler)
	})

	r.Route("/products", func(r chi.Router) {
		r.Get("/", ListProductsHandler)
		r.With(AuthMiddleware).Post("/", CreateProductHandler)
		r.Get("/{id}", GetProductHandler)
		r.With(AuthMiddleware).Put("/{id}", UpdateProductHandler)
		r.With(AuthMiddleware).Delete("/{id}", DeleteProductHandler)
	})

	r.Route("/cart", func(r chi.Router) {
		r.With(AuthMiddleware).Get("/", GetCartHandler)
		r.With(AuthMiddleware).Post("/items", AddCartItemHandler)
		r.With(AuthMiddleware).Delete("/items/{productId}", RemoveCartItemHandler)
		r.With(AuthMiddleware).Delete("/", ClearCartHandler)
	})

	r.Post("/checkout", AuthRequired(CheckoutHandler))

	r.Route("/orders", func(r chi.Router) {
		r.With(AuthMiddleware).Get("/", ListOrdersHandler)
		r.With(AuthMiddleware).Get("/{id}", GetOrderHandler)
		r.With(AuthMiddleware).Post("/{id}/cancel", CancelOrderHandler)
	})

	r.Route("/coupons", func(r chi.Router) {
		r.Get("/", ListCouponsHandler)
		r.With(AuthMiddleware).Post("/", CreateCouponHandler)
	})

	r.Route("/reviews", func(r chi.Router) {
		r.With(AuthMiddleware).Post("/", CreateReviewHandler)
		r.With(AuthMiddleware).Put("/{id}", UpdateReviewHandler)
		r.With(AuthMiddleware).Delete("/{id}", DeleteReviewHandler)
		r.Get("/product/{productId}", GetProductReviewsHandler)
		r.With(AuthMiddleware).Get("/me", MyReviewsHandler)
	})

	r.Route("/admin", func(r chi.Router) {
		r.With(AuthMiddleware).Get("/dashboard", AdminDashboardHandler)
		r.With(AuthMiddleware).Get("/audit", AdminAuditHandler)
	})

	r.Route("/shipments", func(r chi.Router) {
		r.With(AuthMiddleware).Get("/{orderId}", GetShipmentHandler)
		r.With(AuthMiddleware).Put("/{orderId}/status", UpdateShipmentStatusHandler)
	})

	log.Printf("starting server on :%s", port)
	if err := http.ListenAndServe(":"+port, r); err != nil {
		log.Fatal(err)
	}
}
