
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Authentication routes
const authRoutes = require("./routes/authRoutes");

app.use("/api/auth", authRoutes);

const postRoutes = require("./routes/postRoutes");

app.use("/api/posts", postRoutes);

// Home route
app.get("/", (req, res) => {
  res.send("Social Media API is running!");
});

// Temporary route test
app.get("/api/auth/test", (req, res) => {
  res.json({
    message: "Server.js route is working!"
  });
});

// MongoDB connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB Connected Successfully!");

    app.listen(process.env.PORT || 5000, () => {
      console.log("Server running on port 5000");
    });
  })
  .catch((error) => {
    console.error("MongoDB Connection Error:", error.message);
  });
