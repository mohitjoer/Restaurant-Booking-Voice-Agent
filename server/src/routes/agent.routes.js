/**
 * Agent Routes
 * 
 * Core conversation engine for the voice booking assistant.
 * Implements a stage-based finite state machine for structured data collection.
 * 
 * Key Features:
 * - OpenAI Whisper for speech-to-text transcription
 * - OpenAI TTS for natural voice responses
 * - Natural language parsing for dates, times, numbers
 * - Weather-aware seating recommendations
 * - Session management for multi-turn conversations
 */

import express from 'express';
import OpenAI from 'openai';
import dotenv from 'dotenv';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import os from 'os';
import weatherService from '../services/weather.service.js';
import BookingService from '../services/booking.service.js';

dotenv.config();

const router = express.Router();
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Configure multer for handling audio file uploads (max 25MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

// In-memory session storage - maps participantId to session state
const sessions = new Map();

/**
 * Conversation Stages
 * 
 * Defines the finite state machine stages for the booking flow.
 * Each stage collects specific information before transitioning to the next.
 */
const STAGES = {
  GREETING: 'greeting',
  COLLECTING_NAME: 'collecting_name',
  COLLECTING_GUESTS: 'collecting_guests',
  COLLECTING_DATE: 'collecting_date',
  COLLECTING_TIME: 'collecting_time',
  COLLECTING_CUISINE: 'collecting_cuisine',
  COLLECTING_SPECIAL: 'collecting_special',
  WEATHER_SUGGESTION: 'weather_suggestion',
  CONFIRMING: 'confirming',
  SAVING: 'saving',
  COMPLETED: 'completed'
};

/**
 * Initializes or retrieves an existing session for a participant.
 * Creates a new session with default values if one doesn't exist.
 * 
 * @param {string} participantId - Unique identifier for the user session
 * @returns {Object} The session object containing stage, collected info, etc.
 */
const initSession = (participantId) => {
  if (!sessions.has(participantId)) {
    sessions.set(participantId, {
      stage: STAGES.GREETING,
      collectedInfo: {},
      weatherInfo: null,
      seatingPreference: 'any',
      conversationHistory: []
    });
  }
  return sessions.get(participantId);
};

/**
 * Generates audio from text using OpenAI TTS.
 * Uses the 'alloy' voice with 1.1x speed for natural pacing.
 * 
 * @param {string} text - The text to convert to speech
 * @returns {Promise<string|null>} Base64 encoded audio or null on error
 */
const generateAudio = async (text) => {
  try {
    const mp3 = await openai.audio.speech.create({
      model: "tts-1",  
      voice: "alloy",
      input: text,
      speed: 1.1,  
    });
    const buffer = Buffer.from(await mp3.arrayBuffer());
    return buffer.toString('base64');
  } catch (error) {
    console.error('TTS error:', error);
    return null;
  }
};

/**
 * Parses natural language date expressions into Date objects.
 * 
 * Supports various formats:
 * - Relative: "today", "tomorrow", "next week", "in 3 days"
 * - Weekdays: "Monday", "next Friday"
 * - Month-Day: "December 15th", "15th December"
 * - Numeric: "12/25", "25-12-2024"
 * 
 * @param {string} text - User input containing date reference
 * @returns {Date|null} Parsed date or null if not recognized
 */
const parseDate = (text) => {
  const lower = text.toLowerCase().trim();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  if (lower.includes('today')) {
    return new Date(today);
  }
  if (lower.includes('tomorrow')) {
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow;
  }
  if (lower.includes('day after tomorrow') || lower.includes('day after') || lower.includes('overmorrow')) {
    const dayAfter = new Date(today);
    dayAfter.setDate(dayAfter.getDate() + 2);
    return dayAfter;
  }
  
  if (lower.includes('next week')) {
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);
    return nextWeek;
  }
  
  const inDaysMatch = lower.match(/in\s+(\d+)\s+days?/);
  if (inDaysMatch) {
    const days = parseInt(inDaysMatch[1]);
    const futureDate = new Date(today);
    futureDate.setDate(today.getDate() + days);
    return futureDate;
  }
  
  const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  for (let i = 0; i < weekdays.length; i++) {
    if (lower.includes(weekdays[i])) {
      const target = new Date(today);
      const currentDay = today.getDay();
      let daysToAdd = i - currentDay;
      
      if (daysToAdd <= 0 || lower.includes('next')) {
        daysToAdd += 7;
      }
      target.setDate(today.getDate() + daysToAdd);
      return target;
    }
  }
  
  const months = {
    'january': 0, 'jan': 0,
    'february': 1, 'feb': 1,
    'march': 2, 'mar': 2,
    'april': 3, 'apr': 3,
    'may': 4,
    'june': 5, 'jun': 5,
    'july': 6, 'jul': 6,
    'august': 7, 'aug': 7,
    'september': 8, 'sep': 8, 'sept': 8,
    'october': 9, 'oct': 9,
    'november': 10, 'nov': 10,
    'december': 11, 'dec': 11
  };
  
  const monthDayPattern = /(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4}))?/i;
  const dayMonthPattern = /(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)(?:\s*,?\s*(\d{4}))?/i;
  
  let match = text.match(monthDayPattern);
  if (match) {
    const month = months[match[1].toLowerCase()];
    const day = parseInt(match[2]);
    const year = match[3] ? parseInt(match[3]) : today.getFullYear();
    const date = new Date(year, month, day);
    if (date < today && !match[3]) {
      date.setFullYear(date.getFullYear() + 1);
    }
    return date;
  }
  
  match = text.match(dayMonthPattern);
  if (match) {
    const day = parseInt(match[1]);
    const month = months[match[2].toLowerCase()];
    const year = match[3] ? parseInt(match[3]) : today.getFullYear();
    const date = new Date(year, month, day);
    if (date < today && !match[3]) {
      date.setFullYear(date.getFullYear() + 1);
    }
    return date;
  }
  
  const numericPattern = /(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/;
  match = text.match(numericPattern);
  if (match) {
    const first = parseInt(match[1]);
    const second = parseInt(match[2]);
    let year = match[3] ? parseInt(match[3]) : today.getFullYear();
    if (year < 100) year += 2000;
    
    let month, day;
    if (first > 12) {
      day = first;
      month = second - 1;
    } else {
      month = first - 1;
      day = second;
    }
    
    const date = new Date(year, month, day);
    if (date < today && !match[3]) {
      date.setFullYear(date.getFullYear() + 1);
    }
    return date;
  }
  
  const ordinalMatch = lower.match(/(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)/);
  if (ordinalMatch) {
    const day = parseInt(ordinalMatch[1]);
    const date = new Date(today);
    date.setDate(day);
    if (date <= today) {
      date.setMonth(date.getMonth() + 1);
    }
    return date;
  }
  
  return null;
};

/**
 * Parses natural language time expressions into 24-hour format strings.
 * 
 * Supports various formats:
 * - Keywords: "noon", "dinner time", "evening"
 * - Standard: "7 PM", "19:30", "7:30pm"
 * - Conversational: "half past six", "quarter to 8"
 * 
 * Assumes PM for ambiguous times (1-6) since restaurants typically serve dinner.
 * 
 * @param {string} text - User input containing time reference
 * @returns {string|null} Time in HH:MM format or null if not recognized
 */
const parseTime = (text) => {
  const lower = text.toLowerCase().trim();
  
  if (lower.includes('noon') || lower.includes('12 noon')) return '12:00';
  if (lower.includes('midnight')) return '00:00';
  if (lower.includes('morning') || lower.includes('breakfast')) return '09:00';
  if (lower.includes('lunch') || lower.includes('afternoon')) return '12:30';
  if (lower.includes('evening')) return '18:00';
  if (lower.includes('dinner')) return '19:00';
  if (lower.includes('late dinner') || lower.includes('late night')) return '21:00';
  
  const timeWithMinutes = /(\d{1,2}):(\d{2})\s*(am|pm|a\.m\.|p\.m\.)?/i;
  let match = text.match(timeWithMinutes);
  if (match) {
    let hours = parseInt(match[1]);
    const minutes = match[2];
    const period = match[3]?.toLowerCase().replace(/\./g, '');
    
    if (period === 'pm' && hours < 12) hours += 12;
    if (period === 'am' && hours === 12) hours = 0;
    if (!period && hours >= 1 && hours <= 6) hours += 12;
    
    return `${hours.toString().padStart(2, '0')}:${minutes}`;
  }
  
  const timeWithPeriod = /(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)/i;
  match = text.match(timeWithPeriod);
  if (match) {
    let hours = parseInt(match[1]);
    const period = match[2].toLowerCase().replace(/\./g, '');
    
    if (period === 'pm' && hours < 12) hours += 12;
    if (period === 'am' && hours === 12) hours = 0;
    
    return `${hours.toString().padStart(2, '0')}:00`;
  }
  
  const oclockPattern = /(\d{1,2})\s*o'?clock/i;
  match = text.match(oclockPattern);
  if (match) {
    let hours = parseInt(match[1]);
    if (hours >= 1 && hours <= 6) hours += 12;
    return `${hours.toString().padStart(2, '0')}:00`;
  }
  
  const standaloneTime = /(?:at|around|for|about)\s+(\d{1,2})(?:\s|$|,)/i;
  match = text.match(standaloneTime);
  if (match) {
    let hours = parseInt(match[1]);
    if (hours >= 1 && hours <= 6) hours += 12;
    if (hours >= 7 && hours <= 11) hours += 12;
    return `${hours.toString().padStart(2, '0')}:00`;
  }
  
  const halfPast = /half\s+past\s+(\d{1,2})/i;
  match = text.match(halfPast);
  if (match) {
    let hours = parseInt(match[1]);
    if (hours >= 1 && hours <= 6) hours += 12;
    return `${hours.toString().padStart(2, '0')}:30`;
  }
  
  const quarterPast = /quarter\s+past\s+(\d{1,2})/i;
  match = text.match(quarterPast);
  if (match) {
    let hours = parseInt(match[1]);
    if (hours >= 1 && hours <= 6) hours += 12;
    return `${hours.toString().padStart(2, '0')}:15`;
  }
  
  const quarterTo = /quarter\s+to\s+(\d{1,2})/i;
  match = text.match(quarterTo);
  if (match) {
    let hours = parseInt(match[1]) - 1;
    if (hours >= 1 && hours <= 6) hours += 12;
    return `${hours.toString().padStart(2, '0')}:45`;
  }
  
  return null;
};

/**
 * Parses number of guests from user input.
 * 
 * Supports:
 * - Word numbers: "two", "four people"
 * - Digits: "4 guests", "2"
 * - Common phrases: "a couple", "pair"
 * 
 * Validates range (1-20 guests) to reject unreasonable values.
 * 
 * @param {string} text - User input containing guest count
 * @returns {number|null} Number of guests or null if not recognized
 */
const parseGuests = (text) => {
  const lower = text.toLowerCase();
  
  const wordNumbers = {
    'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
    'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
    'eleven': 11, 'twelve': 12, 'couple': 2, 'pair': 2
  };
  
  for (const [word, num] of Object.entries(wordNumbers)) {
    if (lower.includes(word)) return num;
  }
  
  const match = lower.match(/(\d+)\s*(people|guests|persons|pax|of us)?/);
  if (match) {
    const num = parseInt(match[1]);
    if (num >= 1 && num <= 20) return num;
  }
  
  return null;
};

/**
 * Extracts cuisine preference from user input.
 * Matches against a predefined list of supported cuisine types.
 * 
 * @param {string} text - User input containing cuisine preference
 * @returns {string|null} Capitalized cuisine name or "Any" for no preference
 */
const parseCuisine = (text) => {
  const lower = text.toLowerCase();
  const cuisines = ['italian', 'chinese', 'indian', 'mexican', 'japanese', 'thai', 'french', 'american', 'mediterranean', 'korean'];
  
  for (const cuisine of cuisines) {
    if (lower.includes(cuisine)) {
      return cuisine.charAt(0).toUpperCase() + cuisine.slice(1);
    }
  }
  
  if (lower.includes('any') || lower.includes("don't mind") || lower.includes('no preference')) {
    return 'Any';
  }
  
  return null;
};

/**
 * Extracts customer name from user input.
 * 
 * Handles various formats:
 * - Direct: "Sam", "John Smith"
 * - Phrased: "My name is Sam", "I'm John", "Call me Alex"
 * 
 * Filters out common non-name words and cleans trailing punctuation.
 * 
 * @param {string} text - User input containing name
 * @returns {string|null} Properly capitalized name or null if not found
 */
const parseName = (text) => {
  const cleaned = text.trim().replace(/[.,!?]+$/, '');
  const lower = cleaned.toLowerCase();
  
  const nonNames = ['yes', 'no', 'okay', 'sure', 'please', 'thanks', 'thank', 'hi', 'hello', 'hey', 'ok', 'yeah', 'yep', 'nope'];
  
  const patterns = [
    /(?:my name is|i'm|i am|this is|call me|it's|name's)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+)?)/i,
    /([a-zA-Z]+(?:\s+[a-zA-Z]+)?)\s+(?:is my name|here)/i
  ];
  
  for (const pattern of patterns) {
    const match = cleaned.match(pattern);
    if (match && match[1]) {
      const name = match[1].trim();
      if (!nonNames.includes(name.toLowerCase()) && name.length >= 2) {
        return name.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
      }
    }
  }
  
  const words = cleaned.split(/\s+/).filter(w => /^[a-zA-Z]+$/.test(w));
  
  if (words.length >= 1 && words.length <= 3) {
    const potentialName = words.join(' ');
    const firstWord = words[0].toLowerCase();
    
    if (!nonNames.includes(firstWord) && words[0].length >= 2) {
      return words.map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    }
  }
  
  return null;
};

/**
 * Checks if user input is a positive confirmation.
 * Used during the CONFIRMING stage to finalize bookings.
 * 
 * @param {string} text - User input
 * @returns {boolean} True if user is confirming
 */
const isConfirmation = (text) => {
  const lower = text.toLowerCase();
  const positives = ['yes', 'yeah', 'yep', 'sure', 'correct', 'right', 'confirm', 'okay', 'ok', 'perfect', 'great', 'sounds good', 'that works', 'absolutely'];
  return positives.some(p => lower.includes(p));
};

/**
 * Checks if user input is a denial/rejection.
 * Used to restart the booking process if details are incorrect.
 * 
 * @param {string} text - User input
 * @returns {boolean} True if user is denying/rejecting
 */
const isDenial = (text) => {
  const lower = text.toLowerCase();
  const negatives = ['no', 'nope', 'wrong', 'incorrect', 'change', 'modify', 'different', 'not right', 'cancel'];
  return negatives.some(n => lower.includes(n));
};

/**
 * Extracts seating preference from user input.
 * 
 * @param {string} text - User input
 * @returns {string|null} "indoor", "outdoor", or null if not specified
 */
const parseSeating = (text) => {
  const lower = text.toLowerCase();
  if (lower.includes('outdoor') || lower.includes('outside') || lower.includes('patio') || lower.includes('terrace')) {
    return 'outdoor';
  }
  if (lower.includes('indoor') || lower.includes('inside')) {
    return 'indoor';
  }
  return null;
};

// ============================================
// API ROUTES
// ============================================

/**
 * GET /greeting/:participantId
 * 
 * Initializes a new booking session and returns the welcome greeting.
 * This is the entry point for starting a voice booking conversation.
 */
router.get('/greeting/:participantId', async (req, res) => {
  try {
    const { participantId } = req.params;
    const session = initSession(participantId);

    const greetingText = "Hello! Welcome to Gourmet Garden Restaurant. I'm your booking assistant and I'll help you reserve a table. May I have your name please?";
    
    const audioBase64 = await generateAudio(greetingText);

    session.conversationHistory.push({ role: 'assistant', content: greetingText });
    session.stage = STAGES.COLLECTING_NAME;

    res.json({
      success: true,
      textResponse: greetingText,
      audioBase64,
      stage: session.stage,
      collectedInfo: session.collectedInfo
    });
  } catch (error) {
    console.error('Greeting error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /transcribe
 * 
 * Converts audio to text using OpenAI Whisper API.
 * Accepts audio files (webm, ogg) via multipart form upload.
 * Filters out very small audio files (< 3KB) to avoid empty transcriptions.
 */
router.post('/transcribe', upload.single('audio'), async (req, res) => {
  let tempFilePath = null;
  
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Audio file required' });
    }

    console.log('=== Transcription Request ===');
    console.log('File size:', req.file.size, 'bytes');

    if (req.file.size < 3000) {
      return res.json({ success: true, transcript: '' });
    }

    const tempDir = os.tmpdir();
    const fileExtension = req.file.mimetype?.includes('webm') ? 'webm' : 
                          req.file.mimetype?.includes('ogg') ? 'ogg' : 'webm';
    tempFilePath = path.join(tempDir, `audio-${Date.now()}.${fileExtension}`);
    
    fs.writeFileSync(tempFilePath, req.file.buffer);

    const transcription = await openai.audio.transcriptions.create({
      file: fs.createReadStream(tempFilePath),
      model: 'whisper-1',
      language: 'en',
      response_format: 'text'
    });

    console.log('Transcription:', transcription);

    res.json({ success: true, transcript: transcription });
  } catch (error) {
    console.error('Transcription error:', error);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      try { fs.unlinkSync(tempFilePath); } catch (e) {}
    }
  }
});

/**
 * POST /interact
 * 
 * Main conversation handler - the heart of the booking flow.
 * Processes user input based on current conversation stage and advances
 * through the booking workflow using a finite state machine approach.
 * 
 * Stages flow: name → guests → date → time → cuisine → special → weather → confirm → complete
 * 
 * Returns:
 * - textResponse: The assistant's text response
 * - audioBase64: TTS audio of the response
 * - stage: Current conversation stage
 * - collectedInfo: All booking details collected so far
 * - weatherInfo: Weather forecast (when available)
 * - bookingComplete: True when booking is saved
 * - booking: The saved booking object (when complete)
 */
router.post('/interact', async (req, res) => {
  try {
    const { participantId, transcript } = req.body;
    const session = initSession(participantId);

    console.log(`\n=== Interaction [${session.stage}] ===`);
    console.log('User said:', transcript);

    session.conversationHistory.push({ role: 'user', content: transcript });
    
    let responseText = '';
    let bookingComplete = false;
    let savedBooking = null;

    // Process based on current stage
    switch (session.stage) {
      case STAGES.COLLECTING_NAME: {
        const name = parseName(transcript);
        if (name) {
          session.collectedInfo.customerName = name;
          session.stage = STAGES.COLLECTING_GUESTS;
          responseText = `Nice to meet you, ${name}! How many guests will be dining with us today?`;
        } else {
          responseText = "I didn't quite catch your name. Could you please tell me your name?";
        }
        break;
      }

      case STAGES.COLLECTING_GUESTS: {
        const guests = parseGuests(transcript);
        if (guests) {
          session.collectedInfo.numberOfGuests = guests;
          session.stage = STAGES.COLLECTING_DATE;
          responseText = `Perfect, a table for ${guests}! What date would you like to book? You can say something like "tomorrow" or a specific date.`;
        } else {
          responseText = "I'm sorry, I didn't catch the number of guests. How many people will be joining?";
        }
        break;
      }

      case STAGES.COLLECTING_DATE: {
        const date = parseDate(transcript);
        if (date) {
          session.collectedInfo.bookingDate = date;
          session.stage = STAGES.COLLECTING_TIME;
          const dateStr = date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
          responseText = `Great, ${dateStr}! What time would you prefer? We're open from 11 AM to 10 PM.`;
        } else {
          responseText = "I couldn't understand the date. Could you please say the date again? For example, 'tomorrow' or 'December 15th'.";
        }
        break;
      }

      case STAGES.COLLECTING_TIME: {
        const time = parseTime(transcript);
        if (time) {
          session.collectedInfo.bookingTime = time;
          session.stage = STAGES.COLLECTING_CUISINE;
          responseText = "Excellent! What type of cuisine would you prefer? We offer Italian, Chinese, Indian, Mexican, Japanese, and more. Or you can say 'any' if you have no preference.";
        } else {
          responseText = "I didn't catch the time. What time would you like to dine? For example, '7 PM' or '19:00'.";
        }
        break;
      }

      case STAGES.COLLECTING_CUISINE: {
        const cuisine = parseCuisine(transcript);
        if (cuisine) {
          session.collectedInfo.cuisinePreference = cuisine;
          session.stage = STAGES.COLLECTING_SPECIAL;
          responseText = "Wonderful choice! Do you have any special requests? Perhaps a birthday celebration, anniversary, dietary restrictions, or a preference for a quiet corner?";
        } else {
          responseText = "What type of cuisine would you prefer? We have Italian, Chinese, Indian, Mexican, Japanese, Thai, or you can say 'any'.";
        }
        break;
      }

      case STAGES.COLLECTING_SPECIAL: {
        // Accept any response as special requests
        const lower = transcript.toLowerCase();
        if (lower.includes('no') && (lower.includes('special') || lower.includes('request') || lower.includes('nothing'))) {
          session.collectedInfo.specialRequests = 'None';
        } else {
          session.collectedInfo.specialRequests = transcript;
        }
        
        // Now fetch weather and suggest seating
        session.stage = STAGES.WEATHER_SUGGESTION;
        
        try {
          const weather = await weatherService.getForecast(
            session.collectedInfo.bookingDate,
            process.env.RESTAURANT_LOCATION || 'New Delhi,IN'
          );
          
          session.weatherInfo = {
            condition: weather.condition,
            temperature: weather.temperature,
            description: weather.description,
            fetchedAt: new Date()
          };
          
          // Generate weather-based seating suggestion
          const temp = weather.temperature;
          const condition = weather.condition.toLowerCase();
          
          if (condition.includes('rain') || condition.includes('storm')) {
            session.seatingPreference = 'indoor';
            responseText = `I checked the weather for your booking date and it looks like there might be rain with temperatures around ${temp}°C. I'd recommend our cozy indoor seating. Would you prefer indoor seating, or would you still like to sit outside?`;
          } else if (temp > 35) {
            session.seatingPreference = 'indoor';
            responseText = `The weather forecast shows it'll be quite warm at ${temp}°C. I'd suggest our air-conditioned indoor area for comfort. Would you prefer indoor or outdoor seating?`;
          } else if (temp < 15) {
            session.seatingPreference = 'indoor';
            responseText = `It looks like it'll be a bit chilly at ${temp}°C on your booking date. Our heated indoor area would be quite comfortable. Would you prefer indoor or outdoor seating?`;
          } else if (condition.includes('clear') || condition.includes('sun')) {
            session.seatingPreference = 'outdoor';
            responseText = `Great news! The weather looks perfect for your date - ${weather.description} with a pleasant ${temp}°C. Would you like to enjoy our lovely outdoor patio, or would you prefer indoor seating?`;
          } else {
            responseText = `The weather forecast shows ${weather.description} with temperatures around ${temp}°C. Would you prefer indoor or outdoor seating?`;
          }
        } catch (error) {
          console.error('Weather fetch error:', error);
          responseText = "Would you prefer indoor or outdoor seating?";
        }
        break;
      }

      case STAGES.WEATHER_SUGGESTION: {
        const seating = parseSeating(transcript);
        if (seating) {
          session.seatingPreference = seating;
        } else if (isConfirmation(transcript)) {
          // Keep the suggested seating
        } else {
          session.seatingPreference = 'any';
        }
        
        session.collectedInfo.seatingPreference = session.seatingPreference;
        session.stage = STAGES.CONFIRMING;
        
        // Build confirmation summary
        const dateStr = session.collectedInfo.bookingDate.toLocaleDateString('en-US', { 
          weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' 
        });
        
        responseText = `Perfect! Let me confirm your booking details: ` +
          `Name: ${session.collectedInfo.customerName}. ` +
          `${session.collectedInfo.numberOfGuests} guests. ` +
          `Date: ${dateStr} at ${session.collectedInfo.bookingTime}. ` +
          `Cuisine: ${session.collectedInfo.cuisinePreference}. ` +
          `Seating: ${session.seatingPreference}. ` +
          (session.collectedInfo.specialRequests !== 'None' ? `Special requests: ${session.collectedInfo.specialRequests}. ` : '') +
          `Is everything correct?`;
        break;
      }

      case STAGES.CONFIRMING: {
        if (isConfirmation(transcript)) {
          session.stage = STAGES.SAVING;
          
          // Save booking to database
          try {
            const bookingData = {
              customerName: session.collectedInfo.customerName,
              numberOfGuests: session.collectedInfo.numberOfGuests,
              bookingDate: session.collectedInfo.bookingDate,
              bookingTime: session.collectedInfo.bookingTime,
              cuisinePreference: session.collectedInfo.cuisinePreference,
              specialRequests: session.collectedInfo.specialRequests !== 'None' ? session.collectedInfo.specialRequests : '',
              seatingPreference: session.seatingPreference,
              weatherInfo: session.weatherInfo,
              status: 'confirmed'
            };
            
            savedBooking = await BookingService.createBooking(bookingData);
            session.stage = STAGES.COMPLETED;
            bookingComplete = true;
            
            responseText = `Wonderful! Your booking has been confirmed! ` +
              `Your booking ID is ${savedBooking.bookingId}. ` +
              `Thank you for choosing Gourmet Garden, ${session.collectedInfo.customerName}! Have a wonderful day and we look forward to serving you!`;
              
          } catch (error) {
            console.error('Booking save error:', error);
            responseText = "I'm sorry, there was an error saving your booking. Please try again or contact our restaurant directly.";
          }
        } else if (isDenial(transcript)) {
          session.stage = STAGES.COLLECTING_NAME;
          session.collectedInfo = {};
          responseText = "No problem! Let's start over. May I have your name please?";
        } else {
          responseText = "Please confirm by saying 'yes' if the details are correct, or 'no' if you'd like to make changes.";
        }
        break;
      }

      case STAGES.COMPLETED: {
        if (transcript.toLowerCase().includes('bye') || transcript.toLowerCase().includes('no') || transcript.toLowerCase().includes('that\'s all')) {
          responseText = "Thank you for booking with Gourmet Garden! Have a wonderful day and we look forward to serving you!";
        } else {
          // User wants something else - could restart or provide info
          responseText = "Is there anything else I can help you with? You can say 'new booking' to make another reservation.";
          
          if (transcript.toLowerCase().includes('new booking') || transcript.toLowerCase().includes('another')) {
            session.stage = STAGES.COLLECTING_NAME;
            session.collectedInfo = {};
            responseText = "Sure! Let's make another booking. May I have your name please?";
          }
        }
        break;
      }

      default:
        responseText = "I'm sorry, something went wrong. Let's start over. May I have your name please?";
        session.stage = STAGES.COLLECTING_NAME;
        session.collectedInfo = {};
    }

    console.log('Agent response:', responseText);
    console.log('Stage:', session.stage);
    console.log('Collected Info:', session.collectedInfo);

    // Generate audio response
    const audioBase64 = await generateAudio(responseText);

    session.conversationHistory.push({ role: 'assistant', content: responseText });

    res.json({
      success: true,
      textResponse: responseText,
      audioBase64,
      stage: session.stage,
      collectedInfo: session.collectedInfo,
      weatherInfo: session.weatherInfo,
      seatingPreference: session.seatingPreference,
      bookingComplete,
      booking: savedBooking
    });
  } catch (error) {
    console.error('Interaction error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /cleanup/:participantId
 * 
 * Cleans up a session when the user disconnects.
 * Removes session data from memory to prevent memory leaks.
 */
router.delete('/cleanup/:participantId', (req, res) => {
  const { participantId } = req.params;
  sessions.delete(participantId);
  res.json({ success: true, message: 'Session cleaned up' });
});

export default router;