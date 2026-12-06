
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { v2 as cloudinary } from "cloudinary";
import http from "http";
import { Server } from "socket.io";

// Resolve backend directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables before importing app.js
dotenv.config({
  path: path.join(__dirname, "config", "config.env"),
});

// Import app and database after loading environment variables
const [{ default: app }, { connectMongoDB }] = await Promise.all([
  import("./app.js"),
  import("./config/db.js"),
]);

// Handle uncaught exceptions
process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception:", err.message);
  console.log("Server is shutting down due to uncaught exception");
  process.exit(1);
});

// Cloudinary configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME,
  api_key: process.env.API_KEY,
  api_secret: process.env.API_SECRET,
});

// Connect MongoDB
connectMongoDB();

// Allowed frontend origins
const allowedOrigins = [
  "http://localhost:5173",
  "https://pak-cartify-frontend06.vercel.app",
];

// HTTP server
const server = http.createServer(app);

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  },
});

const onlineUsers = new Map();
let adminSocketId = null;

// Socket connections
io.on("connection", (socket) => {
  console.log("New socket connected:", socket.id);

  socket.on("register", ({ userId, role }) => {
    if (role === "admin") {
      adminSocketId = socket.id;
    } else {
      onlineUsers.set(userId, socket.id);
    }
  });

  socket.on("markAsRead", ({ conversationId, readerRole, receiverId }) => {
    const targetSocketId =
      readerRole === "admin"
        ? onlineUsers.get(receiverId)
        : adminSocketId;

    if (targetSocketId) {
      io.to(targetSocketId).emit("messagesSeen", {
        conversationId,
      });
    }
  });

  socket.on(
    "sendMessage",
    ({ conversationId, senderId, senderRole, message, receiverId }) => {
      const targetSocketId =
        senderRole === "admin"
          ? onlineUsers.get(receiverId)
          : adminSocketId;

      const payload = {
        conversationId,
        senderId,
        senderRole,
        message,
        createdAt: new Date(),
      };

      if (targetSocketId) {
        io.to(targetSocketId).emit("receiveMessage", payload);
      }

      socket.emit("receiveMessage", payload);
    }
  );

  socket.on("disconnect", () => {
    for (const [userId, socketId] of onlineUsers.entries()) {
      if (socketId === socket.id) {
        onlineUsers.delete(userId);
      }
    }

    if (adminSocketId === socket.id) {
      adminSocketId = null;
    }

    console.log("Socket disconnected:", socket.id);
  });
});

// Azure provides PORT automatically
const port = Number(process.env.PORT) || 4000;

// Start server
server.listen(port, "0.0.0.0", () => {
  console.log(`PakCartify server is running on port ${port}`);
});

// Handle unhandled promise rejections
process.on("unhandledRejection", (err) => {
  console.error("Unhandled Promise Rejection:", err);

  server.close(() => {
    process.exit(1);
  });
});
