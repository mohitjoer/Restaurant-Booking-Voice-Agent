/**
 * API Service
 * 
 * Centralized API client for all backend communication.
 * Uses axios with a 30-second timeout for handling voice transcription delays.
 */

import axios from 'axios';

// Base URL from environment or fallback to localhost
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Create axios instance with default configuration
const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,  // 30 second timeout for transcription requests
});

/**
 * LiveKit API
 * Handles real-time audio room token generation
 */
export const livekitAPI = {
  /**
   * Gets a LiveKit access token for joining an audio room
   * @param {string} roomName - Name of the room to join
   * @param {string} participantName - Unique identifier for the participant
   * @returns {Promise<{success: boolean, token: string}>}
   */
  getToken: async (roomName, participantName) => {
    const response = await api.post('/livekit/token', { roomName, participantName });
    return response.data;
  },
};

/**
 * Agent API
 * Handles voice agent conversation interactions
 */
export const agentAPI = {
  /**
   * Initializes a session and gets the welcome greeting
   * @param {string} participantId - Unique session identifier
   * @returns {Promise<{success: boolean, textResponse: string, audioBase64: string}>}
   */
  getGreeting: async (participantId) => {
    const response = await api.get(`/agent/greeting/${participantId}`);
    return response.data;
  },

  /**
   * Transcribes audio to text using OpenAI Whisper
   * @param {FormData} formData - Form data containing the audio file
   * @returns {Promise<{success: boolean, transcript: string}>}
   */
  transcribe: async (formData) => {
    const response = await api.post('/agent/transcribe', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  /**
   * Processes user input and gets agent response
   * @param {Object} payload - Contains participantId and transcript
   * @returns {Promise<{success: boolean, textResponse: string, audioBase64: string, stage: string, collectedInfo: Object}>}
   */
  interact: async (payload) => {
    const response = await api.post('/agent/interact', payload);
    return response.data;
  },

  /**
   * Cleans up session data when call ends
   * @param {string} participantId - Session to clean up
   */
  cleanup: async (participantId) => {
    const response = await api.delete(`/agent/cleanup/${participantId}`);
    return response.data;
  },
};

/**
 * Booking API
 * CRUD operations for restaurant bookings
 */
export const bookingAPI = {
  /**
   * Creates a new booking
   * @param {Object} bookingData - Booking details
   */
  create: async (bookingData) => {
    const response = await api.post('/bookings', bookingData);
    return response.data;
  },

  /**
   * Gets all bookings with optional filters
   * @param {Object} filters - Query filters (e.g., { status: 'confirmed' })
   */
  getAll: async (filters = {}) => {
    const response = await api.get('/bookings', { params: filters });
    return response.data;
  },

  /**
   * Gets a single booking by ID
   * @param {string} id - Booking ID
   */
  getById: async (id) => {
    const response = await api.get(`/bookings/${id}`);
    return response.data;
  },

  /**
   * Updates an existing booking
   * @param {string} id - Booking ID
   * @param {Object} data - Fields to update
   */
  update: async (id, data) => {
    const response = await api.put(`/bookings/${id}`, data);
    return response.data;
  },

  /**
   * Deletes a booking (or cancels it)
   * @param {string} id - Booking ID
   */
  delete: async (id) => {
    const response = await api.delete(`/bookings/${id}`);
    return response.data;
  },
};

/**
 * Weather API
 * Gets weather data for seating recommendations
 */
export const weatherAPI = {
  /**
   * Gets current weather for a location
   * @param {string} location - Location string (e.g., "New Delhi,IN")
   */
  get: async (location) => {
    const response = await api.get('/weather', { params: { location } });
    return response.data;
  },

  /**
   * Gets weather forecast for a specific date
   * @param {Date} date - Target date for forecast
   * @param {string} location - Location string
   */
  getForecast: async (date, location) => {
    const response = await api.get('/weather/forecast', { params: { date, location } });
    return response.data;
  },
};

export default api;