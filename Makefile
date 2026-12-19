.PHONY: setup up down dev test
setup:
	bash tools/development/setup.sh
up:
	docker compose up -d
down:
	docker compose down
dev:
	npm run dev
test:
	npm test
