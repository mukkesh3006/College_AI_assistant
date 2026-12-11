# ai_service.py
# Run this server using: uvicorn ai_service:app --port 8000 --reload

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pymongo import MongoClient
import pypdf
import docx
import io
import os
from google import genai
from dotenv import load_dotenv
from langchain_text_splitters import RecursiveCharacterTextSplitter

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Loading environment variables
load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
MONGO_URI = os.getenv("MONGO_URI")

if not GEMINI_API_KEY:
    raise ValueError("Missing GEMINI_API_KEY in environment variables")
if not MONGO_URI:
    raise ValueError("Missing MONGO_URI in environment variables")

client = genai.Client(api_key=GEMINI_API_KEY)

try:
    mongo_client = MongoClient(MONGO_URI)
    db = mongo_client["rag_database"]
    collection = db["documents"]
    collection.create_index([("text", "text")])
except Exception as e:
    print(f"MongoDB Connection Error: {e}")

class ChatRequest(BaseModel):
    question: str
    history: list 

def get_embedding(text: str):
    response = client.models.embed_content(
        model='gemini-embedding-001',
        contents=text,
    )
    return response.embeddings[0].values

def parse_document(file_content: bytes, filename: str) -> str:
    ext = os.path.splitext(filename.lower())[1]
    if ext == '.pdf':
        pdf_reader = pypdf.PdfReader(io.BytesIO(file_content))
        text = ""
        for page in pdf_reader.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
        return text
    elif ext == '.docx':
        doc = docx.Document(io.BytesIO(file_content))
        text = []
        for paragraph in doc.paragraphs:
            text.append(paragraph.text)
        for table in doc.tables:
            for row in table.rows:
                row_text = [cell.text for cell in row.cells]
                text.append(" | ".join(row_text))
        return "\n".join(text)
    elif ext in ['.txt', '.md']:
        return file_content.decode("utf-8", errors="ignore")
    else:
        raise ValueError(f"Unsupported file format: {ext}")

def split_text(text: str, chunk_size: int = 800, chunk_overlap: int = 200) -> list:
    """
    Spliting text into chunks of chunk_size with chunk_overlap using LangChain's RecursiveCharacterTextSplitter.
    """
    if not text or not text.strip():
        return []
    
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        length_function=len,
        separators=["\n\n", "\n", " ", ""]
    )
    return splitter.split_text(text)

@app.post("/ingest")
async def ingest_document(file: UploadFile = File(...)):
    try:
        file_content = await file.read()
        
        # 1. Parsing document text based on extension
        try:
            full_text = parse_document(file_content, file.filename)
        except ValueError as val_err:
            raise HTTPException(status_code=400, detail=str(val_err))
        
        if not full_text.strip():
            raise HTTPException(status_code=400, detail="Could not extract text from the document.")

        # 2. Chunking text recursively with overlap
        chunks = split_text(full_text, chunk_size=800, chunk_overlap=200)
        if not chunks:
            raise HTTPException(status_code=400, detail="Document contains insufficient text for chunking.")

        # 3. Clean existing chunks for this filename
        collection.delete_many({"filename": file.filename})

        # 4. Generate embeddings in batches of 50
        documents = []
        batch_size = 50
        for i in range(0, len(chunks), batch_size):
            batch_chunks = chunks[i:i+batch_size]
            response = client.models.embed_content(
                model='gemini-embedding-001',
                contents=batch_chunks,
            )
            embeddings = [emb.values for emb in response.embeddings]
            
            for chunk, vector in zip(batch_chunks, embeddings):
                documents.append({
                    "filename": file.filename,
                    "text": chunk,
                    "embedding": vector 
                })

        # 5.inserting to MongoDB
        if documents:
            collection.insert_many(documents)
            
        return {"message": f"Successfully processed and stored {len(chunks)} chunks from {file.filename}"}

    except HTTPException as http_exc:
        raise http_exc
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/query")
async def answer_question(req: ChatRequest):
    try:
        question_vector = get_embedding(req.question)
        context_texts = []
        
        try:
            results = collection.aggregate([
                {
                    "$vectorSearch": {
                        "index": "default",
                        "path": "embedding",
                        "queryVector": question_vector,
                        "numCandidates": 50,
                        "limit": 3 
                    }
                },
                {
                    "$project": {"text": 1, "_id": 0}
                }
            ])
            context_texts = [doc["text"] for doc in results]
        except Exception as search_err:
            print(f"⚠️ Vector search failed: {search_err}")

        # Fallback
        if not context_texts:
            try:
                results = collection.find(
                    {"$text": {"$search": req.question}},
                    {"text": 1, "_id": 0}
                ).limit(3)
                context_texts = [doc["text"] for doc in results]
            except Exception as text_err:
                print(f"⚠️ Text index search failed: {text_err}")
                words = [w for w in req.question.split() if len(w) > 3]
                if words:
                    regex_query = "|".join(words)
                    results = collection.find(
                        {"text": {"$regex": regex_query, "$options": "i"}},
                        {"text": 1, "_id": 0}
                    ).limit(3)
                    context_texts = [doc["text"] for doc in results]

        context = "\n---\n".join(context_texts)
        if not context:
            context = "No relevant information found in the uploaded documents."

        history_str = "\n".join(req.history) if req.history else "No previous history"
        
        system_instruction = """You are a helpful and polite AI assistant for a college project.
You answer user questions based on the provided document context when applicable.
If the user's question is a general greeting (like "hello", "hi", "how are you") or asking who you are, respond politely and explain that you are the College RAG Assistant here to answer questions about the uploaded documents.
If the user asks a question about the documents/project and the answer cannot be found in the provided context, politely explain that the current documents do not contain that information, rather than repeating a hardcoded phrase. Always maintain a helpful, supportive tone."""

        prompt = f"""
Provided Context:
{context}

Chat History:
{history_str}

User's Question: {req.question}
"""

        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=prompt,
            config={
                "system_instruction": system_instruction
            }
        )

        return {"answer": response.text}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/documents")
async def list_documents():
    try:
        filenames = collection.distinct("filename")
        return {"documents": filenames}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/documents/{filename}")
async def delete_document(filename: str):
    try:
        result = collection.delete_many({"filename": filename})
        return {"message": f"Successfully deleted {result.deleted_count} chunks for document '{filename}'"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

