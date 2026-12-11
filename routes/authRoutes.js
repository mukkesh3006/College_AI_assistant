// routes/authRoutes.js
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET; 
const GLOBAL_ADMIN_PASSWORD = process.env.GLOBAL_ADMIN_PASSWORD; 

if (!JWT_SECRET || !GLOBAL_ADMIN_PASSWORD) {
    console.error("🚨 FATAL ERROR: Missing JWT_SECRET or GLOBAL_ADMIN_PASSWORD.");
    process.exit(1);
}

// Admin Schema
const adminSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true }
});
const Admin = mongoose.model('Admin', adminSchema);

// Register Route
router.post('/register', async (req, res) => {
    try {
        const { username, password, globalPassword } = req.body;

        // Input validation
        if (!username || typeof username !== 'string' || username.trim().length < 3) {
            return res.status(400).json({ error: "Username must be at least 3 characters long." });
        }
        if (!password || typeof password !== 'string' || password.length < 6) {
            return res.status(400).json({ error: "Password must be at least 6 characters long." });
        }

        if (globalPassword !== GLOBAL_ADMIN_PASSWORD) {
            return res.status(403).json({ error: "Invalid Global Password. Registration denied." });
        }

        const existingAdmin = await Admin.findOne({ username: username.trim() });
        if (existingAdmin) {
            return res.status(400).json({ error: "Username already exists. Try a different one." });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newAdmin = new Admin({ username: username.trim(), password: hashedPassword });
        await newAdmin.save();

        res.status(201).json({ message: "Admin registered successfully! You can now log in." });
    } catch (error) {
        res.status(500).json({ error: `Server error during registration: ${error.message}` });
    }
});

// Login Route
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: "Username and password are required." });
        }

        const admin = await Admin.findOne({ username: username.trim() });
        if (!admin) {
            return res.status(401).json({ error: "Invalid username or password." });
        }

        const isMatch = await bcrypt.compare(password, admin.password);
        if (!isMatch) {
            return res.status(401).json({ error: "Invalid username or password." });
        }

        const token = jwt.sign({ adminId: admin._id, username: admin.username }, JWT_SECRET, { expiresIn: '2h' });
        
        // Seting the JWT token in an HttpOnly cookie
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 2 * 60 * 60 * 1000 // 2 hours
        });

        res.json({ message: "Login successful" });
    } catch (error) {
        res.status(500).json({ error: `Server error during login: ${error.message}` });
    }
});

// Logout Route
router.post('/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ message: "Logged out successfully" });
});

// Get Session Status Route
router.get('/status', (req, res) => {
    let token = req.cookies ? req.cookies.token : null;
    if (!token) {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        }
    }
    if (!token) {
        return res.json({ loggedIn: false });
    }
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        return res.json({ loggedIn: true, username: decoded.username });
    } catch (err) {
        return res.json({ loggedIn: false });
    }
});

// Delete Admin Account Route
router.delete('/delete-account', requireAuth, async (req, res) => {
    try {
        const adminId = req.admin.adminId;
        const result = await Admin.findByIdAndDelete(adminId);
        if (!result) {
            return res.status(404).json({ error: "Admin account not found." });
        }
        res.clearCookie('token');
        res.json({ message: "Admin account deleted successfully." });
    } catch (error) {
        res.status(500).json({ error: `Server error during account deletion: ${error.message}` });
    }
});

// Middleware to protect routes
function requireAuth(req, res, next) {
    // Read token from cookies or fallback to Authorization header
    let token = req.cookies ? req.cookies.token : null;

    if (!token) {
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.split(' ')[1];
        }
    }

    if (!token) {
        return res.status(401).json({ error: "Unauthorized. Please log in." });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.admin = decoded; 
        next(); 
    } catch (err) {
        return res.status(401).json({ error: "Invalid or expired session. Please log in again." });
    }
}

module.exports = router;
module.exports.requireAuth = requireAuth;

