/**
 * Booking Service
 * 
 * Provides CRUD operations for restaurant bookings.
 * Acts as a data access layer between controllers/routes and the MongoDB database.
 * All methods are static for easy access without instantiation.
 */

import Booking from "../models/Booking.model.js";

export default class BookingService {
    /**
     * Creates a new booking in the database.
     * Automatically generates a unique bookingId via the model's pre-save hook.
     * 
     * @param {Object} data - Booking data including customerName, date, time, guests, etc.
     * @returns {Promise<Document>} The created booking document
     */
    static async createBooking(data) {
        return Booking.create(data);
    }

    /**
     * Retrieves all bookings matching the given filters.
     * Results are sorted by date and time for chronological display.
     * 
     * @param {Object} filters - MongoDB query filters (e.g., { status: 'confirmed' })
     * @returns {Promise<Document[]>} Array of booking documents
     */
    static async getBookings(filters = {}) {
        return Booking.find(filters).sort({ bookingDate: 1, bookingTime: 1 });
    }

    /**
     * Retrieves a single booking by its MongoDB ObjectId.
     * 
     * @param {string} id - MongoDB ObjectId
     * @returns {Promise<Document|null>} The booking document or null if not found
     */
    static async getBookingById(id) {
        return Booking.findById(id);
    }

    /**
     * Updates an existing booking with new data.
     * Returns the updated document (not the original).
     * 
     * @param {string} id - MongoDB ObjectId
     * @param {Object} data - Fields to update
     * @returns {Promise<Document|null>} The updated booking document
     */
    static async updateBooking(id, data) {
        return Booking.findByIdAndUpdate(id, data, { new: true });
    }

    /**
     * Permanently deletes a booking from the database.
     * Consider using updateBooking to set status='cancelled' instead for audit trails.
     * 
     * @param {string} id - MongoDB ObjectId
     * @returns {Promise<Document|null>} The deleted booking document
     */
    static async deleteBooking(id) {
        return Booking.findByIdAndDelete(id);
    }
}
