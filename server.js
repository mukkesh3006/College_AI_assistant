// server.js
const path = require('path');
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const authRoutes = require('./routes/authRoutes');
const aiRoutes = require('./routes/aiRoutes');

const app = express();

const port = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI; 
const JWT_SECRET = process.env.JWT_SECRET;

if (!MONGO_URI || !JWT_SECRET) {
    console.error("🚨 FATAL ERROR: Missing MONGO_URI or JWT_SECRET in environment variables.");
    process.exit(1); 
}

// Middleware
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public'))); 

// Database Connection
mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 })
    .then(() => console.log("✅ Node.js connected to MongoDB Atlas securely"))
    .catch(err => {
        console.error("❌ MongoDB Connection Error:", err.message);
    });

// Page guards middleware
const requirePageAuth = (req, res, next) => {
    const token = req.cookies ? req.cookies.token : null;
    if (!token) {
        return res.redirect('/login');
    }
    try {
        jwt.verify(token, JWT_SECRET);
        next();
    } catch (err) {
        res.clearCookie('token');
        return res.redirect('/login');
    }
};

const requirePageGuest = (req, res, next) => {
    const token = req.cookies ? req.cookies.token : null;
    if (!token) {
        return next();
    }
    try {
        jwt.verify(token, JWT_SECRET);
        return res.redirect('/admin');
    } catch (err) {
        res.clearCookie('token');
        return next();
    }
};

// --- ROUTE MOUNTING ---
// All requests starting with /api/auth go to authRoutes
app.use('/api/auth', authRoutes);

// All requests starting with /api/ai go to aiRoutes
app.use('/api/ai', aiRoutes);

// --- Serve Static Assets (CSS, JS) ---
app.use(express.static(path.join(__dirname, 'public')));

// --- PAGE ROUTES ---
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/login', requirePageGuest, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.get('/admin', requirePageAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin.html'));
});

app.listen(port, () => {
    console.log(`🚀 Secure Node.js Web Server running at http://localhost:${port}`);
});

