.PHONY: *
.DEFAULT_GOAL := help

SHELL := /bin/bash

##@ Setup

start: deps db dev ## Install deps, migrate, run dev servers

deps: ## Install dependencies
	bun install

db: ## Run local SQLite migrations
	bun run db:migrate

##@ Development

dev: ## Start dev server
	bun run dev

build: ## Build for production
	bun run build

preview: ## Preview production build
	bun run preview

##@ Testing

test: ## Run all tests (client + worker)
	bun run test

test/client: ## Run client tests
	bun run client:test

test/worker: ## Run worker tests
	bun run worker:test

test/repositories: ## Run repository tests
	bun run test:repositories

test/http: ## Run HTTP tests
	bun run test:http

test/usecases: ## Run usecase tests
	bun run test:usecases

t: test ## Alias for test

##@ Code Quality

lint: ## Run all linters (typecheck + eslint + prettier)
	bun run lint

lint/client: ## Lint client code
	bun run client:lint

lint/backend: ## Lint backend code
	bun run backend:lint

typecheck: ## Run TypeScript type checking
	bun run typecheck

fmt: ## Format all code
	bun run client:fmt && bun run worker:fmt

fmt/client: ## Format client code
	bun run client:fmt

fmt/backend: ## Format backend code
	bun run backend:fmt

##@ Deployment

can-release: lint test ## CI gate - all checks

##@ Utilities

clean: ## Clean build artifacts and local database
	rm -rf node_modules dist data

help: ## Show available targets
	@awk 'BEGIN {FS = ":.*##"; printf "\nUsage:\n  make \033[36m<target>\033[0m\n"} /^##@/ { printf "\n\033[1m%s\033[0m\n", substr($$0, 5) } /^[a-zA-Z_\/-]+:.*?##/ { printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)
