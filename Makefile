.PHONY: verify lint typecheck test build dev

BIN := node_modules/.bin

verify: lint typecheck test build

node_modules: package-lock.json
	npm ci
	@touch node_modules

lint: node_modules
	$(BIN)/eslint .

typecheck: node_modules
	$(BIN)/tsc --noEmit

test: node_modules
	$(BIN)/vitest run

build: node_modules
	$(BIN)/vite build

dev: node_modules
	$(BIN)/vite
