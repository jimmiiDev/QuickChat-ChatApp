import express from "express";
import "dotenv/config";
import cors from "cors";
import http from "http";
import jwt from "jsonwebtoken";
import { connectDB } from "./lib/db.js";
import userRoute from "./routes/userRoute.js";
import messageRoute from "./routes/messageRoute.js";
import { Server } from "socket.io";

// create express app and http server
const app = express();
const server = http.createServer(app);

// Initilize Socket.io server
export const io = new Server(server, {
  cors: {
    origin: "*",
  },
});

// Store online Users
export const userSocketMap = {};

// Identify the user from the signed token, not from an id the client sends
io.use((socket, next) => {
  try {
    const { userId } = jwt.verify(
      socket.handshake.auth.token,
      process.env.JWT_SECRET
    );
    socket.userId = userId;
    next();
  } catch {
    next(new Error("Unauthorized"));
  }
});

// Socket.io connection handler
io.on("connection", (socket) => {
  const { userId } = socket;
  console.log("New user connected with ID:", userId);

  if (userId) {
    userSocketMap[userId] = socket.id;
  }

  io.emit("getOnlineUsers", Object.keys(userSocketMap));

  socket.on("disconnect", () => {
    console.log("User disconnected with ID:", userId);
    // Keep the user online if a newer tab has replaced this socket
    if (userSocketMap[userId] === socket.id) delete userSocketMap[userId];
    io.emit("getOnlineUsers", Object.keys(userSocketMap));
  });
});

// Middleware setup
app.use(express.json({ limit: "4mb" }));
app.use(cors());

app.use("/api/status", (req, res) => {
  res.send("Server is live");
});
app.use("/api/auth", userRoute);
app.use("/api/messages", messageRoute);

await connectDB();

if (process.env.NODE_ENV !== "production") {
  const PORT = process.env.PORT || 5000;
  server.listen(PORT, () => console.log(`Server started on port ${PORT}`));
}

export default server;
