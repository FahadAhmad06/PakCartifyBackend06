import express from 'express';
import cors from 'cors';
import HandleError from './utils/handlerror.js';
import product from './router/productRoutes.js';
import user from './router/userRoutes.js';
import order from './router/orderrouter.js';
import cookieParser from "cookie-parser";
import fileUpload from 'express-fileupload';
import chat from './router/chatRoute.js';

const app = express();

// Allowed frontend origins
const allowedOrigins = [
  "http://localhost:5173",
  "https://pak-cartify-frontend06.vercel.app",
];

// CORS middleware
app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(cookieParser());

app.use(fileUpload({
  useTempFiles: false,
  limits: { fileSize: 5 * 1024 * 1024 },
  abortOnLimit: true,
  limitHandler: (req, res, next) => {
    next(new HandleError('Each image must be under 5MB', 400));
  },
}));

// Health check routes
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "PakCartify Backend is Running!",
  });
});

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Server is healthy",
  });
});

// API Routes
app.use("/api/v1", product);
app.use("/api/v1", user);
app.use("/api/v1", order);
app.use("/api/v1/chat", chat);

// Error middleware
app.use((err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.message = err.message || "Internal Server Error";

  if (err.name === "CastError") {
    const message = `This is a Invalid resource ${err.path}`;
    err = new HandleError(message, 404);
  }

  if (err.code === 11000) {
    const message = `This ${Object.keys(err.keyValue)} already registered. Please login to Continue.`;
    err = new HandleError(message, 400);
  }

  res.status(err.statusCode).json({
    success: false,
    message: err.message,
  });
});

export default app;
