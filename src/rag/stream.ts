import type { Citation, Turn } from './types';

export async function streamAnswer(question: string, sources: Citation[], history: Turn[], token: string, onText: (text: string) => void) {
  const response = await fetch('/api/answer-stream', { method: 'POST', headers: {
    'Content-Type': 'application/json', Authorization: 'Bearer ' + token
  }, body: JSON.stringify({ question, sources, history }) });
  if (!response.ok || !response.body) throw new Error('The answer service is unavailable.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '', text = '';
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      const part = JSON.parse(data).choices?.[0]?.delta?.content;
      if (typeof part === 'string') { text += part; onText(text); }
    }
    if (done) break;
  }
  if (!text.trim()) throw new Error('The model returned an empty answer.');
  return text;
}
