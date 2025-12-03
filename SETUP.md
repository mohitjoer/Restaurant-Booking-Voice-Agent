# 🛠️ Setup Guide

Complete setup instructions for the Restaurant Booking Voice Agent.

---

## 📋 Prerequisites

### Required Software

| Software | Version | Download Link |
|----------|---------|---------------|
| Node.js | 18+ | [nodejs.org](https://nodejs.org/) |
| npm | 9+ | Included with Node.js |
| MongoDB | 6+ | [mongodb.com](https://www.mongodb.com/try/download/community) |
| Git | Latest | [git-scm.com](https://git-scm.com/) |

### Required API Keys

You'll need accounts and API keys from:

1. **OpenAI** - For speech-to-text (Whisper), text-to-speech (TTS), and AI responses
   - Sign up: https://platform.openai.com/signup
   - Get API key: https://platform.openai.com/api-keys
   - Pricing: Pay-as-you-go (Whisper ~$0.006/min, TTS ~$0.015/1K chars)

2. **LiveKit Cloud** - For real-time audio infrastructure
   - Sign up: https://cloud.livekit.io/
   - Free tier available (50 participant hours/month)
   - Get API Key & Secret from project settings

3. **OpenWeatherMap** - For weather forecasts (seating recommendations)
   - Sign up: https://openweathermap.org/api
   - Free tier: 1,000 API calls/day
   - Get API key from your account

---

## 🚀 Quick Start

### Step 1: Clone the Repository

```bash
git clone https://github.com/mohitjoer/Restaurant-Booking-Voice-Agent.git
cd Restaurant-Booking-Voice-Agent
```

### Step 2: Install Dependencies

```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../fe
npm install
```

### Step 3: Configure Environment Variables

#### Backend (.env in `/server` folder)

Create a file named `.env` in the `server` directory:

```env
# Server Configuration
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# MongoDB Connection
# For local MongoDB:
MONGODB_URI=mongodb://localhost:27017/restaurant-booking

# For MongoDB Atlas (cloud):
# MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/restaurant-booking?retryWrites=true&w=majority

# OpenAI API (Required)
OPENAI_API_KEY=sk-your-openai-api-key-here

# LiveKit Configuration (Required)
LIVEKIT_API_KEY=your-livekit-api-key
LIVEKIT_API_SECRET=your-livekit-api-secret
LIVEKIT_URL=wss://your-project.livekit.cloud

# Weather API (Optional but recommended)
WEATHER_API_KEY=your-openweathermap-api-key
WEATHER_API_URL=https://api.openweathermap.org/data/2.5
RESTAURANT_LOCATION=New Delhi,IN
```

#### Frontend (.env in `/fe` folder)

Create a file named `.env` in the `fe` directory:

```env
VITE_API_URL=http://localhost:5000/api
VITE_LIVEKIT_URL=wss://your-project.livekit.cloud
```

### Step 4: Start MongoDB

**Local MongoDB:**
```bash
# Windows (if installed as service)
net start MongoDB

# Or run mongod directly
mongod --dbpath /path/to/data/db
```

**MongoDB Atlas:**
- No action needed, just ensure your IP is whitelisted in Atlas

### Step 5: Start the Application

**Terminal 1 - Backend:**
```bash
cd server
npm run dev
```

You should see:
```
✅ Server running on port 5000
   Environment: development
   API: http://localhost:5000/api
   Health: http://localhost:5000/health
✅ Connected to MongoDB
   Database: restaurant-booking
```

**Terminal 2 - Frontend:**
```bash
cd fe
npm run dev
```

You should see:
```
  VITE v5.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

### Step 6: Access the Application

Open your browser and navigate to:
```
http://localhost:5173
```

---

## 🔧 Configuration Details

### MongoDB Setup Options

#### Option A: Local MongoDB

1. Download MongoDB Community Server from [mongodb.com](https://www.mongodb.com/try/download/community)
2. Install with default settings
3. Start MongoDB service
4. Use connection string: `mongodb://localhost:27017/restaurant-booking`

#### Option B: MongoDB Atlas (Cloud)

1. Create account at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Create a free cluster (M0 Sandbox)
3. Create database user with password
4. Add your IP to the access list (or allow from anywhere for development)
5. Get connection string from "Connect" → "Connect your application"
6. Replace `<password>` with your database user password

### LiveKit Setup

1. Go to [cloud.livekit.io](https://cloud.livekit.io/)
2. Create a new project
3. From project settings, copy:
   - **API Key** → `LIVEKIT_API_KEY`
   - **API Secret** → `LIVEKIT_API_SECRET`
   - **WebSocket URL** → `LIVEKIT_URL` (format: `wss://your-project.livekit.cloud`)

### OpenWeatherMap Setup

1. Sign up at [openweathermap.org](https://openweathermap.org/api)
2. Go to "API Keys" in your account
3. Copy your API key → `WEATHER_API_KEY`
4. Set `RESTAURANT_LOCATION` to your city (format: `City,CountryCode`)
   - Examples: `New Delhi,IN`, `New York,US`, `London,GB`

---

## 🐛 Troubleshooting

### Common Issues

#### "Cannot connect to MongoDB"

```bash
# Check if MongoDB is running
# Windows:
sc query MongoDB

# Linux/Mac:
sudo systemctl status mongod
```

**Fix:** Start MongoDB service or check connection string in `.env`

#### "OpenAI API key invalid"

- Verify key starts with `sk-`
- Check for leading/trailing spaces in `.env`
- Ensure you have credits in your OpenAI account

#### "LiveKit connection failed"

- Verify WebSocket URL starts with `wss://`
- Check API Key and Secret are correct
- Ensure your LiveKit project is active

#### "Microphone not working"

- Browser must be accessed via `localhost` or `https://`
- Grant microphone permissions when prompted
- Check if another application is using the microphone

#### "Weather not loading"

- Verify `WEATHER_API_KEY` is set
- Check location format (e.g., `City,CountryCode`)
- Weather is optional - app works without it

#### "Transcription returning empty"

- Speak clearly and ensure microphone is working
- Check audio file size (must be > 3KB)
- Verify OpenAI API key has Whisper access

### Checking Server Health

```bash
curl http://localhost:5000/health
```

Expected response:
```json
{
  "status": "ok",
  "timestamp": "2024-12-03T10:00:00.000Z",
  "uptime": 123.456
}
```

---

## 📁 File Structure After Setup

```
Restaurant-Booking-Voice-Agent/
├── .env                    # Root env (optional)
├── README.md
├── SETUP.md               # This file
├── fe/
│   ├── .env               # Frontend environment variables
│   ├── node_modules/      # Frontend dependencies
│   ├── package.json
│   └── src/
└── server/
    ├── .env               # Backend environment variables
    ├── node_modules/      # Backend dependencies
    ├── package.json
    └── src/
```

---

## 🔒 Security Notes

1. **Never commit `.env` files** - They contain sensitive API keys
2. **Add `.env` to `.gitignore`** - Already configured in this project
3. **Use environment-specific keys** - Different keys for dev/staging/production
4. **Rotate API keys regularly** - Especially if exposed accidentally
5. **Restrict MongoDB access** - Use authentication and IP whitelisting

---

## 🚢 Production Deployment

For production deployment, consider:

1. **Environment Variables** - Use your hosting platform's secrets management
2. **MongoDB Atlas** - Use a dedicated cluster with proper authentication
3. **HTTPS** - Required for microphone access in browsers
4. **CORS** - Update `CLIENT_URL` to your production domain
5. **LiveKit** - Upgrade to a paid plan for production traffic

### Example Production Environment

```env
# server/.env (production)
PORT=5000
NODE_ENV=production
CLIENT_URL=https://yourdomain.com
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/restaurant-booking
OPENAI_API_KEY=sk-production-key
LIVEKIT_API_KEY=prod-api-key
LIVEKIT_API_SECRET=prod-api-secret
LIVEKIT_URL=wss://your-prod-project.livekit.cloud
WEATHER_API_KEY=your-weather-key
RESTAURANT_LOCATION=New Delhi,IN
```

---

## 📞 Support

If you encounter issues not covered here:

1. Check the [README.md](./README.md) for more details
2. Review server logs for error messages
3. Check browser console for frontend errors
4. Open an issue on GitHub with:
   - Error message
   - Steps to reproduce
   - Environment details (OS, Node version, browser)

---

## ✅ Setup Checklist

- [ ] Node.js 18+ installed
- [ ] MongoDB running (local or Atlas)
- [ ] OpenAI API key obtained
- [ ] LiveKit account created and configured
- [ ] OpenWeatherMap API key obtained (optional)
- [ ] Backend `.env` configured
- [ ] Frontend `.env` configured
- [ ] Backend dependencies installed (`npm install` in /server)
- [ ] Frontend dependencies installed (`npm install` in /fe)
- [ ] Backend running on port 5000
- [ ] Frontend running on port 5173
- [ ] Health check passing (`/health` endpoint)
- [ ] MongoDB connected (check server logs)
- [ ] Voice booking working in browser
