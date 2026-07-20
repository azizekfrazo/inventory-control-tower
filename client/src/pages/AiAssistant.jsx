import { useState, useRef, useEffect } from 'react'
import { sendAiMessage } from '../api/index'

function parseMarkdown(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>[\s\S]*?<\/li>\n?)+/g, m => `<ul style="margin:4px 0 4px 16px;list-style:disc">${m}</ul>`)
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(?!<[ul|li|p|strong])(.+)$/gm, (m) => m.trim() ? `<p>${m}</p>` : '')
    .replace(/<p><\/p>/g, '')
}

const SUGGESTED_PROMPTS = [
  'Which batches expire in the next 2 weeks?',
  'Which stockist has the highest financial exposure?',
  'How much cold chain inventory is at risk today?',
  'Which therapy area has the most expiry risk?',
  'Summarize the top actions I need to take today',
]

export default function AiAssistant() {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hi! I'm your inventory AI. Ask me about expiry risks, batch status, or redistribution options." }
  ])
  const [input,     setInput]   = useState('')
  const [loading,   setLoading] = useState(false)
  const [history,   setHistory] = useState([])
  const [showPrompts, setShowPrompts] = useState(true)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const send = async (text) => {
    const msg = (text || input).trim()
    if (!msg) return
    setShowPrompts(false)
    setMessages(prev => [...prev, { role: 'user', content: msg }])
    setInput('')
    setLoading(true)

    const outHistory = [...history, { role: 'user', content: msg }]

    try {
      const data = await sendAiMessage(msg, history.slice(-10))
      const reply = data.reply || data.message || 'No response.'
      setMessages(prev => [...prev, { role: 'assistant', content: reply }])
      setHistory([...outHistory, { role: 'assistant', content: reply }])
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: '⚠️ Error contacting AI service. Please try again.' }])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  return (
    <div className="flex flex-col bg-white rounded-card shadow-card overflow-hidden" style={{ height: 'calc(100vh - 140px)' }}>
      {/* Header */}
      <div className="px-6 py-4 border-b border-border shrink-0">
        <div className="font-semibold text-primary">AI Inventory Assistant</div>
        <div className="text-xs text-text-3">Powered by GPT-4o-mini · Knows your full inventory</div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[75%] px-4 py-3 rounded-xl text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-accent-lt text-accent font-medium'
                  : 'bg-page text-text-1 border border-border'
              }`}
            >
              {m.role === 'assistant'
                ? <span dangerouslySetInnerHTML={{ __html: parseMarkdown(m.content) }} />
                : m.content
              }
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-page border border-border px-4 py-3 rounded-xl text-sm text-text-3 animate-pulse">
              Thinking…
            </div>
          </div>
        )}

        {showPrompts && (
          <div className="flex flex-wrap gap-2 mt-2">
            {SUGGESTED_PROMPTS.map(p => (
              <button
                key={p}
                onClick={() => send(p)}
                className="text-xs px-3 py-1.5 rounded-badge border border-accent text-accent hover:bg-accent-lt transition-colors"
              >{p}</button>
            ))}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-6 py-4 border-t border-border flex gap-3 shrink-0">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about expiry risk, batches, redistribution…"
          className="flex-1 border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent text-text-1 placeholder:text-text-3"
        />
        <button
          onClick={() => send()}
          disabled={loading}
          className="bg-accent text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-[#006070] disabled:opacity-50 transition-colors"
        >
          Send
        </button>
      </div>
    </div>
  )
}
