import React, { useState, useEffect, useRef, useCallback } from 'react'
import './ChatBox.css'

const API_BASE = 'http://localhost:8000'
const WS_BASE = 'ws://localhost:8000'

function ChatBox() {
  const [input, setInput] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [messages, setMessages] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [currentResponse, setCurrentResponse] = useState('')
  const [thinkingStage, setThinkingStage] = useState(null)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const inputRef = useRef(null)
  const suggestionsRef = useRef(null)
  const inputSectionRef = useRef(null)
  const messagesEndRef = useRef(null)
  const debounceTimerRef = useRef(null)
  const wsRef = useRef(null)

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, currentResponse])

  // Scroll input into view when suggestions appear
  useEffect(() => {
    if (showSuggestions && suggestions.length > 0 && inputRef.current) {
      // Small delay to ensure DOM is updated
      setTimeout(() => {
        const inputRect = inputRef.current.getBoundingClientRect()
        const suggestionsHeight = 350 // Approximate height of suggestions dropdown
        const viewportHeight = window.innerHeight
        const inputBottom = inputRect.bottom
        const spaceNeeded = inputBottom + suggestionsHeight
        
        // If suggestions would be cut off, scroll window down
        if (spaceNeeded > viewportHeight) {
          const scrollAmount = spaceNeeded - viewportHeight + 20 // 20px padding
          window.scrollBy({
            top: scrollAmount,
            behavior: 'smooth'
          })
        }
      }, 150)
    }
  }, [showSuggestions, suggestions.length])

  // Debounced fetch suggestions
  const fetchSuggestions = useCallback(async (query) => {
    if (!query.trim()) {
      setSuggestions([])
      setShowSuggestions(false)
      setSelectedIndex(-1)
      return
    }

    try {
      const response = await fetch(`${API_BASE}/api/suggestions?query=${encodeURIComponent(query)}`)
      const data = await response.json()
      const fetchedSuggestions = data.suggestions || []
      setSuggestions(fetchedSuggestions)
      setShowSuggestions(fetchedSuggestions.length > 0)
      setSelectedIndex(-1)
    } catch (error) {
      console.error('Error fetching suggestions:', error)
      setSuggestions([])
      setShowSuggestions(false)
    }
  }, [])

  // Handle input change with debouncing
  const handleInputChange = (e) => {
    const value = e.target.value
    setInput(value)

    // Clear existing timer
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }

    // Set new timer for debouncing (300ms delay)
    debounceTimerRef.current = setTimeout(() => {
      fetchSuggestions(value)
    }, 300)
  }

  // Handle suggestion selection
  const selectSuggestion = (index) => {
    if (index >= 0 && index < suggestions.length) {
      setInput(suggestions[index])
      setShowSuggestions(false)
      setSuggestions([])
      setSelectedIndex(-1)
      inputRef.current?.focus()
    }
  }

  // Handle keyboard events
  const handleKeyDown = (e) => {
    if (showSuggestions && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((prev) => 
          prev < suggestions.length - 1 ? prev + 1 : prev
        )
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1))
      } else if (e.key === 'Enter' && selectedIndex >= 0) {
        e.preventDefault()
        selectSuggestion(selectedIndex)
      } else if (e.key === 'Escape') {
        e.preventDefault()
        setShowSuggestions(false)
        setSelectedIndex(-1)
      }
    }
  }

  // Handle form submit
  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!input.trim() || isLoading) return

    const userMessage = input.trim()
    setInput('')
    setShowSuggestions(false)
    setSuggestions([])
    setSelectedIndex(-1)
    setIsLoading(true)
    setCurrentResponse('')
    setThinkingStage(null)

    // Add user message to chat
    setMessages((prev) => [...prev, { type: 'user', content: userMessage }])

    // Connect to WebSocket
    try {
      const ws = new WebSocket(`${WS_BASE}/ws/chat`)
      wsRef.current = ws

      ws.onopen = () => {
        // Send query to backend
        ws.send(JSON.stringify({ query: userMessage }))
      }

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data)
        console.log('WebSocket message received:', data) // Debug log
        
        if (data.type === 'thinking') {
          // Update thinking stage
          console.log('Setting thinking stage:', data.stage, data.message)
          setThinkingStage({
            stage: data.stage,
            message: data.message
          })
        } else if (data.type === 'response_start') {
          // Clear thinking stage when response starts
          console.log('Response starting, clearing thinking stage')
          setThinkingStage(null)
          setCurrentResponse('')
        } else if (data.type === 'chunk') {
          setCurrentResponse((prev) => prev + data.content)
        } else if (data.type === 'done') {
          // Add complete response to messages
          setCurrentResponse((prev) => {
            setMessages((msgPrev) => {
              const newMessages = [...msgPrev]
              newMessages.push({ type: 'assistant', content: prev })
              return newMessages
            })
            return ''
          })
          setThinkingStage(null)
          setIsLoading(false)
          ws.close()
        }
      }

      ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        setMessages((prev) => [
          ...prev,
          { type: 'assistant', content: 'Error: Could not connect to server.' }
        ])
        setIsLoading(false)
      }

      ws.onclose = () => {
        wsRef.current = null
      }
    } catch (error) {
      console.error('Error connecting to WebSocket:', error)
      setMessages((prev) => [
        ...prev,
        { type: 'assistant', content: 'Error: Could not establish connection.' }
      ])
      setIsLoading(false)
    }
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
      }
      if (wsRef.current) {
        wsRef.current.close()
      }
    }
  }, [])

  // Handle click outside to close suggestions
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(event.target) &&
        inputRef.current &&
        !inputRef.current.contains(event.target)
      ) {
        setShowSuggestions(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])


  return (
    <div className={`chatbox-wrapper ${messages.length === 0 ? 'empty-state' : ''}`}>
      <div className="messages-container">
        {messages.map((message, index) => (
          <div key={index} className={`message ${message.type}`}>
            <div className="message-content">{message.content}</div>
          </div>
        ))}
        
        {isLoading && thinkingStage && !currentResponse && (
          <div className="message assistant thinking">
            <div className="message-content">
              <div className="thinking-indicator">
                <span className="thinking-dots">
                  <span></span>
                  <span></span>
                  <span></span>
                </span>
                <span className="thinking-text">{thinkingStage.message}</span>
              </div>
            </div>
          </div>
        )}
        
        {isLoading && currentResponse && (
          <div className="message assistant">
            <div className="message-content">
              {currentResponse}
              <span className="cursor">▊</span>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      <div ref={inputSectionRef} className={`input-section ${showSuggestions && suggestions.length > 0 ? 'has-suggestions' : ''}`}>
        <form onSubmit={handleSubmit} className="input-form">
          <div className="input-container-wrapper">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              onFocus={() => {
                if (suggestions.length > 0) {
                  setShowSuggestions(true)
                }
              }}
              placeholder={messages.length === 0 ? "Ask anything..." : "Ask a follow-up question..."}
              className="chat-input"
              disabled={isLoading}
              autoFocus
            />
            {showSuggestions && suggestions.length > 0 && (
              <div ref={suggestionsRef} className="suggestions-dropdown">
                {suggestions.map((suggestion, index) => (
                  <div
                    key={index}
                    className={`suggestion-item ${selectedIndex === index ? 'selected' : ''}`}
                    onClick={() => selectSuggestion(index)}
                    onMouseEnter={() => setSelectedIndex(index)}
                  >
                    <span className="suggestion-icon">🔍</span>
                    <span className="suggestion-text">{suggestion}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            type="submit"
            className="submit-button"
            disabled={!input.trim() || isLoading}
          >
            {isLoading ? (
              <span className="spinner">⟳</span>
            ) : (
              <span>→</span>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ChatBox

