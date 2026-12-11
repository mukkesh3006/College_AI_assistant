// public/js/chat.js
let chatHistory = [];
const chatBox = document.getElementById('chatBox');
const chatInput = document.getElementById('chatInput');

if (chatInput) {
    chatInput.addEventListener('keypress', function (e) {
        if (e.key === 'Enter') sendMessage();
    });
}

function appendMessage(text, sender) {
    const row = document.createElement('div');
    row.className = `message-row ${sender}`;
    
    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';

    if (sender === 'ai') {
        bubble.innerHTML = marked.parse(text);
    } else {
        bubble.textContent = text;
    }
    
    row.appendChild(bubble);
    chatBox.appendChild(row);
    chatBox.scrollTop = chatBox.scrollHeight;
}

async function sendMessage() {
    const question = chatInput.value.trim();
    
    if (!question) {
        chatInput.classList.add('shake-animation');
        setTimeout(() => chatInput.classList.remove('shake-animation'), 400);
        return; 
    }

    appendMessage(question, 'user');
    chatInput.value = '';

    const loadingId = 'loading-' + Date.now();
    const loadingRow = document.createElement('div');
    loadingRow.id = loadingId;
    loadingRow.className = 'message-row ai';
    loadingRow.innerHTML = `
        <div class="message-bubble thinking-bubble">
            <div class="thinking-dot"></div><div class="thinking-dot"></div><div class="thinking-dot"></div>
        </div>`;
    chatBox.appendChild(loadingRow);
    chatBox.scrollTop = chatBox.scrollHeight;

    try {
        const response = await fetch('/api/ai/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question, history: chatHistory })
        });
        const data = await response.json();

        const loader = document.getElementById(loadingId);
        if (loader) loader.remove();

        const answerText = data.answer || data.error || "No response generated.";
        appendMessage(answerText, 'ai');

        if (response.ok) {
            chatHistory.push(`User: ${question}`);
            chatHistory.push(`AI: ${answerText}`);
            if (chatHistory.length > 12) chatHistory = chatHistory.slice(-12);
        }
    } catch (error) {
        const loader = document.getElementById(loadingId);
        if (loader) loader.remove();
        appendMessage("Oops, I couldn't reach the server. Please check your connection and try again.", 'ai');
    }
}

// Check auth status and update nav menu labels on load
async function checkAuthStatus() {
    try {
        const response = await fetch('/api/auth/status');
        const data = await response.json();
        const navChatBtn = document.getElementById('navChatBtn');
        const navAdminBtn = document.getElementById('navAdminBtn');
        
        if (data.loggedIn) {
            if (navChatBtn) navChatBtn.textContent = 'Chat';
            if (navAdminBtn) {
                navAdminBtn.textContent = 'Dashboard';
                const parentLink = navAdminBtn.closest('a');
                if (parentLink) parentLink.setAttribute('href', '/admin');
            }
        } else {
            if (navChatBtn) navChatBtn.textContent = 'User Chat';
            if (navAdminBtn) {
                navAdminBtn.textContent = 'Admin Login';
                const parentLink = navAdminBtn.closest('a');
                if (parentLink) parentLink.setAttribute('href', '/login');
            }
        }
    } catch (e) {
        console.error('Error fetching auth status:', e);
    }
}
window.addEventListener('DOMContentLoaded', checkAuthStatus);

