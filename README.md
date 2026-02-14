# Perplexity-like Chat Interface

A chat interface similar to Perplexity with autocomplete suggestions and WebSocket-based streaming responses.

## Features

- 🔍 **Autocomplete Suggestions**: As you type, the interface suggests relevant sentences from a database of 500+ random sentences
- ⚡ **Debounced Search**: Suggestions are fetched with a 300ms debounce to optimize performance
- 💬 **WebSocket Streaming**: Real-time streaming responses via WebSocket connection
- 🎨 **Modern UI**: Beautiful, dark-themed interface with smooth animations

## Project Structure

```
perplexity-ui/
├── backend/
│   ├── main.py              # FastAPI backend server
│   ├── requirements.txt     # Python dependencies
│   └── data/
│       ├── sentences.txt    # 500+ random sentences for autocomplete
│       └── mock_responses.txt # Mock responses for chat
└── frontend/
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx
        └── components/
            └── ChatBox.jsx
```

## Setup Instructions

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Create a virtual environment (recommended):
```bash
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

3. Install dependencies:
```bash
pip install -r requirements.txt
```

4. Run the FastAPI server:
```bash
python main.py
```

The backend will be available at `http://localhost:8000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will be available at `http://localhost:5173`

## Usage

1. Start both the backend and frontend servers
2. Open `http://localhost:5173` in your browser
3. Start typing in the chat input - you'll see autocomplete suggestions appear
4. Click on a suggestion or type your own message
5. Press Enter or click the submit button to send
6. Watch the response stream in real-time via WebSocket

## API Endpoints

### GET `/api/suggestions?query=<text>`
Returns autocomplete suggestions based on the query string.

**Response:**
```json
{
  "suggestions": ["suggestion 1", "suggestion 2", ...]
}
```

### WebSocket `/ws/chat`
WebSocket endpoint for streaming chat responses.

**Send:**
```json
{
  "query": "your question here"
}
```

**Receive (streaming):**
```json
{
  "type": "chunk",
  "content": "word ",
  "done": false
}
```

**Final message:**
```json
{
  "type": "done",
  "content": "",
  "done": true
}
```

## Technologies Used

- **Backend**: FastAPI, WebSockets, Python
- **Frontend**: React 18, Vite
- **Styling**: CSS3 with modern animations

## Notes

- The autocomplete suggestions are fetched from `backend/data/sentences.txt`
- Mock responses are randomly selected from `backend/data/mock_responses.txt`
- Debouncing is set to 300ms to balance responsiveness and performance
- WebSocket responses are streamed word-by-word with a 50ms delay between words

