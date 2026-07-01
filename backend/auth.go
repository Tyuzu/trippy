package main

import (
	"crypto/subtle"
	"errors"
	"fmt"

	"golang.org/x/crypto/bcrypt"
)

type AuthService struct {
	store *InMemoryStore
}

func NewAuthService(store *InMemoryStore) *AuthService {
	return &AuthService{store: store}
}

func (s *AuthService) Register(email, password, name, role string) (*User, error) {
	if role == "" {
		role = string(RoleCustomer)
	}
	if role != string(RoleCustomer) && role != string(RoleFarmer) && role != string(RoleAdmin) {
		return nil, errors.New("invalid role")
	}
	_, ok := s.store.FindUserByEmail(email)
	if ok {
		return nil, errors.New("email already registered")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return nil, fmt.Errorf("could not hash password: %w", err)
	}
	user, err := s.store.CreateUser(email, name, string(hash), role)
	if err != nil {
		return nil, err
	}
	return user, nil
}

func (s *AuthService) Login(email, password string) (*User, string, error) {
	user, ok := s.store.FindUserByEmail(email)
	if !ok {
		return nil, "", errors.New("invalid credentials")
	}
	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)); err != nil {
		return nil, "", errors.New("invalid credentials")
	}
	token := s.store.CreateSession(user.ID)
	return user, token, nil
}

func (s *AuthService) ValidateSession(token string) (*User, error) {
	user, err := s.store.ValidateSession(token)
	if err != nil {
		return nil, err
	}
	return user, nil
}

func secureCompare(a, b string) bool {
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

func (s *InMemoryStore) GetUserByID(id int) (*User, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	user, ok := s.users[id]
	return user, ok
}
