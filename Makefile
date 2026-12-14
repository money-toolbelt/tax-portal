.PHONY: verify test build

verify: test build

test:
	node --test tests/

build:
	rm -rf target/site && node site/build.mjs target/site
