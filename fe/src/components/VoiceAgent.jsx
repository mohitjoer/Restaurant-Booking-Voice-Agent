/**
 * VoiceAgent Component
 * 
 * Main voice booking interface component that handles:
 * - Real-time voice recording with Voice Activity Detection (VAD)
 * - Audio playback for AI responses
 * - Conversation display and booking status tracking
 * - Booking history management
 * 
 * Uses LiveKit for real-time audio infrastructure and
 * Web Audio API for client-side voice activity detection.
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { LiveKitRoom, RoomAudioRenderer } from '@livekit/components-react';
import { Mic, MicOff, Phone, PhoneOff, Square, CheckCircle, Calendar, Users, Utensils, Cloud, Clock, History, RefreshCw, Trash2, X } from 'lucide-react';
import { livekitAPI, agentAPI, bookingAPI } from '../services/api';

export default function VoiceAgent() {
  // ============================================
  // STATE MANAGEMENT
  // ============================================
  
  // Connection state
  const [token, setToken] = useState('');                    // LiveKit room token
  const [connected, setConnected] = useState(false);         // Is call active?
  const [loading, setLoading] = useState(false);             // Connection in progress
  const [participantId, setParticipantId] = useState('');    // Unique session ID
  
  // Conversation state
  const [messages, setMessages] = useState([]);              // Chat history
  const [collectedInfo, setCollectedInfo] = useState({});    // Booking details collected
  const [weatherInfo, setWeatherInfo] = useState(null);      // Weather forecast data
  const [seatingPreference, setSeatingPreference] = useState('any');
  const [sessionStage, setSessionStage] = useState('greeting');
  
  // Audio state
  const [isRecording, setIsRecording] = useState(false);     // Microphone active?
  const [isProcessing, setIsProcessing] = useState(false);   // Transcription in progress?
  const [isSpeaking, setIsSpeaking] = useState(false);       // AI audio playing?
  
  // Booking state
  const [bookingComplete, setBookingComplete] = useState(false);
  const [savedBooking, setSavedBooking] = useState(null);
  const [bookingHistory, setBookingHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  
  // ============================================
  // REFS (for non-reactive values)
  // ============================================
  
  const mediaRecorderRef = useRef(null);      // MediaRecorder instance
  const mediaStreamRef = useRef(null);        // Microphone stream
  const audioChunksRef = useRef([]);          // Recorded audio chunks
  const audioContextRef = useRef(null);       // Web Audio API context
  const analyserRef = useRef(null);           // Audio frequency analyzer for VAD
  const silenceTimeoutRef = useRef(null);     // Silence detection timeout
  const isRecordingRef = useRef(false);       // Sync ref for recording state
  const autoDisconnectRef = useRef(false);    // Should auto-disconnect after response?
  const currentAudioRef = useRef(null);       // Currently playing audio element

  // ============================================
  // BOOKING HISTORY FUNCTIONS
  // ============================================

  /**
   * Fetches all bookings from the server for display in history
   */
  const fetchBookingHistory = async () => {
    setLoadingHistory(true);
    try {
      const response = await bookingAPI.getAll();
      if (response.success) {
        setBookingHistory(response.bookings || []);
      }
    } catch (error) {
      console.error('Error fetching booking history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  /**
   * Cancels/deletes a booking and refreshes the history
   */
  const cancelBooking = async (bookingId) => {
    try {
      await bookingAPI.delete(bookingId);
      fetchBookingHistory();
    } catch (error) {
      console.error('Error cancelling booking:', error);
    }
  };

  // Load booking history on component mount
  useEffect(() => {
    fetchBookingHistory();
  }, []);

  // ============================================
  // AUDIO PLAYBACK FUNCTIONS
  // ============================================

  /**
   * Plays base64-encoded audio from the server (TTS responses).
   * Handles auto-disconnect after booking completion.
   * 
   * @param {string} audioBase64 - Base64 encoded MP3 audio
   * @param {boolean} shouldAutoDisconnect - End call after audio finishes?
   * @returns {Promise} Resolves when audio finishes playing
   */
  const playBase64Audio = (audioBase64, shouldAutoDisconnect = false) => {
    return new Promise((resolve) => {
      try {
        // Stop any currently playing audio
        if (currentAudioRef.current) {
          currentAudioRef.current.pause();
          currentAudioRef.current = null;
        }
        
        setIsSpeaking(true);
        
        // Convert base64 to audio blob
        const audioData = atob(audioBase64);
        const audioArray = new Uint8Array(audioData.length);
        for (let i = 0; i < audioData.length; i++) {
          audioArray[i] = audioData.charCodeAt(i);
        }
        const audioBlob = new Blob([audioArray], { type: 'audio/mpeg' });
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        currentAudioRef.current = audio;
        
        audio.onended = () => {
          URL.revokeObjectURL(audioUrl);
          setIsSpeaking(false);
          currentAudioRef.current = null;
          resolve();
          
          // Auto-disconnect after booking confirmation
          if (shouldAutoDisconnect) {
            setTimeout(() => {
              disconnect();
            }, 1500);
          }
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          currentAudioRef.current = null;
          resolve();
        };
        audio.play();
      } catch (error) {
        console.error('Error playing audio:', error);
        setIsSpeaking(false);
        currentAudioRef.current = null;
        resolve();
      }
    });
  };

  /**
   * Updates local state from server response payload.
   * Keeps UI in sync with conversation progress.
   */
  const syncSessionState = (payload = {}) => {
    if (payload.stage) setSessionStage(payload.stage);
    if (payload.collectedInfo) setCollectedInfo(payload.collectedInfo);
    if (payload.weatherInfo) setWeatherInfo(payload.weatherInfo);
    if (payload.seatingPreference) setSeatingPreference(payload.seatingPreference);
    if (payload.bookingComplete) setBookingComplete(payload.bookingComplete);
    if (payload.booking) setSavedBooking(payload.booking);
    if (payload.textResponse) {
      setMessages(prev => [...prev, { role: 'assistant', content: payload.textResponse }]);
    }
  };

  // ============================================
  // CONNECTION MANAGEMENT
  // ============================================

  /**
   * Initiates connection to the voice agent.
   * Gets LiveKit token, connects to room, and plays greeting.
   */
  const connectToAgent = async () => {
    setLoading(true);
    try {
      // Generate unique session ID
      const odometrId = `user-${Date.now()}`;
      setParticipantId(odometrId);

      // Get LiveKit room token
      const tokenResponse = await livekitAPI.getToken('restaurant-booking', odometrId);
      if (tokenResponse.success) {
        setToken(tokenResponse.token);
        setConnected(true);

        // Get and play welcome greeting
        const greetingResponse = await agentAPI.getGreeting(odometrId);
        if (greetingResponse.success) {
          syncSessionState(greetingResponse);
          if (greetingResponse.audioBase64) {
            await playBase64Audio(greetingResponse.audioBase64);
          }
        }
      }
    } catch (error) {
      console.error('Connection error:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Disconnects from the voice agent and resets all state.
   * Stops any playing audio, cleans up resources, refreshes history.
   */
  const disconnect = () => {
    // Stop any playing audio immediately
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current = null;
    }
    
    // Reset all state
    setIsSpeaking(false);
    setIsProcessing(false);
    setLoading(false);
    stopRecording();
    cleanupAudio();
    
    // Cleanup server session
    if (participantId) {
      agentAPI.cleanup(participantId).catch(console.error);
    }
    
    // Reset to initial state
    setConnected(false);
    setToken('');
    setMessages([]);
    setCollectedInfo({});
    setWeatherInfo(null);
    setSeatingPreference('any');
    setSessionStage('greeting');
    setBookingComplete(false);
    setSavedBooking(null);
    setParticipantId('');
    
    // Refresh booking history to show new booking
    fetchBookingHistory();
  };

  /**
   * Cleans up audio resources (AudioContext, MediaStream, timeouts)
   */
  const cleanupAudio = () => {
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
  };

  // ============================================
  // TRANSCRIPTION & INTERACTION
  // ============================================

  /**
   * Handles completed transcription - sends to server for processing
   * and plays the response audio.
   */
  const handleTranscriptReady = useCallback(async (transcript) => {
    if (!transcript || !participantId) return;

    // Add user message to conversation display
    setMessages(prev => [...prev, { role: 'user', content: transcript }]);

    try {
      // Send to server for processing
      const response = await agentAPI.interact({
        participantId,
        transcript,
      });

      if (response.success) {
        syncSessionState(response);
        if (response.audioBase64) {
          // Auto-disconnect after booking is complete
          const shouldAutoDisconnect = response.bookingComplete && response.booking;
          await playBase64Audio(response.audioBase64, shouldAutoDisconnect);
        }
      }
    } catch (error) {
      console.error('Interaction error:', error);
    }
  }, [participantId]);

  /**
   * Sends recorded audio to server for transcription via Whisper.
   * Filters out very small audio chunks (likely noise/silence).
   */
  const processAudioChunk = async (audioBlob) => {
    // Skip audio chunks too small to contain speech (< 3KB)
    if (audioBlob.size < 3000) {  
      console.log('Audio too small, skipping:', audioBlob.size);
      return false;
    }

    setIsProcessing(true);
    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, `recording-${Date.now()}.webm`);

      console.log('Sending audio for transcription:', audioBlob.size, 'bytes');

      const response = await agentAPI.transcribe(formData);
      
      if (response.success && response.transcript?.trim()) {
        console.log('Transcription received:', response.transcript);
        await handleTranscriptReady(response.transcript.trim());
        return true;
      } else {
        console.log('No transcript received or empty');
        return false;
      }
    } catch (error) {
      console.error('Transcription error:', error);
      return false;
    } finally {
      setIsProcessing(false);
    }
  };

  // ============================================
  // VOICE ACTIVITY DETECTION (VAD)
  // ============================================

  /**
   * Stops the current recording session
   */
  const stopRecording = useCallback(() => {
    isRecordingRef.current = false;
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current);
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  /**
   * Starts recording with Voice Activity Detection.
   * 
   * Uses Web Audio API AnalyserNode to detect voice vs silence.
   * Automatically stops recording after 800ms of silence.
   * Maximum recording time: 10 seconds.
   */
  const startRecording = useCallback(async () => {
    // Don't start if already recording, speaking, or processing
    if (isRecordingRef.current || isSpeaking || isProcessing) {
      return;
    }

    try {
      // Clean up any existing stream
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000,
        } 
      });
      mediaStreamRef.current = stream;

      // Setup Web Audio API for voice activity detection
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 512;
      analyserRef.current.smoothingTimeConstant = 0.5;
      source.connect(analyserRef.current);

      // Find best supported audio format
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/webm';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'audio/ogg;codecs=opus';
          if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = '';
          }
        }
      }

      const recorderOptions = mimeType ? { mimeType } : {};
      const recorder = new MediaRecorder(stream, recorderOptions);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      // VAD configuration
      let hasVoice = false;          // Has any voice been detected?
      let silenceStart = null;       // When did silence begin?
      const SILENCE_THRESHOLD = 800; // ms of silence before stopping
      const VOICE_THRESHOLD = 12;    // Audio level to consider "voice"

      // Collect audio chunks
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      // Process audio when recording stops
      recorder.onstop = async () => {
        if (audioChunksRef.current.length > 0) {
          const audioBlob = new Blob(audioChunksRef.current, { 
            type: mimeType || 'audio/webm' 
          });
          audioChunksRef.current = [];
          
          // Only process if voice was detected
          if (hasVoice) {
            await processAudioChunk(audioBlob);
          }
        }
      };

      /**
       * Voice Activity Detection loop
       * Monitors audio levels to detect speech and silence.
       * Stops recording after SILENCE_THRESHOLD ms of silence.
       */
      const checkVoiceActivity = () => {
        if (!isRecordingRef.current || !analyserRef.current) return;

        // Get frequency data for analysis
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        
        // Calculate average audio level
        const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
        
        if (average > VOICE_THRESHOLD) {
          // Voice detected - reset silence timer
          hasVoice = true;
          silenceStart = null;
        } else if (hasVoice) {
          // Silence after voice - start/check timer
          if (!silenceStart) {
            silenceStart = Date.now();
          } else if (Date.now() - silenceStart > SILENCE_THRESHOLD) {
            // Enough silence - stop recording
            stopRecording();
            return;
          }
        }

        // Continue monitoring
        if (isRecordingRef.current) {
          requestAnimationFrame(checkVoiceActivity);
        }
      };

      // Start recording with 100ms chunk intervals
      recorder.start(100);
      isRecordingRef.current = true;
      setIsRecording(true);

      // Begin VAD monitoring
      checkVoiceActivity();

      // Safety timeout - max 10 seconds recording
      silenceTimeoutRef.current = setTimeout(() => {
        if (isRecordingRef.current) {
          stopRecording();
        }
      }, 10000);

    } catch (error) {
      console.error('Recording error:', error);
      setIsRecording(false);
      isRecordingRef.current = false;
    }
  }, [isSpeaking, isProcessing, stopRecording]);

  // ============================================
  // EFFECTS
  // ============================================

  // Auto-start recording when connected and not speaking/processing
  useEffect(() => {
    if (connected && !isSpeaking && !isProcessing && !isRecording) {
      const timer = setTimeout(() => {
        startRecording();
      }, 200);  // Small delay for smoother UX
      return () => clearTimeout(timer);
    }
  }, [connected, isSpeaking, isProcessing, isRecording, startRecording]);

  // Cleanup audio when disconnected
  useEffect(() => {
    if (!connected) {
      cleanupAudio();
    }
  }, [connected]);

  // Cleanup on component unmount
  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, []);

  // ============================================
  // HELPER FUNCTIONS
  // ============================================

  /**
   * Formats a date string for display
   */
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    });
  };

  /**
   * Converts 24-hour time to 12-hour format with AM/PM
   */
  const formatTime = (timeStr) => {
    if (!timeStr) return '';
    const [hours, minutes] = timeStr.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  /**
   * Returns CSS classes for booking status badges
   */
  const getStatusColor = (status) => {
    switch (status) {
      case 'confirmed': return 'bg-green-100 text-green-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      case 'completed': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  // ============================================
  // RENDER
  // ============================================

  return (
    <div className="min-h-screen bg-linear-to-br from-amber-50 via-orange-50 to-red-50">
      {/* Header */}
      <header className="bg-linear-to-r from-amber-600 to-orange-600 text-white py-6 px-4 shadow-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-4xl">🍽️</span>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold">Gourmet Garden</h1>
              <p className="text-amber-100 text-sm">Voice-Powered Table Reservations</p>
            </div>
          </div>
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-all"
          >
            <History className="w-5 h-5" />
            <span className="hidden md:inline">Booking History</span>
            {bookingHistory.length > 0 && (
              <span className="bg-white text-amber-600 text-xs font-bold px-2 py-0.5 rounded-full">
                {bookingHistory.length}
              </span>
            )}
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4 md:p-8">
        {/* Booking History Modal */}
        {showHistory && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
              <div className="bg-linear-to-r from-amber-500 to-orange-500 text-white p-4 flex items-center justify-between">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <History className="w-6 h-6" />
                  Booking History
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={fetchBookingHistory}
                    disabled={loadingHistory}
                    className="p-2 hover:bg-white/20 rounded-lg transition-all"
                  >
                    <RefreshCw className={`w-5 h-5 ${loadingHistory ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    onClick={() => setShowHistory(false)}
                    className="p-2 hover:bg-white/20 rounded-lg transition-all"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div className="overflow-y-auto max-h-[60vh] p-4">
                {loadingHistory ? (
                  <div className="flex items-center justify-center py-12">
                    <RefreshCw className="w-8 h-8 text-amber-500 animate-spin" />
                  </div>
                ) : bookingHistory.length === 0 ? (
                  <div className="text-center py-12">
                    <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No bookings yet</p>
                    <p className="text-gray-400 text-sm">Your reservations will appear here</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {bookingHistory.map((booking) => (
                      <div
                        key={booking._id || booking.bookingId}
                        className="bg-gray-50 rounded-xl p-4 border border-gray-100 hover:shadow-md transition-all"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <p className="font-mono text-sm text-amber-600 font-medium">
                              #{booking.bookingId}
                            </p>
                            <p className="font-semibold text-gray-800">{booking.customerName}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(booking.status)}`}>
                              {booking.status}
                            </span>
                            {booking.status === 'confirmed' && (
                              <button
                                onClick={() => cancelBooking(booking._id)}
                                className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                title="Cancel booking"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          <div className="flex items-center gap-2 text-gray-600">
                            <Calendar className="w-4 h-4" />
                            <span>{formatDate(booking.bookingDate)}</span>
                          </div>
                          <div className="flex items-center gap-2 text-gray-600">
                            <Clock className="w-4 h-4" />
                            <span>{formatTime(booking.bookingTime)}</span>
                          </div>
                          <div className="flex items-center gap-2 text-gray-600">
                            <Users className="w-4 h-4" />
                            <span>{booking.numberOfGuests} guests</span>
                          </div>
                          <div className="flex items-center gap-2 text-gray-600">
                            <Utensils className="w-4 h-4" />
                            <span>{booking.cuisinePreference}</span>
                          </div>
                        </div>
                        {booking.weatherInfo && (
                          <div className="mt-2 pt-2 border-t border-gray-200 flex items-center gap-2 text-sm text-gray-500">
                            <Cloud className="w-4 h-4" />
                            <span>{booking.weatherInfo.temperature}°C, {booking.weatherInfo.description}</span>
                            <span className="text-amber-600">• {booking.seatingPreference} seating</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {!connected ? (
          <div className="flex flex-col items-center space-y-8 py-8">
            {/* Hero Section */}
            <div className="text-center max-w-2xl">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-800 mb-4">
                Book Your Perfect Dining Experience
              </h2>
              <p className="text-gray-600 text-lg">
                Simply speak to our AI assistant to reserve your table. It's quick, easy, and natural.
              </p>
            </div>

            {/* Main Booking Card */}
            <div className="bg-white rounded-2xl shadow-xl p-8 text-center max-w-md w-full border border-amber-100">
              <div className="w-32 h-32 bg-linear-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
                <Phone className="w-16 h-16 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-gray-800 mb-2">Start Voice Booking</h3>
              <p className="text-gray-500 mb-6">
                Click below to speak with our AI assistant and book your table in seconds.
              </p>
              <button
                onClick={connectToAgent}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 px-8 py-4 bg-linear-to-r from-amber-500 to-orange-500 text-white rounded-xl hover:from-amber-600 hover:to-orange-600 disabled:opacity-50 transition-all text-lg font-semibold shadow-lg hover:shadow-xl"
              >
                <Phone className="w-6 h-6" />
                {loading ? 'Connecting...' : 'Start Booking Call'}
              </button>
            </div>

            {/* Features */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-3xl">
              <div className="bg-white/80 backdrop-blur rounded-xl p-4 text-center">
                <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Mic className="w-6 h-6 text-amber-600" />
                </div>
                <h4 className="font-semibold text-gray-800">Voice Powered</h4>
                <p className="text-sm text-gray-500">Just speak naturally</p>
              </div>
              <div className="bg-white/80 backdrop-blur rounded-xl p-4 text-center">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Cloud className="w-6 h-6 text-blue-600" />
                </div>
                <h4 className="font-semibold text-gray-800">Weather Smart</h4>
                <p className="text-sm text-gray-500">Seating suggestions</p>
              </div>
              <div className="bg-white/80 backdrop-blur rounded-xl p-4 text-center">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>
                <h4 className="font-semibold text-gray-800">Instant Confirm</h4>
                <p className="text-sm text-gray-500">Real-time booking</p>
              </div>
            </div>

            {/* Recent Bookings Preview */}
            {bookingHistory.length > 0 && (
              <div className="w-full max-w-2xl">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-semibold text-gray-700">Recent Bookings</h3>
                  <button
                    onClick={() => setShowHistory(true)}
                    className="text-amber-600 hover:text-amber-700 text-sm font-medium"
                  >
                    View All →
                  </button>
                </div>
                <div className="grid gap-3">
                  {bookingHistory.slice(0, 2).map((booking) => (
                    <div
                      key={booking._id || booking.bookingId}
                      className="bg-white rounded-xl p-4 shadow-sm flex items-center justify-between"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center">
                          <Calendar className="w-5 h-5 text-amber-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-800">{booking.customerName}</p>
                          <p className="text-sm text-gray-500">
                            {formatDate(booking.bookingDate)} at {formatTime(booking.bookingTime)}
                          </p>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(booking.status)}`}>
                        {booking.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <LiveKitRoom
            token={token}
            serverUrl={import.meta.env.VITE_LIVEKIT_URL}
            connect={true}
            audio={true}
            video={false}
          >
            <div className="space-y-6">
              {/* Booking Complete Banner */}
              {bookingComplete && savedBooking && (
                <div className="bg-linear-to-r from-green-500 to-emerald-500 rounded-2xl p-6 flex items-center gap-4 text-white shadow-lg">
                  <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                    <CheckCircle className="w-10 h-10" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Booking Confirmed!</h3>
                    <p className="text-green-100">Your reservation has been saved successfully.</p>
                    <p className="font-mono mt-1 bg-white/20 px-3 py-1 rounded-lg inline-block">
                      ID: {savedBooking.bookingId}
                    </p>
                  </div>
                </div>
              )}

              {/* Main Call Interface */}
              <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
                {/* Call Header */}
                <div className="bg-linear-to-r from-amber-500 to-orange-500 text-white p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                        <Phone className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-semibold">Booking Assistant</p>
                        <p className="text-sm text-amber-100 capitalize">{sessionStage.replace(/_/g, ' ')}</p>
                      </div>
                    </div>
                    <button
                      onClick={disconnect}
                      className="flex items-center gap-2 px-4 py-2 bg-red-500 hover:bg-red-600 rounded-lg transition-all"
                    >
                      <PhoneOff className="w-5 h-5" />
                      End Call
                    </button>
                  </div>
                </div>

                {/* Call Body */}
                <div className="p-6">
                  {/* Recording Status */}
                  <div className="flex flex-col items-center space-y-4 mb-6">
                    <div className={`w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 shadow-lg ${
                      isSpeaking ? 'bg-linear-to-br from-purple-500 to-violet-600 animate-pulse' :
                      isRecording ? 'bg-linear-to-br from-red-500 to-rose-600 animate-pulse' : 
                      isProcessing ? 'bg-linear-to-br from-amber-500 to-orange-600' : 
                      'bg-linear-to-br from-gray-400 to-gray-500'
                    }`}>
                      {isSpeaking ? (
                        <span className="text-3xl">🔊</span>
                      ) : isRecording ? (
                        <Mic className="w-12 h-12 text-white" />
                      ) : isProcessing ? (
                        <RefreshCw className="w-12 h-12 text-white animate-spin" />
                      ) : (
                        <MicOff className="w-12 h-12 text-white" />
                      )}
                    </div>
                    
                    <div className="text-center">
                      <p className="text-lg font-semibold text-gray-800">
                        {isSpeaking && '🔊 Agent Speaking...'}
                        {isRecording && !isSpeaking && '🎙️ Listening... (speak now)'}
                        {isProcessing && !isSpeaking && '⏳ Processing...'}
                        {!isRecording && !isProcessing && !isSpeaking && '⏸️ Getting ready...'}
                      </p>
                    </div>

                    {isRecording && (
                      <button
                        onClick={stopRecording}
                        className="flex items-center gap-2 px-6 py-2 bg-orange-500 text-white rounded-full hover:bg-orange-600 transition-all"
                      >
                        <Square className="w-4 h-4" />
                        Done Speaking
                      </button>
                    )}
                  </div>

                  {/* Content Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Conversation */}
                    <div className="bg-gray-50 rounded-xl p-4">
                      <h3 className="font-semibold mb-3 text-gray-700 flex items-center gap-2">
                        <span>💬</span> Conversation
                      </h3>
                      <div className="max-h-64 overflow-y-auto space-y-2">
                        {messages.length === 0 && (
                          <p className="text-gray-400 text-sm italic text-center py-8">
                            Conversation will appear here...
                          </p>
                        )}
                        {messages.map((msg, idx) => (
                          <div
                            key={idx}
                            className={`p-3 rounded-xl ${
                              msg.role === 'user' 
                                ? 'bg-amber-100 ml-8' 
                                : 'bg-white mr-8 shadow-sm'
                            }`}
                          >
                            <span className="text-xs font-medium text-gray-500 block mb-1">
                              {msg.role === 'user' ? '👤 You' : '🤖 Assistant'}
                            </span>
                            <p className="text-gray-800 text-sm">{msg.content}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Booking Details */}
                    <div className="space-y-4">
                      {Object.keys(collectedInfo).length > 0 && (
                        <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
                          <h3 className="font-semibold mb-3 text-gray-700 flex items-center gap-2">
                            <span>📋</span> Booking Details
                          </h3>
                          <div className="space-y-2">
                            {collectedInfo.customerName && (
                              <div className="flex items-center gap-3 text-sm bg-white rounded-lg p-2">
                                <span className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center">👤</span>
                                <div>
                                  <p className="text-xs text-gray-500">Name</p>
                                  <p className="font-medium">{collectedInfo.customerName}</p>
                                </div>
                              </div>
                            )}
                            {collectedInfo.numberOfGuests && (
                              <div className="flex items-center gap-3 text-sm bg-white rounded-lg p-2">
                                <span className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center"><Users className="w-4 h-4 text-amber-600" /></span>
                                <div>
                                  <p className="text-xs text-gray-500">Guests</p>
                                  <p className="font-medium">{collectedInfo.numberOfGuests} people</p>
                                </div>
                              </div>
                            )}
                            {collectedInfo.bookingDate && (
                              <div className="flex items-center gap-3 text-sm bg-white rounded-lg p-2">
                                <span className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center"><Calendar className="w-4 h-4 text-amber-600" /></span>
                                <div>
                                  <p className="text-xs text-gray-500">Date</p>
                                  <p className="font-medium">{formatDate(collectedInfo.bookingDate)}</p>
                                </div>
                              </div>
                            )}
                            {collectedInfo.bookingTime && (
                              <div className="flex items-center gap-3 text-sm bg-white rounded-lg p-2">
                                <span className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center"><Clock className="w-4 h-4 text-amber-600" /></span>
                                <div>
                                  <p className="text-xs text-gray-500">Time</p>
                                  <p className="font-medium">{formatTime(collectedInfo.bookingTime)}</p>
                                </div>
                              </div>
                            )}
                            {collectedInfo.cuisinePreference && (
                              <div className="flex items-center gap-3 text-sm bg-white rounded-lg p-2">
                                <span className="w-8 h-8 bg-amber-100 rounded-full flex items-center justify-center"><Utensils className="w-4 h-4 text-amber-600" /></span>
                                <div>
                                  <p className="text-xs text-gray-500">Cuisine</p>
                                  <p className="font-medium">{collectedInfo.cuisinePreference}</p>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Weather Info */}
                      {weatherInfo && (
                        <div className="bg-linear-to-br from-sky-100 to-blue-100 rounded-xl p-4 border border-sky-200">
                          <h3 className="font-semibold mb-3 text-gray-700 flex items-center gap-2">
                            <Cloud className="w-5 h-5 text-sky-600" />
                            Weather Forecast
                          </h3>
                          <div className="flex items-center gap-4">
                            <div className="text-4xl">
                              {weatherInfo.condition?.includes('rain') ? '🌧️' :
                               weatherInfo.condition?.includes('cloud') ? '☁️' :
                               weatherInfo.condition?.includes('clear') ? '☀️' :
                               weatherInfo.condition?.includes('snow') ? '❄️' : '🌤️'}
                            </div>
                            <div>
                              <p className="text-3xl font-bold text-gray-800">{weatherInfo.temperature}°C</p>
                              <p className="text-sm text-gray-600 capitalize">{weatherInfo.description}</p>
                            </div>
                          </div>
                          <div className="mt-3 pt-3 border-t border-sky-200">
                            <p className="text-sm text-sky-700">
                              <span className="font-medium">Recommended:</span>{' '}
                              <span className="capitalize">{seatingPreference}</span> seating
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <RoomAudioRenderer />
          </LiveKitRoom>
        )}
      </div>
    </div>
  );
}