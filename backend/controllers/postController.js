
const Post = require("../models/Post");
const User = require("../models/User");
const cloudinary = require("../config/cloudinary");
const streamifier = require("streamifier");

// CREATE POST

exports.createPost = async (req, res) => {
  let uploadedImage;

  try {
    const { text } = req.body;

    // Check whether text or image is provided
    if (!text?.trim() && !req.file) {
      return res.status(400).json({
        message: "Please provide text or an image",
      });
    }

    // Find logged-in user
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    let imageUrl = "";

    // Upload image to Cloudinary if provided
    if (req.file) {
      uploadedImage = await uploadToCloudinary(req.file.buffer);
      imageUrl = uploadedImage.secure_url;
    }

    // Create post in MongoDB
    const post = await Post.create({
      user: user._id,
      username: user.username,
      text: text?.trim() || "",
      image: imageUrl,
    });

    res.status(201).json({
      message: "Post created successfully",
      post: {
        ...post.toObject(),
        likesCount: 0,
        commentsCount: 0,
      },
    });

  } catch (error) {
    console.error("Create Post Error:", error);

    // Remove uploaded image if database creation fails
    if (uploadedImage?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedImage.public_id);
      } catch (deleteError) {
        console.error("Cloudinary cleanup error:", deleteError);
      }
    }

    res.status(500).json({
      message: "Server error while creating post",
      error: error.message,
    });
  }
};


// GET ALL POSTS (PUBLIC FEED)


exports.getPosts = async (req, res) => {
  try {
    const posts = await Post.find()
      .populate("likes", "username profileImage")
      .sort({ createdAt: -1 })
      .lean();

    const userId = req.userId;

    const formattedPosts = posts.map((post) => ({
      ...post,

      likesCount: post.likes.length,
      commentsCount: post.comments.length,

      liked: userId
        ? post.likes.some(
            (person) =>
              person._id.toString() === userId.toString()
          )
        : false,
    }));

    res.status(200).json({
      message: "Posts fetched successfully",
      totalPosts: formattedPosts.length,
      posts: formattedPosts,
    });

  } catch (error) {
    console.error("Get Posts Error:", error);

    res.status(500).json({
      message: "Server error while fetching posts",
    });
  }
};


// LIKE / UNLIKE POST
exports.toggleLike = async (req, res) => {
  try {
    const { postId } = req.params;
    const userId = req.userId;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    const alreadyLiked = post.likes.some(
      (id) => id.toString() === userId.toString()
    );

    if (alreadyLiked) {
      post.likes.pull(userId);
    } else {
      post.likes.push(userId);
    }

    await post.save();

    res.status(200).json({
  message: alreadyLiked
    ? "Post unliked successfully"
    : "Post liked successfully",

  likesCount: post.likes.length,
  isLiked: !alreadyLiked,
  likes: post.likes,
});
  } catch (error) {
    console.error("Toggle Like Error:", error);

    res.status(500).json({
      message: "Server error while liking post",
    });
  }
};


 // ADD COMMENT
exports.addComment = async (req, res) => {
  try {
    const { postId } = req.params;
    const { text } = req.body;
    const userId = req.userId;

    if (!text || !text.trim()) {
      return res.status(400).json({
        message: "Comment cannot be empty",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    post.comments.push({
      user: user._id,
      username: user.username,
      text: text.trim(),
    });

    await post.save();

    const newComment = post.comments[post.comments.length - 1];

    res.status(201).json({
      message: "Comment added successfully",
      comment: newComment,
      commentsCount: post.comments.length,
    });

  } catch (error) {
    console.error("Add Comment Error:", error);

    res.status(500).json({
      message: "Server error while adding comment",
    });
  }
};


// GET COMMENTS
exports.getComments = async (req, res) => {
  try {
    const { postId } = req.params;

    const post = await Post.findById(postId).select("comments");

    if (!post) {
      return res.status(404).json({
        message: "Post not found",
      });
    }

    res.status(200).json({
      message: "Comments fetched successfully",
      commentsCount: post.comments.length,
      comments: post.comments,
    });

  } catch (error) {
    console.error("Get Comments Error:", error);

    res.status(500).json({
      message: "Server error while fetching comments",
    });
  }
};

const uploadToCloudinary = (fileBuffer) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "social-media-posts",
        resource_type: "image",
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        resolve(result);
      }
    );

    streamifier.createReadStream(fileBuffer).pipe(stream);
  });
};

// Edit Comment
exports.editComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;
    const { text } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({
        message: "Comment cannot be empty",
      });
    }

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const comment = post.comments.id(commentId);

    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    if (comment.user.toString() !== req.userId.toString()) {
      return res.status(403).json({
        message: "You can only edit your own comments",
      });
    }

    comment.text = text.trim();
    await post.save();

    return res.status(200).json({
      message: "Comment updated successfully",
      comment,
    });
  } catch (error) {
    console.error("Edit Comment Error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

// Delete Comment
exports.deleteComment = async (req, res) => {
  try {
    const { postId, commentId } = req.params;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    const comment = post.comments.id(commentId);

    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    if (comment.user.toString() !== req.userId.toString()) {
      return res.status(403).json({
        message: "You can only delete your own comments",
      });
    }

    comment.deleteOne();
    await post.save();

    return res.status(200).json({
      message: "Comment deleted successfully",
      commentsCount: post.comments.length,
    });
  } catch (error) {
    console.error("Delete Comment Error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

// Edit Post (text only; existing image is retained)
exports.editPost = async (req, res) => {
  try {
    const { postId } = req.params;
    const { text } = req.body;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    if (post.user.toString() !== req.userId.toString()) {
      return res.status(403).json({
        message: "You can only edit your own posts",
      });
    }

    if (typeof text !== "string") {
      return res.status(400).json({
        message: "Please provide post text",
      });
    }

    if (!text.trim() && !post.image) {
      return res.status(400).json({
        message: "A post must contain text or an image",
      });
    }

    post.text = text.trim();
    await post.save();

    return res.status(200).json({
      message: "Post updated successfully",
      post,
    });
  } catch (error) {
    console.error("Edit Post Error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

// Delete Post
exports.deletePost = async (req, res) => {
  try {
    const { postId } = req.params;

    const post = await Post.findById(postId);

    if (!post) {
      return res.status(404).json({ message: "Post not found" });
    }

    if (post.user.toString() !== req.userId.toString()) {
      return res.status(403).json({
        message: "You can only delete your own posts",
      });
    }

    await post.deleteOne();

    return res.status(200).json({
      message: "Post deleted successfully",
      postId,
    });
  } catch (error) {
    console.error("Delete Post Error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};