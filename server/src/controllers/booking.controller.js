import BookingService from "../services/booking.service.js";
import weatherService from "../services/weather.service.js";

/**
 * Booking Controller
 * 
 * Handles all HTTP requests related to restaurant bookings.
 * This is the "traffic controller" - it receives requests, validates them,
 * calls the appropriate services, and sends back responses.
 * 
 * I separated this from the service layer to keep concerns separate:
 * - Controller: HTTP stuff (req/res, status codes)
 * - Service: Business logic (database operations)
 */

export default class BookingController {
  /**
   * Create a new booking
   * 
   * This is where the magic happens! The agent calls this endpoint
   * after collecting all the info from the user.
   * 
   * Steps:
   * 1. Validate required fields
   * 2. Fetch weather for the booking date
   * 3. Suggest seating based on weather
   * 4. Save to database
   * 5. Return success response
   */
  static async create(req, res, next) {
    try {
      const bookingData = req.body;

      // Quick validation - make sure we have the essentials
      // The agent should handle this, but we double-check for safety
      if (!bookingData.customerName || !bookingData.numberOfGuests || 
          !bookingData.bookingDate || !bookingData.bookingTime) {
        return res.status(400).json({ 
          error: 'Missing required fields: customerName, numberOfGuests, bookingDate, bookingTime' 
        });
      }

      // Fetch real-time weather data
      // This is a MUST-HAVE requirement - we need actual API data, not random responses
      const weather = await weatherService.getForecast(
        new Date(bookingData.bookingDate),
        process.env.WEATHER_LOCATION || 'New Delhi,IN'
      );

      bookingData.weatherInfo = {
        condition: weather.condition,
        temperature: weather.temperature,
        description: weather.description,
        fetchedAt: new Date()
      };

      // Smart seating suggestion based on weather conditions
      // This is one of the cool features - we actually use the weather data!
      if (!bookingData.seatingPreference || bookingData.seatingPreference === 'any') {
        // Indoor if: rainy, too hot (>35°C), or too cold (<10°C)
        if (weather.condition.includes('rain') || weather.temperature > 35 || weather.temperature < 10) {
          bookingData.seatingPreference = 'indoor';
        } 
        // Outdoor if: clear or sunny weather
        else if (weather.condition.includes('clear') || weather.condition.includes('sun')) {
          bookingData.seatingPreference = 'outdoor';
        }
      }

      // Save to database
      const booking = await BookingService.createBooking(bookingData);
      
      // Send success response with booking details and weather recommendation
      // The agent will use this to confirm with the user
      res.status(201).json({
        success: true,
        booking,
        weatherRecommendation: weather.recommendation
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get all bookings (with optional filters)
   * 
   * Supports filtering by:
   * - status (pending/confirmed/cancelled)
   * - date (specific day)
   * 
   * This would be useful for an admin dashboard
   */
  static async getAll(req, res, next) {
    try {
      const { status, date } = req.query;
      const filters = {};
      
      // Build filter object based on query params
      if (status) filters.status = status;
      
      // Date filtering - match entire day (00:00:00 to 23:59:59)
      if (date) {
        const targetDate = new Date(date);
        filters.bookingDate = {
          $gte: new Date(targetDate.setHours(0, 0, 0, 0)),
          $lt: new Date(targetDate.setHours(23, 59, 59, 999))
        };
      }

      const bookings = await BookingService.getBookings(filters);
      res.json({ success: true, count: bookings.length, bookings });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get a single booking by ID
   * 
   * Useful for viewing booking details or sending confirmation emails
   */
  static async getOne(req, res, next) {
    try {
      const booking = await BookingService.getBookingById(req.params.id);
      if (!booking) {
        return res.status(404).json({ error: 'Booking not found' });
      }
      res.json({ success: true, booking });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update a booking
   * 
   * Could be used to:
   * - Change booking time
   * - Update party size
   * - Modify special requests
   * - Change status (confirm/cancel)
   */
  static async update(req, res, next) {
    try {
      const updated = await BookingService.updateBooking(req.params.id, req.body);
      if (!updated) {
        return res.status(404).json({ error: 'Booking not found' });
      }
      res.json({ success: true, booking: updated });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete (cancel) a booking
   * 
   * In production, you might want to soft-delete (set status to 'cancelled')
   * instead of actually deleting the record. But for this assignment,
   * hard delete is fine.
   */
  static async delete(req, res, next) {
    try {
      const deleted = await BookingService.deleteBooking(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: 'Booking not found' });
      }
      res.json({ success: true, message: "Booking deleted" });
    } catch (error) {
      next(error);
    }
  }
}