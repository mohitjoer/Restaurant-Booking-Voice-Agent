import mongoose from 'mongoose';

/**
 * Booking Schema
 * 
 * This defines the structure for restaurant bookings in MongoDB.
 * I designed it to capture everything needed for a complete booking experience:
 * - Customer details (name, contact)
 * - Booking specifics (date, time, party size)
 * - Preferences (cuisine, seating)
 * - Weather data (for historical context and recommendations)
 * - Status tracking (pending -> confirmed -> cancelled)
 * 
 * The weather info is embedded rather than referenced because:
 * 1. It's a snapshot at booking time (historical record)
 * 2. No need for separate weather collection
 * 3. Faster queries (no joins)
 */
const bookingSchema = new mongoose.Schema({
  // Auto-generated booking ID (e.g., BKG1701234567890)
  // Using timestamp ensures uniqueness and gives us chronological ordering
  bookingId: {
    type: String,
    required: true,
    unique: true,
    default: () => `BKG${Date.now()}`
  },
  // Customer information
  customerName: { type: String, required: true },
  customerEmail: { type: String }, // Optional but recommended for confirmations
  customerPhone: { type: String }, // Optional
  // Party size - limited to 20 for practical restaurant capacity
  numberOfGuests: { type: Number, required: true, min: 1, max: 20 },
  // When they want to dine
  bookingDate: { type: Date, required: true },
  bookingTime: { type: String, required: true }, // Format: "19:00" (24-hour)
  // Cuisine preference - helps kitchen prepare and suggests menu
  cuisinePreference: { 
    type: String, 
    enum: ['Italian', 'Chinese', 'Indian', 'Mexican', 'Japanese', 'Any'],
    default: 'Any'
  },
  // Any special requests (birthday, anniversary, dietary restrictions, etc.)
  specialRequests: { type: String },
  // Weather data at booking time - helps with seating recommendations
  // This is a snapshot, not a reference, because weather changes
  weatherInfo: {
    condition: String,        // e.g., "Clear", "Rain", "Cloudy"
    temperature: Number,      // in Celsius
    description: String,      // Human-readable description
    fetchedAt: Date          // When we got this data
  },
  // Indoor vs outdoor - influenced by weather but customer has final say
  seatingPreference: { 
    type: String, 
    enum: ['indoor', 'outdoor', 'any'],
    default: 'any'
  },
  // Booking status lifecycle: pending -> confirmed (or cancelled)
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled'],
    default: 'pending'
  }
}, {
  // Automatically adds createdAt and updatedAt fields
  timestamps: true
});

// Indexes for performance optimization
// These make queries much faster when searching by date/time or email
bookingSchema.index({ bookingDate: 1, bookingTime: 1 }); // Compound index for date+time lookups
bookingSchema.index({ customerEmail: 1 });                // For finding customer's bookings

export default mongoose.model('Booking', bookingSchema);