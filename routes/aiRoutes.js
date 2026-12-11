// routes/aiRoutes.js
const express = require('express');
const axios = require('axios');
const multer = require('multer');
const FormData = require('form-data');
const { requireAuth } = require('./authRoutes');

const router = express.Router();
const PYTHON_API_URL = process.env.PYTHON_API_URL || 'http://localhost:8000'; 

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Chat Route (Public)
router.post('/chat', async (req, res) => {
    try {
        const { question, history } = req.body;
        const pythonResponse = await axios.post(`${PYTHON_API_URL}/query`, {
            question: question,
            history: history || []
        });
        res.json(pythonResponse.data);
    } catch (error) {
        const aiErrorDetail = error.response?.data?.detail || error.message;
        res.status(500).json({ error: `AI Service Error: ${aiErrorDetail}` });
    }
});

// Upload Document 
router.post('/upload', requireAuth, upload.single('document'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        const formData = new FormData();
        formData.append('file', req.file.buffer, {
            filename: req.file.originalname,
            contentType: req.file.mimetype
        });

        const pythonResponse = await axios.post(`${PYTHON_API_URL}/ingest`, formData, {
            headers: formData.getHeaders()
        });

        res.json(pythonResponse.data);
    } catch (error) {
        const aiErrorDetail = error.response?.data?.detail || error.message;
        res.status(500).json({ error: `AI Service Error: ${aiErrorDetail}` });
    }
});

// Get Documents 
router.get('/documents', requireAuth, async (req, res) => {
    try {
        const pythonResponse = await axios.get(`${PYTHON_API_URL}/documents`);
        res.json(pythonResponse.data);
    } catch (error) {
        const aiErrorDetail = error.response?.data?.detail || error.message;
        res.status(500).json({ error: `AI Service Error: ${aiErrorDetail}` });
    }
});

// Delete Document 
router.delete('/documents/:filename', requireAuth, async (req, res) => {
    try {
        const { filename } = req.params;
        const pythonResponse = await axios.delete(`${PYTHON_API_URL}/documents/${encodeURIComponent(filename)}`);
        res.json(pythonResponse.data);
    } catch (error) {
        const aiErrorDetail = error.response?.data?.detail || error.message;
        res.status(500).json({ error: `AI Service Error: ${aiErrorDetail}` });
    }
});

module.exports = router;
