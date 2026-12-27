
import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuth } from "./context/AuthContext";
import api from "./services/api";

function Feed() {
  const { user, logout } = useAuth();

  const [posts, setPosts] = useState([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState("");

  const [postImageFile, setPostImageFile] = useState(null);
  const [postText, setPostText] = useState("");
  const [postImage, setPostImage] = useState(null);

  const [commentText, setCommentText] = useState({});
  const [openComments, setOpenComments] = useState({});
  const [commentsByPost, setCommentsByPost] = useState({});
  const [commentsLoading, setCommentsLoading] = useState({});

  // NEW: Edit states
  const [editingPostId, setEditingPostId] = useState(null);
  const [editPostText, setEditPostText] = useState("");

  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editCommentText, setEditCommentText] = useState("");

  const [actionLoading, setActionLoading] = useState(false);

  // Get ID whether MongoDB returns an ObjectId or populated object
  const getId = (value) => {
    if (!value) return "";
    return String(value._id || value.id || value);
  };

  // Check post ownership
  const isMyPost = (post) => {
    return getId(post.user) === getId(user?.id);
  };

  // Check comment ownership
  const isMyComment = (comment) => {
    return getId(comment.user) === getId(user?.id);
  };

  // CREATE POST
  const createPost = async () => {
    if (!postText.trim() && !postImageFile) {
      alert("Please write something or select an image.");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("text", postText);

      if (postImageFile) {
        formData.append("image", postImageFile);
      }

      const response = await api.post("/posts", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      const post = response.data.post;

      const newPost = {
        ...post,
        id: post._id,
        handle: `@${post.username}`,
        avatar: post.username?.charAt(0).toUpperCase() || "🙂",
        time: new Date(post.createdAt).toLocaleString(),
        likesCount: post.likesCount ?? 0,
        commentsCount: post.commentsCount ?? 0,
        liked: false,
      };

      setPosts((prev) => [newPost, ...prev]);

      setPostText("");
      setPostImage(null);
      setPostImageFile(null);
    } catch (error) {
      console.error("Create Post Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to create post. Please try again."
      );
    }
  };

  // FETCH POSTS
  useEffect(() => {
    const fetchPosts = async () => {
      try {
        setFeedLoading(true);
        setFeedError("");

        const response = await api.get("/posts");

        setPosts(
          response.data.posts.map((post) => ({
            ...post,
            id: post._id,
            handle: `@${post.username}`,
            avatar: post.username?.charAt(0).toUpperCase() || "🙂",
            time: new Date(post.createdAt).toLocaleString(),
            likesCount: post.likesCount ?? post.likes?.length ?? 0,
            commentsCount:
              post.commentsCount ?? post.comments?.length ?? 0,
            liked: post.liked ?? false,
          }))
        );
      } catch (error) {
        console.error("Fetch Posts Error:", error);
        setFeedError("Unable to load posts. Please try again.");
      } finally {
        setFeedLoading(false);
      }
    };

    fetchPosts();
  }, [user?.id]);

  // LIKE / UNLIKE
  const toggleLike = async (postId) => {
    try {
      const response = await api.put(`/posts/${postId}/like`);

      const { likesCount, isLiked } = response.data;

      setPosts((prev) =>
        prev.map((post) =>
          getId(post._id) === getId(postId)
            ? {
                ...post,
                likesCount,
                liked: isLiked,
              }
            : post
        )
      );
    } catch (error) {
      console.error("Toggle Like Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to like post. Please try again."
      );
    }
  };

  // ADD COMMENT
  const addComment = async (postId) => {
    const text = commentText[postId]?.trim();

    if (!text) return;

    try {
      const response = await api.post(
        `/posts/${postId}/comments`,
        { text }
      );

      const newComment = response.data.comment;

      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: [
          ...(prev[postId] || []),
          newComment,
        ],
      }));

      setPosts((prev) =>
        prev.map((post) =>
          getId(post._id) === getId(postId)
            ? {
                ...post,
                commentsCount: response.data.commentsCount,
              }
            : post
        )
      );

      setCommentText((prev) => ({
        ...prev,
        [postId]: "",
      }));
    } catch (error) {
      console.error("Add Comment Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to add comment."
      );
    }
  };

  // FETCH COMMENTS
  const fetchComments = async (postId) => {
    try {
      setCommentsLoading((prev) => ({
        ...prev,
        [postId]: true,
      }));

      const response = await api.get(
        `/posts/${postId}/comments`
      );

      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: response.data.comments,
      }));
    } catch (error) {
      console.error("Fetch Comments Error:", error);
      alert("Unable to load comments.");
    } finally {
      setCommentsLoading((prev) => ({
        ...prev,
        [postId]: false,
      }));
    }
  };

  // ==================================
  // NEW: EDIT POST
  // ==================================

  const startEditPost = (post) => {
    setEditingPostId(getId(post._id));
    setEditPostText(post.text || "");
  };

  const cancelEditPost = () => {
    setEditingPostId(null);
    setEditPostText("");
  };

  const saveEditPost = async (postId) => {
    const post = posts.find(
      (item) => getId(item._id) === getId(postId)
    );

    if (!post) return;

    if (!editPostText.trim() && !post.image) {
      alert("A post must contain text or an image.");
      return;
    }

    try {
      setActionLoading(true);

      const response = await api.put(
        `/posts/${postId}`,
        { text: editPostText }
      );

      const updatedPost = response.data.post;

      setPosts((prev) =>
        prev.map((item) =>
          getId(item._id) === getId(postId)
            ? {
                ...item,
                ...updatedPost,
                id: updatedPost._id,
                likesCount:
                  item.likesCount ?? item.likes?.length ?? 0,
                commentsCount:
                  item.commentsCount ?? item.comments?.length ?? 0,
                liked: item.liked,
                handle: `@${updatedPost.username}`,
                avatar:
                  updatedPost.username?.charAt(0).toUpperCase() ||
                  "🙂",
              }
            : item
        )
      );

      cancelEditPost();

      alert("Post updated successfully!");
    } catch (error) {
      console.error("Edit Post Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to update post."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ==================================
  // NEW: DELETE POST
  // ==================================

  const deletePost = async (postId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this post?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);

      await api.delete(`/posts/${postId}`);

      setPosts((prev) =>
        prev.filter(
          (post) => getId(post._id) !== getId(postId)
        )
      );

      setCommentsByPost((prev) => {
        const updated = { ...prev };
        delete updated[postId];
        return updated;
      });

      setOpenComments((prev) => {
        const updated = { ...prev };
        delete updated[postId];
        return updated;
      });

      alert("Post deleted successfully!");
    } catch (error) {
      console.error("Delete Post Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to delete post."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ==================================
  // NEW: EDIT COMMENT
  // ==================================

  const startEditComment = (comment) => {
    setEditingCommentId(getId(comment._id));
    setEditCommentText(comment.text);
  };

  const cancelEditComment = () => {
    setEditingCommentId(null);
    setEditCommentText("");
  };

  const saveEditComment = async (postId, commentId) => {
    if (!editCommentText.trim()) {
      alert("Comment cannot be empty.");
      return;
    }

    try {
      setActionLoading(true);

      const response = await api.put(
        `/posts/${postId}/comments/${commentId}`,
        { text: editCommentText }
      );

      const updatedComment = response.data.comment;

      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).map((comment) =>
          getId(comment._id) === getId(commentId)
            ? updatedComment
            : comment
        ),
      }));

      cancelEditComment();

      alert("Comment updated successfully!");
    } catch (error) {
      console.error("Edit Comment Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to update comment."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ==================================
  // NEW: DELETE COMMENT
  // ==================================

  const deleteComment = async (postId, commentId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this comment?"
    );

    if (!confirmed) return;

    try {
      setActionLoading(true);

      const response = await api.delete(
        `/posts/${postId}/comments/${commentId}`
      );

      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).filter(
          (comment) => getId(comment._id) !== getId(commentId)
        ),
      }));

      setPosts((prev) =>
        prev.map((post) =>
          getId(post._id) === getId(postId)
            ? {
                ...post,
                commentsCount: response.data.commentsCount,
              }
            : post
        )
      );

      if (getId(editingCommentId) === getId(commentId)) {
        cancelEditComment();
      }

      alert("Comment deleted successfully!");
    } catch (error) {
      console.error("Delete Comment Error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to delete comment."
      );
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="app">

      {/* Navigation */}
      <header className="navbar">
        <div className="nav-container">
          <div className="logo">
            <span className="logo-icon">T</span>
            TaskPlanet
          </div>

          <div className="nav-search">
            <input placeholder="Search posts, people..." />
            <button>⌕</button>
          </div>

          <div className="nav-profile">
            <span>🔔</span>

            <span className="user-avatar" title={user?.username}>
              {user?.username?.charAt(0).toUpperCase() || "🙂"}
            </span>

            <button className="logout-button" onClick={logout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <main className="main-layout">

        {/* Left Sidebar */}
        <aside className="sidebar">
          <div className="sidebar-profile">
            <div className="profile-avatar">🙂</div>
            <h3>Welcome, {user?.username || "User"}!</h3>
            <p>{user?.email || "Social Community"}</p>
          </div>

          <div className="sidebar-menu">
            <div className="menu-item active">🏠 Home</div>
            <div className="menu-item">👥 Explore</div>
            <div className="menu-item">❤️ Liked Posts</div>
            <div className="menu-item">👤 My Profile</div>
          </div>
        </aside>

        {/* Social Feed */}
        <section className="feed">

          <div className="feed-heading">
            <div>
              <h1>Social Feed</h1>
              <p>Connect, share and discover with your community.</p>
            </div>

            <span className="online-badge">● Community</span>
          </div>

          {/* Create Post */}
          <div className="create-card">
            <h3>Create a Post</h3>

            <div className="create-input">
              <div className="user-avatar">
                {user?.username?.charAt(0).toUpperCase() || "🙂"}
              </div>

              <textarea
                placeholder="What's on your mind?"
                value={postText}
                onChange={(e) => setPostText(e.target.value)}
              />
            </div>

            {postImage && (
              <div className="image-preview">
                <img src={postImage} alt="Post preview" />

                <button
                  onClick={() => {
                    setPostImage(null);
                    setPostImageFile(null);
                  }}
                >
                  ✕
                </button>
              </div>
            )}

            <div className="create-footer">
              <label className="upload-button">
                🖼️ Photo

                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const file = e.target.files[0];

                    if (file) {
                      setPostImageFile(file);
                      setPostImage(URL.createObjectURL(file));
                    }
                  }}
                />
              </label>

              <button className="post-button" onClick={createPost}>
                Publish Post
              </button>
            </div>
          </div>

          {/* Feed Filters */}
          <div className="feed-filters">
            <button className="filter-active">All Posts</button>
            <button>For You</button>
            <button>Most Liked</button>
          </div>

          {/* Loading and Error */}
          {feedLoading && <p>Loading posts...</p>}

          {feedError && (
            <p className="error-message">{feedError}</p>
          )}

          {/* Posts */}
          {!feedLoading && posts.map((post) => (
            <article className="post-card" key={post.id}>

              <div className="post-header">
                <div className="post-user">
                  <div className="user-avatar">{post.avatar}</div>

                  <div>
                    <h4>{post.username}</h4>
                    <span>{post.handle} · {post.time}</span>
                  </div>
                </div>

                {/* Edit/Delete Post Options */}
                {isMyPost(post) && (
                  <div className="post-owner-actions">
                    <button
                      className="edit-button"
                      disabled={actionLoading}
                      onClick={() => startEditPost(post)}
                    >
                      ✏️ Edit
                    </button>

                    <button
                      className="delete-button"
                      disabled={actionLoading}
                      onClick={() => deletePost(post._id)}
                    >
                      🗑️ Delete
                    </button>
                  </div>
                )}
              </div>

              {/* Post Content / Edit Mode */}
              {editingPostId === getId(post._id) ? (
                <div className="edit-post-section">
                  <textarea
                    value={editPostText}
                    onChange={(e) =>
                      setEditPostText(e.target.value)
                    }
                    placeholder="Edit your post..."
                  />

                  <div className="edit-buttons">
                    <button
                      disabled={actionLoading}
                      onClick={() => saveEditPost(post._id)}
                    >
                      {actionLoading ? "Saving..." : "Save Changes"}
                    </button>

                    <button
                      disabled={actionLoading}
                      onClick={cancelEditPost}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p className="post-text">{post.text}</p>
              )}

              {post.image && (
                <img
                  className="post-image"
                  src={post.image}
                  alt="User post"
                />
              )}

              <div className="post-stats">
                <span>
                  ❤️ {post.likesCount ?? 0} Likes
                </span>

                <span>
                  💬 {post.commentsCount ?? 0} Comments
                </span>
              </div>

              <div className="post-actions">
                <button
                  className={post.liked ? "liked" : ""}
                  onClick={() => toggleLike(post._id)}
                >
                  {post.liked ? "❤️ Liked" : "♡ Like"}
                </button>

                <button
                  onClick={() => {
                    const isOpen = !!openComments[post._id];

                    setOpenComments((prev) => ({
                      ...prev,
                      [post._id]: !isOpen,
                    }));

                    if (!isOpen) {
                      fetchComments(post._id);
                    }
                  }}
                >
                  💬 Comment
                </button>

                <button
                  onClick={() =>
                    navigator.clipboard?.writeText(post.text || "")
                  }
                >
                  ↗ Share
                </button>
              </div>

              {/* Comments Section */}
              {openComments[post._id] && (
                <div className="comments-section">

                  {commentsLoading[post._id] ? (
                    <p>Loading comments...</p>
                  ) : (
                    (commentsByPost[post._id] || []).map(
                      (comment) => (
                        <div className="comment" key={comment._id}>

                          <div className="comment-content">
                            <strong>{comment.username}:</strong>

                            {editingCommentId === getId(comment._id) ? (
                              <div className="edit-comment-section">
                                <input
                                  value={editCommentText}
                                  onChange={(e) =>
                                    setEditCommentText(e.target.value)
                                  }
                                  placeholder="Edit your comment..."
                                />

                                <button
                                  disabled={actionLoading}
                                  onClick={() =>
                                    saveEditComment(
                                      post._id,
                                      comment._id
                                    )
                                  }
                                >
                                  Save
                                </button>

                                <button
                                  disabled={actionLoading}
                                  onClick={cancelEditComment}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <span> {comment.text}</span>
                            )}
                          </div>

                          {/* Edit/Delete Comment Options */}
                          {isMyComment(comment) && (
                            <div className="comment-owner-actions">

                              <button
                                disabled={actionLoading}
                                onClick={() =>
                                  startEditComment(comment)
                                }
                              >
                                ✏️ Edit
                              </button>

                              <button
                                disabled={actionLoading}
                                onClick={() =>
                                  deleteComment(
                                    post._id,
                                    comment._id
                                  )
                                }
                              >
                                🗑️ Delete
                              </button>

                            </div>
                          )}

                        </div>
                      )
                    )
                  )}

                  {/* Add Comment */}
                  <div className="comment-input">
                    <input
                      placeholder="Write a comment..."
                      value={commentText[post._id] || ""}
                      onChange={(e) =>
                        setCommentText((prev) => ({
                          ...prev,
                          [post._id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          addComment(post._id);
                        }
                      }}
                    />

                    <button
                      onClick={() => addComment(post._id)}
                    >
                      Send
                    </button>
                  </div>

                </div>
              )}

            </article>
          ))}

          {!feedLoading && posts.length === 0 && !feedError && (
            <div className="empty-feed">
              No posts yet. Be the first to share something!
            </div>
          )}

        </section>

        {/* Right Sidebar */}
        <aside className="right-sidebar">

          <div className="widget">
            <h3>🌟 Daily Social Rewards</h3>
            <p>Stay active and connect with the community!</p>
            <div className="reward-item">
              ✍️ Publish your first post
            </div>
            <div className="reward-item">
              ❤️ Like and comment on posts
            </div>
          </div>

          <div className="widget">
            <h3>🔥 Community</h3>
            <p>Share your thoughts and inspire others.</p>
          </div>

        </aside>

      </main>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<Feed />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
