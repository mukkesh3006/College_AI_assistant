// public/js/admin.js

window.onload = () => {
    loadDocumentsList();
};

// 2. Logout function
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try {
        await fetch('/api/auth/logout', { method: 'POST' });
    } catch (error) {
        console.error("Logout request failed", error);
    }
    window.location.href = '/login';
});

// 3. Document Management List
async function loadDocumentsList() {
    const container = document.getElementById('docListContainer');
    container.innerHTML = '<div class="no-docs">Loading uploaded files...</div>';

    try {
        const response = await fetch('/api/ai/documents');
        const data = await response.json();

        if (!response.ok) {
            if (response.status === 401) {
                window.location.href = '/login';
                return;
            }
            throw new Error(data.error || "Failed to load list");
        }

        container.innerHTML = '';
        if (!data.documents || data.documents.length === 0) {
            container.innerHTML = '<div class="no-docs">No documents uploaded yet.</div>';
            return;
        }

        data.documents.forEach(filename => {
            const item = document.createElement('div');
            item.className = 'doc-item';
            item.innerHTML = `
                <div class="doc-info">
                    <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    <span class="doc-name">${escapeHtml(filename)}</span>
                </div>
                <button class="doc-delete-btn" onclick="deleteDocument('${escapeHtml(filename)}')">
                    <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                </button>
            `;
            container.appendChild(item);
        });
    } catch (error) {
        container.innerHTML = `<div class="no-docs" style="color:red;">Error: ${error.message}</div>`;
    }
}

async function deleteDocument(filename) {
    if (!confirm(`Delete "${filename}" and its embeddings?`)) return;
    
    try {
        const response = await fetch(`/api/ai/documents/${encodeURIComponent(filename)}`, {
            method: 'DELETE'
        });
        if (response.status === 401) {
            window.location.href = '/login';
            return;
        }
        loadDocumentsList();
    } catch (error) {
        alert("Failed to delete document.");
    }
}

function escapeHtml(text) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return text.replace(/[&<>"']/g, m => map[m]);
}

const documentInput = document.getElementById('documentInput');
const uploadZone = document.getElementById('uploadZone');
const fileSelectedBox = document.getElementById('fileSelectedBox');
const selectedFileName = document.getElementById('selectedFileName');
const processBtn = document.getElementById('processBtn');
const uploadStatus = document.getElementById('uploadStatus');
const uploadProgressContainer = document.getElementById('uploadProgressContainer');

uploadZone.addEventListener('click', () => documentInput.click());

documentInput.addEventListener('change', (e) => {
    const files = e.target.files;
    if (files.length > 0) {
        selectedFileName.textContent = files.length === 1 ? files[0].name : `${files.length} files selected`;
        fileSelectedBox.style.display = 'flex';
        processBtn.style.display = 'block';
        uploadStatus.style.display = 'none';

        uploadProgressContainer.innerHTML = '';
        uploadProgressContainer.style.display = 'flex';
        
        Array.from(files).forEach((file, index) => {
            const row = document.createElement('div');
            row.className = 'progress-row';
            row.id = `progress-row-${index}`;
            row.innerHTML = `
                <span class="file-name">${escapeHtml(file.name)}</span>
                <span class="file-status pending" id="file-status-${index}">Pending</span>
            `;
            uploadProgressContainer.appendChild(row);
        });
    } else {
        fileSelectedBox.style.display = 'none';
        processBtn.style.display = 'none';
        uploadProgressContainer.style.display = 'none';
    }
});

document.getElementById('uploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const files = documentInput.files;
    if (files.length === 0) return;

    processBtn.disabled = true;
    processBtn.textContent = 'Uploading...';
    fileSelectedBox.style.display = 'none';

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const statusElement = document.getElementById(`file-status-${i}`);
        
        if (statusElement) {
            statusElement.textContent = 'Uploading...';
            statusElement.className = 'file-status uploading';
        }

        const formData = new FormData();
        formData.append('document', file);

        try {
            const response = await fetch('/api/ai/upload', {
                method: 'POST',
                body: formData
            });

            if (response.status === 401) {
                window.location.href = '/login';
                return;
            }

            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Ingestion failed');

            if (statusElement) {
                statusElement.textContent = 'Ingested ✅';
                statusElement.className = 'file-status success';
            }
        } catch (error) {
            if (statusElement) {
                statusElement.textContent = `Failed ❌: ${error.message}`;
                statusElement.className = 'file-status failed';
            }
        }
    }


    documentInput.value = '';
    processBtn.style.display = 'none';
    processBtn.disabled = false;
    processBtn.textContent = 'Upload';
    
    // Refresh documents list
    loadDocumentsList();
});

document.getElementById('deleteAccountBtn').addEventListener('click', async () => {
    if (!confirm("Are you sure you want to permanently delete your admin account? This action cannot be undone.")) {
        return;
    }
    
    try {
        const response = await fetch('/api/auth/delete-account', {
            method: 'DELETE'
        });
        
        if (response.ok) {
            alert("Your admin account has been deleted successfully.");
            window.location.href = '/login';
        } else {
            const data = await response.json();
            alert(`Failed to delete account: ${data.error || 'Server error'}`);
        }
    } catch (error) {
        alert(`Error communicating with server: ${error.message}`);
    }
});

window.addEventListener('DOMContentLoaded', () => {
    const navChatBtn = document.getElementById('navChatBtn');
    const navAdminBtn = document.getElementById('navAdminBtn');
    if (navChatBtn) navChatBtn.textContent = 'Chat';
    if (navAdminBtn) navAdminBtn.textContent = 'Dashboard';
});
