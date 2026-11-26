FROM node:22-alpine
WORKDIR /app
COPY backend/package*.json backend/
RUN cd backend && npm ci --omit=dev
COPY backend/ backend/
COPY frontend/ frontend/
RUN chown -R node:node /app/backend/src/data
USER node
ENV PORT=3000
EXPOSE 3000
CMD ["node", "backend/src/server.js"]
