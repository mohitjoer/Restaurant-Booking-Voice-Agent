import Booking from "../models/Booking.model.js";


export default class BookingService {
    static async createBooking(data) {
        return Booking.create(data);
    }
    static async getBookings(filters = {}) {
        return Booking.find(filters).sort({ bookingDate: 1, bookingTime: 1 });
    }

    static async getBookingById(id) {
        return Booking.findById(id);
    }


    static async updateBooking(id, data) {
        return Booking.findByIdAndUpdate(id, data, { new: true });
    }


    static async deleteBooking(id) {
        return Booking.findByIdAndDelete(id);
    }
}
