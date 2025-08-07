// server.js
require('dotenv').config();
const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const cors = require('cors');
const app = express();
app.use(cors({
  origin: 'https://julianbullmagic.github.io', // Replace with your GitHub Pages URL
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type']
}));
// Middleware
app.use(express.json());

// Initialize Supabase
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('⚠️ Missing Supabase credentials');
}
if (!OPENAI_API_KEY) {
  console.error('⚠️ Missing OpenAI API key');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// === GET /vocab ===
app.get('/vocab', async (req, res) => {
  try {
const { data, error } = await supabase
  .from('spanish_vocab')
  .select('*')
  .order('created_at', { ascending: false }); // Newest first    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    console.error('Supabase error:', err);
    res.status(500).json({ success: false, error: 'Failed to load vocabulary' });
  }
});

// === POST /vocab ===
app.post('/vocab', async (req, res) => {
  const { word, translation } = req.body;
  if (!word || !translation) {
    return res.status(400).json({ success: false, error: 'Missing word or translation' });
  }
  try {
    const { data, error } = await supabase.from('spanish_vocab').insert([{ word, translation }]);
    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    console.error('Supabase insert error:', err);
    res.status(500).json({ success: false, error: 'Failed to add word' });
  }
});

// === POST /ai/generate ===
app.post('/ai/generate', async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: 'Missing prompt' });
  }
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' }
      })
    });

    if (!response.ok) {
      const err = await response.json();
      return res.status(500).json({ error: 'OpenAI API error', details: err });
    }

    const data = await response.json();
    res.json({ text: data.choices[0].message.content });
  } catch (err) {
    console.error('AI generation error:', err);
    res.status(500).json({ error: 'Failed to generate response' });
  }
});

// === Start Server ===
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
  console.log(`🔧 API: http://localhost:${PORT}/vocab`);
});