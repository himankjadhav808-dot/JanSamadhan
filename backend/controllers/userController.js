const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const { User } = require('../models');
const { Issue } = require('../models');
const { Resolution } = require('../models');
const asyncHandler = require('../utils/asyncHandler');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

exports.getUserProfile = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400);
    throw new Error('Invalid user id');
  }

  const user = await User.findById(id).select('name publicId avatarUrl totalPoints role');

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  let activityFeed = [];
  let issuesRaised = 0;
  let issuesResolved = 0;
  let problemsSolved = 0;
  let totalUpvotesReceived = 0;

  if (user.role === 'citizen') {
    const reportedIssues = await Issue.find({ reporterId: id })
      .select('_id originalImageUrl title description category status createdAt upvotes downvotes')
      .populate('resolution')
      .sort({ createdAt: -1 });

    activityFeed = reportedIssues.map(issue => issue.toObject());
    issuesRaised = reportedIssues.length;
    problemsSolved = reportedIssues.filter((issue) => issue.status === 'Solved').length;
    issuesResolved = 0;
    
    // Calculate total upvotes received across all issues
    totalUpvotesReceived = reportedIssues.reduce((sum, issue) => {
      return sum + (Array.isArray(issue.upvotes) ? issue.upvotes.length : 0);
    }, 0);
  } else if (user.role === 'sub-admin' || user.role === 'super-admin') {
    const resolutions = await Resolution.find({ authorityId: id })
      .populate({
        path: 'issueId',
        select: '_id originalImageUrl title description category status createdAt upvotes downvotes',
      })
      .sort({ createdAt: -1 });

    activityFeed = resolutions
      .filter((res) => res.issueId)
      .map((res) => ({
        ...res.issueId.toObject(),
        resolutionImageUrl: res.resolutionImageUrl,
        resolvedAt: res.createdAt,
      }));

    issuesResolved = resolutions.length;
    problemsSolved = resolutions.filter((res) => res.issueId?.status === 'Solved').length;
    issuesRaised = 0;
    
    // For authorities, calculate upvotes on issues they resolved
    totalUpvotesReceived = resolutions.reduce((sum, res) => {
      if (res.issueId && Array.isArray(res.issueId.upvotes)) {
        return sum + res.issueId.upvotes.length;
      }
      return sum;
    }, 0);
  }

  res.status(200).json({
    success: true,
    user: {
      ...user.toObject(),
      issuesRaised,
      issuesResolved,
      problemsSolved,
      totalUpvotesReceived,
    },
    activityFeed,
  });
});

// ---------------------------------------------------------------------------
// PUT /api/user/profile  — update name and/or avatarUrl
// Avatar policy (no custom photo uploads):
//   • '' / null  → reset to the initials badge
//   • data:image/svg+xml → DiceBear Bitmoji-style preset (≤ 20 KB)
//   • https://… → Google profile picture only (≤ 2 KB)
// Anything else (data:image/png, jpeg, gif, http, arbitrary strings) is
// rejected with a 400.
// ---------------------------------------------------------------------------
const isValidAvatarUrl = (value) => {
  if (value === '' || value === null || value === undefined) return true; // reset
  if (typeof value !== 'string') return false;
  if (value.startsWith('data:image/svg+xml')) return value.length <= 20000;
  if (/^https:\/\//i.test(value)) return value.length <= 2048;
  return false;
};

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, avatarUrl } = req.body;

  if (!name || name.trim().length < 2) {
    res.status(400);
    throw new Error('Name must be at least 2 characters');
  }

  if (!isValidAvatarUrl(avatarUrl)) {
    res.status(400);
    throw new Error(
      'Invalid avatar. Choose one of the built-in illustrated avatars or reset to initials.'
    );
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  user.name = name.trim();
  // Coerce undefined → '' (reset) so the initials badge shows
  if (avatarUrl !== undefined) user.avatarUrl = avatarUrl;

  await user.save();

  const doc = user.toObject();
  doc.hasLocalPassword = Boolean(user.password);
  delete doc.password;
  delete doc.resetPasswordToken;
  delete doc.resetPasswordExpires;
  delete doc.otpCode;
  delete doc.otpExpires;

  res.status(200).json({ success: true, user: doc });
});

// ---------------------------------------------------------------------------
// PUT /api/users/change-password  — verify current, hash and save new
// ---------------------------------------------------------------------------
exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    res.status(400);
    throw new Error('Current password and new password are required');
  }

  if (newPassword.length < 8) {
    res.status(400);
    throw new Error('New password must be at least 8 characters');
  }

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Google-only accounts have no password hash — they must use setPassword instead
  if (!user.password) {
    res.status(400);
    throw new Error(
      'This account has no local password yet. Use "Set Local Password" to add one.'
    );
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    res.status(401);
    throw new Error('Current password is incorrect');
  }

  user.password = newPassword; // pre-save hook hashes it
  await user.save();

  res.status(200).json({ success: true, message: 'Password updated successfully.' });
});

// ---------------------------------------------------------------------------
// POST /api/users/set-password
// First-time local password for Google-linked accounts that have no password.
// No currentPassword required — the Google credential already proves identity.
// ---------------------------------------------------------------------------
exports.setPassword = asyncHandler(async (req, res) => {
  const { newPassword, confirmPassword } = req.body;

  if (!newPassword || !confirmPassword) {
    res.status(400);
    throw new Error('newPassword and confirmPassword are required');
  }

  if (newPassword.length < 8) {
    res.status(400);
    throw new Error('Password must be at least 8 characters');
  }

  if (newPassword !== confirmPassword) {
    res.status(400);
    throw new Error('Passwords do not match');
  }

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Guard: this endpoint is only for accounts that genuinely have no password yet.
  // If a password already exists, the client should use change-password instead.
  if (user.password) {
    res.status(400);
    throw new Error(
      'A local password already exists. Use "Change Password" to update it.'
    );
  }

  user.password = newPassword; // pre-save hook hashes it
  await user.save();

  // Return the updated user object so the frontend can refresh hasLocalPassword in state
  const doc = user.toObject();
  doc.hasLocalPassword = true;
  delete doc.password;

  res.status(200).json({
    success: true,
    message: 'Local password set. You can now sign in with email and password.',
    user: doc,
  });
});

// ---------------------------------------------------------------------------
// POST /api/users/reset-password-google
// Set OR reset the local password for a Google-linked account by re-verifying
// a fresh Google access token via the userinfo endpoint.
// No currentPassword required — Google verification proves identity.
// Works whether a password hash already exists or not.
// ---------------------------------------------------------------------------
exports.resetPasswordWithGoogle = asyncHandler(async (req, res) => {
  const { googleAccessToken, newPassword, confirmPassword } = req.body;

  if (!googleAccessToken || !newPassword || !confirmPassword) {
    res.status(400);
    throw new Error('googleAccessToken, newPassword, and confirmPassword are required');
  }

  if (newPassword.length < 8) {
    res.status(400);
    throw new Error('Password must be at least 8 characters');
  }

  if (newPassword !== confirmPassword) {
    res.status(400);
    throw new Error('Passwords do not match');
  }

  // Verify the access token by calling Google's userinfo endpoint.
  // This confirms the token is valid and returns the authenticated email.
  let googleEmail;
  try {
    const response = await fetch(
      `https://www.googleapis.com/oauth2/v3/userinfo`,
      { headers: { Authorization: `Bearer ${googleAccessToken}` } }
    );
    if (!response.ok) throw new Error('Userinfo request failed');
    const info = await response.json();
    googleEmail = info.email;
  } catch {
    res.status(401);
    throw new Error('Google verification failed — please try again');
  }

  if (!googleEmail) {
    res.status(401);
    throw new Error('Google did not return an email address');
  }

  // The verified Google email must match the authenticated user's email.
  if (googleEmail.toLowerCase().trim() !== (req.user.email || '').toLowerCase().trim()) {
    res.status(403);
    throw new Error('Google account email does not match your JanSamadhan account');
  }

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Set the password unconditionally — covers both first-time set and reset
  user.password = newPassword; // pre-save hook hashes it
  await user.save();

  const doc = user.toObject();
  doc.hasLocalPassword = true;
  delete doc.password;

  res.status(200).json({
    success: true,
    message: 'Password updated successfully. You can now sign in with Google or email & password.',
    user: doc,
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/user/account  — permanently delete the authenticated user
// ---------------------------------------------------------------------------
exports.deleteAccount = asyncHandler(async (req, res) => {
  await User.findByIdAndDelete(req.user._id);
  res.status(200).json({ success: true, message: 'Account permanently deleted.' });
});
