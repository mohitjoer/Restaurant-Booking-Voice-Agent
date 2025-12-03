/**
 * LiveKit Routes
 * 
 * Handles LiveKit token generation for real-time audio rooms.
 * LiveKit provides the WebRTC infrastructure for voice communication
 * between the browser and server.
 */

import express from 'express';
import { AccessToken } from 'livekit-server-sdk';

const router = express.Router();

/**
 * POST /token
 * 
 * Generates a LiveKit access token for joining an audio room.
 * The token grants permissions to publish and subscribe to audio streams.
 * 
 * @body {string} roomName - Name of the room to join (e.g., "restaurant-booking")
 * @body {string} participantName - Unique identifier for the participant
 * @returns {object} { success: boolean, token: string, url: string }
 */
router.post('/token', async (req, res) => {
  try {
    const { roomName, participantName } = req.body;

    if (!roomName || !participantName) {
      return res.status(400).json({
        success: false,
        message: 'roomName and participantName are required'
      });
    }

    // Create access token with 10-hour TTL
    const at = new AccessToken(
      process.env.LIVEKIT_API_KEY,
      process.env.LIVEKIT_API_SECRET,
      {
        identity: participantName,
        ttl: '10h',
      }
    );

    // Grant room permissions
    at.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish: true,    // Can send audio
      canSubscribe: true,  // Can receive audio
    });

    const token = await at.toJwt();

    res.json({
      success: true,
      token,
      url: process.env.LIVEKIT_URL
    });
  } catch (error) {
    console.error('Token generation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate token'
    });
  }
});

export default router;