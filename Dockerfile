FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && mkdir .sessions && chown node .sessions
COPY server.js trace.js sdk.js player.js index.html demo.html ./
USER node
ENV TIMEFOLD_CONTAINER=1
EXPOSE 4137
CMD ["node","server.js"]
