
# College AI Assistance — RAG Knowledge Assistant

A document-grounded AI assistant that helps students get accurate answers from college documents using Retrieval-Augmented Generation (RAG).

Administrators can upload college documents, and students can ask questions through an interactive chat interface. The application uses Google Gemini for embeddings and answer generation, with MongoDB Atlas Vector Search for retrieving relevant information.

## Features

### User Chat
- Ask questions about uploaded college documents.
- Conversational interface with chat history.
- AI-generated answers grounded in retrieved document content.
- Markdown-formatted responses.

### Admin Dashboard
- Administrator registration and login.
- JWT-based authentication.
- Upload PDF, DOCX, TXT and Markdown documents.
- Upload multiple documents.
- View uploaded documents.
- Delete documents and their associated embeddings.

### Retrieval-Augmented Generation (RAG)
- Extract text from uploaded documents.
- Split documents into chunks of 800 characters with 200-character overlap.
- Generate embeddings using Gemini.
- Store embeddings in MongoDB.
- Retrieve the three most relevant document chunks.
- Use MongoDB text search and regex search as fallback mechanisms.
- Generate contextual answers using Gemini 2.5 Flash.

## System Architecture

```mermaid
flowchart TD
    A[Admin uploads document] --> B[Node.js Express Server]
    B --> C[Python FastAPI Service]
    C --> D[Extract document text]
    D --> E[Split into chunks]
    E --> F[Generate Gemini embeddings]
    F --> G[(MongoDB Atlas)]

    H[Student asks question] --> I[Chat Interface]
    I --> J[Express API]
    J --> K[Python Query Service]
    K --> L[Generate question embedding]
    L --> M[Retrieve relevant chunks]
    M --> N[Build contextual prompt]
    N --> O[Gemini 2.5 Flash]
    O --> P[Return AI response]
```

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js, Express |
| AI Service | Python, FastAPI |
| LLM | Google Gemini 2.5 Flash |
| Embedding Model | Gemini Embedding 001 |
| Vector Database | MongoDB Atlas |
| Document Processing | PyPDF, python-docx |
| Text Chunking | LangChain Text Splitters |
| Authentication | JWT, bcrypt |
| HTTP Communication | Axios |

## Project Structure

```text
college-ai-assistance/
│
├── ai_service.py
├── server.js
├── package.json
├── package-lock.json
│
├── routes/
│   ├── aiRoutes.js
│   └── authRoutes.js
│
├── views/
│   ├── index.html
│   ├── login.html
│   └── admin.html
│
├── public/
│   ├── css/
│   │   └── style.css
│   │
│   └── js/
│       ├── admin.js
│       ├── auth.js
│       └── chat.js
│
└── README.md
```

## How the Application Works

### 1. Document Upload
An administrator logs into the dashboard and uploads college-related documents.

Supported formats:
- PDF
- DOCX
- TXT
- Markdown

### 2. Text Extraction
The Python FastAPI service extracts text from the uploaded documents.

### 3. Text Chunking
Extracted text is divided into smaller chunks.

Configuration:
- Chunk size: 800 characters
- Chunk overlap: 200 characters

### 4. Embedding Generation
Google Gemini converts each text chunk into a numerical vector representation using the `gemini-embedding-001` model.

### 5. Vector Storage
The generated embeddings and corresponding document text are stored in MongoDB.

### 6. Semantic Search
When a user asks a question:
1. The question is converted into an embedding.
2. MongoDB Atlas Vector Search retrieves relevant chunks.
3. Text search and regex search are used as fallbacks if necessary.

### 7. Answer Generation
The retrieved document passages, user question and recent conversation history are passed to Gemini 2.5 Flash.

The model generates an answer based on the retrieved context.

## Installation and Setup

### Prerequisites

- Node.js 18 or later
- Python 3.10 or later
- MongoDB Atlas account
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd college-ai-assistance
```

### 2. Install Node.js Dependencies

```bash
npm install
```

### 3. Create a Python Virtual Environment

Linux / macOS:

```bash
python3 -m venv .venv
source .venv/bin/activate
```

Windows:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```

### 4. Install Python Dependencies

```bash
pip install fastapi "uvicorn[standard]" python-multipart pymongo pypdf python-docx google-genai python-dotenv langchain-text-splitters
```

### 5. Configure Environment Variables

Create a `.env` file in the root directory.

```env
PORT=3000

MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/<database>

JWT_SECRET=<your-secret-key>

GLOBAL_ADMIN_PASSWORD=<admin-registration-secret>

PYTHON_API_URL=http://localhost:8000

GEMINI_API_KEY=<your-gemini-api-key>
```

Never upload your `.env` file or expose API keys publicly.

### 6. Configure MongoDB Atlas

Create a MongoDB Atlas database.

The RAG service uses:

- Database: `rag_database`
- Collection: `documents`
- Vector index: `default`
- Vector field: `embedding`
- Similarity: Cosine

Configure the vector index dimensions to match the output dimensions of the selected embedding model.

The application also uses a text index on the `text` field for fallback retrieval.

### 7. Start the Python AI Service

Activate the Python virtual environment and execute:

```bash
uvicorn ai_service:app --host 0.0.0.0 --port 8000 --reload
```

Python service:

```text
http://localhost:8000
```

### 8. Start the Node.js Server

Open another terminal:

```bash
node server.js
```

Web application:

```text
http://localhost:3000
```

## Application Usage

### Administrator

1. Open `http://localhost:3000/login`.
2. Register using a username, password and global admin registration secret.
3. Log in.
4. Open the admin dashboard.
5. Upload college documents.
6. View or delete uploaded documents.

### Student

1. Open `http://localhost:3000/`.
2. Enter a question about college information.
3. The application retrieves relevant document passages.
4. Gemini generates an answer using the retrieved information.

## API Endpoints

### Express API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register administrator |
| POST | `/api/auth/login` | Administrator login |
| POST | `/api/auth/logout` | Administrator logout |
| GET | `/api/auth/status` | Check authentication |
| DELETE | `/api/auth/delete-account` | Delete admin account |
| POST | `/api/ai/chat` | Ask AI questions |
| POST | `/api/ai/upload` | Upload documents |
| GET | `/api/ai/documents` | List uploaded documents |
| DELETE | `/api/ai/documents/:filename` | Delete document |

### Python FastAPI

| Method | Endpoint | Description |
|---|---|---|
| POST | `/ingest` | Extract, chunk and embed documents |
| POST | `/query` | Retrieve information and generate answers |
| GET | `/documents` | List ingested documents |
| DELETE | `/documents/{filename}` | Delete document chunks |

## RAG Workflow

The project follows a Retrieval-Augmented Generation architecture.

Instead of relying only on the language model's pretrained knowledge, the system retrieves relevant information from uploaded college documents before generating an answer.

This helps the assistant provide document-grounded responses and explain when relevant information is unavailable in the uploaded material.

## Limitations

- The system depends on uploaded documents for college-specific information.
- Scanned PDFs requiring OCR are not supported by the current implementation.
- Retrieval quality depends on document quality and embedding relevance.
- MongoDB Atlas Vector Search requires a properly configured vector index.
- Chat history is maintained in browser memory and is not stored as persistent conversation records.
- The application currently uses Gemini models and requires a valid API key.
- The Python service should be secured appropriately before public deployment.

## Future Improvements

- Support OCR for scanned documents.
- Add source citations and document references to answers.
- Implement persistent student conversation history.
- Add role-based access control.
- Support more document formats.
- Improve retrieval with hybrid search and reranking.
- Add feedback-based answer evaluation.
- Deploy the application using cloud infrastructure.

## License

This project was developed for educational and academic purposes.
