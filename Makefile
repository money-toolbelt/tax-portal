.PHONY: verify engine lint typecheck test build dev

BIN := node_modules/.bin

verify: lint typecheck test build

node_modules: package-lock.json
	npm ci
	@touch node_modules

# tax-wasm from the tax-engine commit in engine.lock (scripts/engine.sh).
engine:
	scripts/engine.sh

lint: node_modules
	$(BIN)/eslint .

typecheck: node_modules engine
	$(BIN)/tsc --noEmit

test: node_modules engine
	$(BIN)/vitest run

build: node_modules engine
	$(BIN)/vite build

dev: node_modules engine
	$(BIN)/vite
