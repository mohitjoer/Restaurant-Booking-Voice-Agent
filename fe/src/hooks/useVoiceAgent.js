import { useState, useCallback } from 'react';
import { bookingAPI } from '../services/api';

export function useVoiceAgent() {
  const [bookingData, setBookingData] = useState({
    customerName: '',
    numberOfGuests: 0,
    bookingDate: '',
    bookingTime: '',
    cuisinePreference: '',
    specialRequests: '',
    location: 'New York,US',
  });

  const [conversationState, setConversationState] = useState('greeting'); 
  const [collectedInfo, setCollectedInfo] = useState({});

  const processVoiceInput = useCallback((transcript) => {
    const lowerTranscript = transcript.toLowerCase();


    const updates = {};

    const guestMatch = lowerTranscript.match(/(\d+)\s*(people|guests|persons)/);
    if (guestMatch) {
      updates.numberOfGuests = parseInt(guestMatch[1]);
    }

    const cuisines = ['italian', 'chinese', 'indian', 'mexican', 'american'];
    cuisines.forEach(cuisine => {
      if (lowerTranscript.includes(cuisine)) {
        updates.cuisinePreference = cuisine.charAt(0).toUpperCase() + cuisine.slice(1);
      }
    });

    if (lowerTranscript.includes('birthday')) {
      updates.specialRequests = (updates.specialRequests || '') + ' Birthday celebration';
    }
    if (lowerTranscript.includes('anniversary')) {
      updates.specialRequests = (updates.specialRequests || '') + ' Anniversary celebration';
    }


    setCollectedInfo(prev => ({ ...prev, ...updates }));
    setBookingData(prev => ({ ...prev, ...updates }));

    return updates;
  }, []);

  const generateAgentResponse = useCallback((state, info) => {
    switch (state) {
      case 'greeting':
        return "Hello! Welcome to our restaurant booking service. I'm here to help you reserve a table. How many guests will be dining with us?";
      
      case 'collecting_guests':
        if (info.numberOfGuests) {
          return `Great! Table for ${info.numberOfGuests}. What type of cuisine would you prefer? We offer Italian, Chinese, Indian, Mexican, and American.`;
        }
        return "I didn't catch that. How many people will be joining you?";
      
      case 'collecting_cuisine':
        if (info.cuisinePreference) {
          return `Excellent choice! ${info.cuisinePreference} cuisine it is. What date and time would work best for you?`;
        }
        return "What type of cuisine would you like?";
      
      case 'collecting_datetime':
        if (info.bookingDate && info.bookingTime) {
          return `Perfect! Let me check the weather for ${info.bookingDate}. Any special requests or occasions we should know about?`;
        }
        return "When would you like to dine with us?";
      
      case 'confirming':
        return `Let me confirm your booking: ${info.numberOfGuests} guests, ${info.cuisinePreference} cuisine, on ${info.bookingDate} at ${info.bookingTime}. ${info.specialRequests || 'No special requests'}. Shall I proceed with this reservation?`;
      
      case 'completed':
        return "Your table has been reserved! You'll receive a confirmation shortly. thank you for reserving a spot fo you";
      
      default:
        return "I'm here to help with your reservation. What would you like to do?";
    }
  }, []);

  const submitBooking = async () => {
    try {
      const result = await bookingAPI.createBooking(bookingData);
      return result;
    } catch (error) {
      console.error('Booking error:', error);
      throw error;
    }
  };

  return {
    bookingData,
    setBookingData,
    conversationState,
    setConversationState,
    collectedInfo,
    processVoiceInput,
    generateAgentResponse,
    submitBooking,
  };
}