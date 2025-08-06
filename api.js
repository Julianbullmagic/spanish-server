// netlify/functions/api.js
const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const fetch = require('node-fetch');
require('dotenv').config();
const app = express();

// Parse JSON bodies
app.use(express.json());

// Initialize Supabase client
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
console.log(process.env.SUPABASE_URL)
if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('⚠️ Missing Supabase credentials');
}
if (!OPENAI_API_KEY) {
  console.error('⚠️ Missing OpenAI API key');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// === ROUTE 1: Get all vocabulary ===
app.get('/vocab', async (req, res) => {
  try {
    const { data, error } = await supabase.from('spanish_vocab').select('*').order('created_at');
    if (error) throw error;
    res.json({ success: true, data });
  } catch (err) {
    console.error('Supabase error:', err);
    res.status(500).json({ success: false, error: 'Failed to load vocabulary' });
  }
});

// === ROUTE 2: Add a new word ===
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

// === ROUTE 3: Generate AI-powered sentences ===
app.post('/ai/generate', async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) {
    return res.status(400).json({ error: 'Missing prompt' });
  }
  try {
    const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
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

    if (!openaiRes.ok) {
      const err = await openaiRes.json();
      return res.status(500).json({ error: 'OpenAI API error', details: err });
    }

    const data = await openaiRes.json();
    res.json({ text: data.choices[0].message.content });
  } catch (err) {
    console.error('AI generation error:', err);
    res.status(500).json({ error: 'Failed to generate response' });
  }
});

// Netlify expects a handler
module.exports.handler = async (event, context) => {
  const { httpMethod, path } = event;

  // Mock express-like request and response
  const req = {
    method: httpMethod,
    path,
    body: event.body ? JSON.parse(event.body) : {},
    headers: event.headers
  };

  let statusCode = 200;
  let body = '';

  const res = {
    status: (code) => { statusCode = code; return res; },
    json: (data) => { body = JSON.stringify(data); },
    send: (text) => { body = text; }
  };

  // Parse body if present
  if (event.body && typeof event.body === 'string') {
    req.body = JSON.parse(event.body);
  }

  // Route the request
  try {
    if (httpMethod === 'GET' && path === '/vocab') {
      await app._router(req, res);
    } else if (httpMethod === 'POST' && path === '/vocab') {
      await app._router(req, res);
    } else if (httpMethod === 'POST' && path === '/ai/generate') {
      await app._router(req, res);
    } else {
      res.status(404).send('Not found');
    }
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }

  return {
    statusCode,
    body,
    headers: { 'Content-Type': 'application/json' }
  };
};

// Attach router (this is a hack to make Express work in serverless)
const router = express.Router();
router.get('/vocab', app._router = (req, res) => app(req, res));
router.post('/vocab', app._router = (req, res) => app(req, res));
router.post('/ai/generate', app._router = (req, res) => app(req, res));
app.use(router);