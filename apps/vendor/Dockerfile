FROM node:20-alpine AS build
WORKDIR /repo
COPY . .
RUN npm ci
RUN npx turbo run build --filter=@storeway/vendor...

FROM node:20-alpine
WORKDIR /repo
COPY --from=build /repo /repo
ENV NODE_ENV=production
EXPOSE 3001
CMD ["npm", "run", "start", "-w", "@storeway/vendor"]
