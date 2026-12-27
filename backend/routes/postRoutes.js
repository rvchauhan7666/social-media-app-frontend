
const express = require("express");
const router = express.Router();

const {
  createPost,
  getPosts,
  toggleLike,
  addComment,
  getComments,
  editComment,
  deleteComment,
  editPost,
  deletePost,
} = require("../controllers/postController");

const authMiddleware = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");
const optionalAuthMiddleware = require("../middleware/optionalAuthMiddleware");
// Public feed
router.get("/", optionalAuthMiddleware, getPosts);

// Create post (login required)
router.post(
  "/",
  authMiddleware,
  upload.single("image"),
  createPost
);

// Like / Unlike post (login required)
router.put("/:postId/like", authMiddleware, toggleLike);

// Add comment (login required)
router.post("/:postId/comments", authMiddleware, addComment);

// Get comments (public)
router.get("/:postId/comments", getComments);
// Post edit and delete
router.put("/:postId", authMiddleware, editPost);
router.delete("/:postId", authMiddleware, deletePost);

// Comment edit and delete
router.put("/:postId/comments/:commentId", authMiddleware, editComment);
router.delete("/:postId/comments/:commentId", authMiddleware, deleteComment);

module.exports = router;
