# 🍽️ Restaurant Booking Voice Agent

A full-stack voice-powered restaurant booking application that uses AI to enable natural language conversations for making table reservations. Built with React, Node.js, OpenAI, and LiveKit.

![Voice Agent Demo](https://img.shields.io/badge/Status-Production%20Ready-green)
![Node.js](https://img.shields.io/badge/Node.js-18+-brightgreen)
![React](https://img.shields.io/badge/React-18+-blue)

## 📋 Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [Prerequisites](#-prerequisites)
- [Installation](#-installation)
- [Environment Variables](#-environment-variables)
- [Running the Application](#-running-the-application)
- [API Endpoints](#-api-endpoints)
- [Project Structure](#-project-structure)
- [How It Works](#-how-it-works)
- [Approach & Design Decisions](#-approach--design-decisions)

---

## 🎯 Overview

This application provides a hands-free, voice-based interface for restaurant table reservations. Users can speak naturally to an AI assistant that guides them through the booking process, collecting all necessary information including:

- Customer name
- Number of guests
- Preferred date and time
- Cuisine preference
- Special requests
- Seating preference (with weather-based recommendations)

The system uses **OpenAI Whisper** for speech-to-text, **GPT-4** for conversation understanding, and **OpenAI TTS** for natural voice responses.

---

## ✨ Features

### Voice Interaction
- **Real-time speech recognition** with Voice Activity Detection (VAD)
- **Natural language understanding** for dates, times, and numbers (e.g., "next Friday at 7 PM for 4 people")
- **Text-to-speech responses** with natural-sounding voice

### Smart Booking
- **Weather-aware seating suggestions** - recommends indoor/outdoor based on forecast
- **Automatic confirmation** with booking ID generation
- **Booking history** with view, refresh, and cancellation options

### User Experience
- **Modern, responsive UI** with Tailwind CSS
- **Real-time conversation display** showing both user and assistant messages
- **Visual feedback** for recording, processing, and speaking states
- **Auto-disconnect** after booking completion

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend (React)                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │  VoiceAgent │  │  API Client │  │  LiveKit Components     │  │
│  │  Component  │──│  (axios)    │──│  (Real-time Audio)      │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Backend (Node.js/Express)                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │   Agent     │  │   Booking   │  │   Weather Service       │  │
│  │   Routes    │──│   Service   │──│   (OpenWeatherMap)      │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
│         │                │                                       │
│         ▼                ▼                                       │
│  ┌─────────────┐  ┌─────────────┐                               │
│  │   OpenAI    │  │   MongoDB   │                               │
│  │ Whisper/TTS │  │  Database   │                               │
│  └─────────────┘  └─────────────┘                               │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

### Frontend
- **React 18** - UI framework
- **Vite** - Build tool and dev server
- **Tailwind CSS v4** - Utility-first styling
- **LiveKit Components** - Real-time audio handling
- **Lucide React** - Icon library
- **Axios** - HTTP client

### Backend
- **Node.js 18+** - Runtime environment
- **Express.js** - Web framework
- **MongoDB/Mongoose** - Database and ODM
- **OpenAI API** - Whisper (STT), TTS, and GPT-4
- **LiveKit Server SDK** - Token generation
- **Multer** - File upload handling

### External Services
- **OpenAI** - Speech-to-text, text-to-speech, and AI responses
- **LiveKit Cloud** - Real-time audio infrastructure
- **OpenWeatherMap** - Weather forecasts for seating recommendations

---

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18 or higher) - [Download](https://nodejs.org/)
- **npm** (v9 or higher) - Comes with Node.js
- **MongoDB** - [Local installation](https://www.mongodb.com/try/download/community) or [MongoDB Atlas](https://www.mongodb.com/atlas)
- **Git** - [Download](https://git-scm.com/)

You'll also need API keys for:
- **OpenAI** - [Get API Key](https://platform.openai.com/api-keys)
- **LiveKit Cloud** - [Sign Up](https://cloud.livekit.io/)
- **OpenWeatherMap** - [Get API Key](https://openweathermap.org/api) (free tier available)

---

## 🚀 Installation

### 1. Clone the Repository

```bash
git clone https://github.com/mohitjoer/Restaurant-Booking-Voice-Agent.git
cd Restaurant-Booking-Voice-Agent
```

### 2. Install Backend Dependencies

```bash
cd server
npm install
```

### 3. Install Frontend Dependencies

```bash
cd ../fe
npm install
```

---

## 🔐 Environment Variables

### Backend Environment (.env in `/server` directory)

Create a `.env` file in the `server` folder:

```env
# Server Configuration
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MongoDB Connection
MONGODB_URI=mongodb://localhost:27017/restaurant-booking
# Or for MongoDB Atlas:
# MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/restaurant-booking

# OpenAI API
OPENAI_API_KEY=sk-your-openai-api-key-here

# LiveKit Configuration
LIVEKIT_API_KEY=your-livekit-api-key
LIVEKIT_API_SECRET=your-livekit-api-secret
LIVEKIT_URL=wss://your-project.livekit.cloud

# Weather API (OpenWeatherMap)
WEATHER_API_KEY=your-openweathermap-api-key
WEATHER_API_URL=https://api.openweathermap.org/data/2.5
RESTAURANT_LOCATION=New Delhi,IN
```

### Frontend Environment (.env in `/fe` directory)

Create a `.env` file in the `fe` folder:

```env
VITE_API_URL=http://localhost:5000/api
VITE_LIVEKIT_URL=wss://your-project.livekit.cloud
```

---

## ▶️ Running the Application

### Option 1: Run Both Servers Separately

**Terminal 1 - Backend:**
```bash
cd server
npm run dev
```

**Terminal 2 - Frontend:**
```bash
cd fe
npm run dev
```

### Option 2: Using Concurrently (if configured)

```bash
npm run dev  # From root directory
```

### Access the Application

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000/api
- **Health Check:** http://localhost:5000/health

---

## 📡 API Endpoints

### Agent Routes (`/api/agent`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/greeting/:participantId` | Initialize session and get greeting |
| POST | `/transcribe` | Convert audio to text (Whisper) |
| POST | `/interact` | Process user input and get response |
| DELETE | `/cleanup/:participantId` | Clean up session data |

### Booking Routes (`/api/bookings`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Get all bookings |
| GET | `/:id` | Get booking by ID |
| POST | `/` | Create new booking |
| PUT | `/:id` | Update booking |
| DELETE | `/:id` | Delete booking |

### Weather Routes (`/api/weather`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Get current weather |
| GET | `/forecast` | Get weather forecast |

### LiveKit Routes (`/api/livekit`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/token` | Generate LiveKit access token |

---

## 📁 Project Structure

```
Restaurant-Booking-Voice-Agent/
├── fe/                          # Frontend (React + Vite)
│   ├── src/
│   │   ├── components/
│   │   │   └── VoiceAgent.jsx   # Main voice booking component
│   │   ├── hooks/
│   │   │   └── useVoiceAgent.js # Voice agent custom hook
│   │   ├── services/
│   │   │   └── api.js           # API client functions
│   │   ├── App.jsx              # Root component
│   │   ├── main.jsx             # Entry point
│   │   └── index.css            # Tailwind CSS imports
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
│
├── server/                      # Backend (Node.js + Express)
│   ├── src/
│   │   ├── controllers/
│   │   │   └── booking.controller.js
│   │   ├── models/
│   │   │   └── Booking.model.js # MongoDB booking schema
│   │   ├── routes/
│   │   │   ├── agent.routes.js  # Voice agent conversation logic
│   │   │   ├── booking.routes.js
│   │   │   ├── livekit.routes.js
│   │   │   └── weather.routes.js
│   │   ├── services/
│   │   │   ├── booking.service.js
│   │   │   └── weather.service.js
│   │   └── server.js            # Express app entry point
│   └── package.json
│
├── .env                         # Root environment variables
├── .gitignore
└── README.md
```

---

## 🔄 How It Works

### Conversation Flow

1. **Greeting** → User clicks "Start Booking Call"
2. **Collect Name** → "May I have your name please?"
3. **Collect Guests** → "How many guests will be dining?"
4. **Collect Date** → "What date would you like to book?"
5. **Collect Time** → "What time would you prefer?"
6. **Collect Cuisine** → "What type of cuisine would you prefer?"
7. **Special Requests** → "Any special requests?"
8. **Weather Suggestion** → Fetches weather, suggests seating
9. **Confirmation** → Summarizes and asks for confirmation
10. **Completion** → Saves booking, provides ID, auto-disconnects

### Voice Activity Detection (VAD)

The frontend implements custom VAD using the Web Audio API:

1. **Audio Capture** - MediaRecorder captures audio from microphone
2. **Frequency Analysis** - AnalyserNode monitors audio levels
3. **Voice Detection** - When average frequency > threshold, voice is detected
4. **Silence Detection** - 800ms of silence triggers end of speech
5. **Auto-submission** - Audio is sent for transcription when speech ends

### Natural Language Parsing

The backend includes comprehensive parsers for:

- **Dates**: "tomorrow", "next Friday", "December 15th", "12/25"
- **Times**: "7 PM", "half past six", "dinner time", "19:30"
- **Numbers**: "four people", "2 guests", "a couple"
- **Cuisine**: "Italian", "Chinese", "any preference"
- **Confirmations**: "yes", "correct", "sounds good"

---

## 💡 Approach & Design Decisions

### 1. Stage-Based Conversation Management

Instead of using a complex AI model for conversation control, I implemented a **finite state machine** approach with defined stages. This provides:

- **Predictability** - Each stage has clear inputs and outputs
- **Reliability** - No hallucinations or off-topic responses
- **Performance** - Faster responses without LLM reasoning delays
- **Cost Efficiency** - Minimal token usage

### 2. Hybrid Speech Processing

The system uses a **hybrid approach** combining:

- **OpenAI Whisper** for accurate speech-to-text
- **Custom regex parsers** for structured data extraction
- **OpenAI TTS** for natural-sounding responses

This avoids the latency and cost of using GPT for every interaction while maintaining natural conversation flow.

### 3. Weather-Aware Recommendations

Integrated **OpenWeatherMap** to provide intelligent seating suggestions:

- Rain/storm → Indoor seating recommended
- Temperature > 35°C → Air-conditioned indoor
- Temperature < 15°C → Heated indoor
- Clear weather → Outdoor patio suggested

### 4. Voice Activity Detection (VAD)

Custom **client-side VAD** implementation instead of server-side:

- Reduces bandwidth by only sending meaningful audio
- Provides immediate visual feedback
- Handles network latency gracefully
- 800ms silence threshold for natural pauses

### 5. Auto-Disconnect Feature

After booking confirmation:
- Plays thank you message
- Waits 1.5 seconds
- Automatically ends the call
- Refreshes booking history

This provides a clean end to the interaction without user action.

### 6. Session Management

Using **in-memory Map** for session storage:

- Fast access for active conversations
- Automatic cleanup on disconnect
- Stateless between server restarts (suitable for development)

For production, consider Redis or database-backed sessions.

---

## 🐛 Troubleshooting

### Common Issues

**Audio not working:**
- Ensure microphone permissions are granted
- Check that HTTPS is used in production (required for MediaRecorder)

**Transcription failing:**
- Verify OpenAI API key is valid
- Check audio file size (minimum 3KB required)

**Weather not loading:**
- Confirm OpenWeatherMap API key is set
- Check RESTAURANT_LOCATION format (e.g., "City,CountryCode")

**MongoDB connection error:**
- Ensure MongoDB is running locally
- Check MONGODB_URI format and credentials

---

## 📄 License

This project is licensed under the MIT License.

---

## 👤 Author

**Mohit Joer**

- GitHub: [@mohitjoer](https://github.com/mohitjoer)

---

## 🙏 Acknowledgments

- [OpenAI](https://openai.com/) for Whisper, TTS, and GPT APIs
- [LiveKit](https://livekit.io/) for real-time audio infrastructure
- [OpenWeatherMap](https://openweathermap.org/) for weather data
