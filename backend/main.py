from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import json
import asyncio
import random
from typing import List
import os

app = FastAPI()

# CORS middleware to allow frontend connections
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load sentences for autocomplete
SENTENCES_FILE = "data/sentences.txt"
MOCK_RESPONSES_FILE = "data/mock_responses.txt"

sentences = []
mock_responses = []

def load_data():
    """Load sentences and mock responses from files"""
    global sentences, mock_responses
    
    # Load sentences
    if os.path.exists(SENTENCES_FILE):
        with open(SENTENCES_FILE, "r", encoding="utf-8") as f:
            sentences = [line.strip() for line in f if line.strip()]
    else:
        sentences = []
    
    # Load mock responses
    if os.path.exists(MOCK_RESPONSES_FILE):
        with open(MOCK_RESPONSES_FILE, "r", encoding="utf-8") as f:
            mock_responses = [line.strip() for line in f if line.strip()]
    else:
        mock_responses = ["This is a default mock response."]

# Load data on startup
@app.on_event("startup")
async def startup_event():
    load_data()
    print(f"Loaded {len(sentences)} sentences and {len(mock_responses)} mock responses")

@app.get("/")
async def root():
    return {"message": "Perplexity-like Chat API"}

@app.get("/api/suggestions")
async def get_suggestions(query: str = ""):
    """
    Get autocomplete suggestions based on query.
    Debouncing should be handled on the frontend.
    """
    if not query or not sentences:
        return JSONResponse(content={"suggestions": []})
    
    query_lower = query.lower()
    # Filter sentences that contain the query
    matches = [
        sentence for sentence in sentences 
        if query_lower in sentence.lower()
    ]
    
    # Return top 10 matches
    suggestions = matches[:10]
    
    return JSONResponse(content={"suggestions": suggestions})

@app.websocket("/ws/chat")
async def websocket_chat(websocket: WebSocket):
    """
    WebSocket endpoint for chat responses.
    Simulates thinking process with stages, then streams the final response.
    """
    await websocket.accept()
    
    try:
        # Receive the message from client
        data = await websocket.receive_text()
        message = json.loads(data)
        user_query = message.get("query", "")
        
        # Thinking stages with descriptions
        thinking_stages = [
            {
                "stage": 1,
                "message": "Analyzing your question and gathering relevant information...",
                "duration": 3
            },
            {
                "stage": 2,
                "message": "Processing the data and identifying key insights...",
                "duration": 3
            },
            {
                "stage": 3,
                "message": "Synthesizing findings and preparing the response...",
                "duration": 3
            }
        ]
        
        # Simulate thinking stages
        for stage_info in thinking_stages:
            # Send thinking stage message
            await websocket.send_json({
                "type": "thinking",
                "stage": stage_info["stage"],
                "message": stage_info["message"],
                "done": False
            })
            
            # Wait for the stage duration
            await asyncio.sleep(stage_info["duration"])
        
        # Select a random mock response
        response_text = random.choice(mock_responses) if mock_responses else "This is a mock response."
        
        # Send start of response message
        await websocket.send_json({
            "type": "response_start",
            "content": "",
            "done": False
        })
        
        # Stream the response token by token (simulating streaming)
        words = response_text.split()
        for i, word in enumerate(words):
            # Send each word with a small delay to simulate streaming
            chunk = {
                "type": "chunk",
                "content": word + (" " if i < len(words) - 1 else ""),
                "done": False
            }
            await websocket.send_json(chunk)
            await asyncio.sleep(0.05)  # Small delay between words
        
        # Send completion message
        await websocket.send_json({
            "type": "done",
            "content": "",
            "done": True
        })
        
    except WebSocketDisconnect:
        print("Client disconnected")
    except Exception as e:
        print(f"WebSocket error: {e}")
        await websocket.close()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

