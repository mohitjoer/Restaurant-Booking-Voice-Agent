import { Router } from "express";
import weatherService from "../services/weather.service.js";

const router = Router();

router.get("/", async (req, res, next) => {
    try {
        const { location } = req.query;
        
        const weather = await weatherService.getForecast(
            new Date(), // Current date
            location || process.env.WEATHER_LOCATION || 'New Delhi,IN'
        );

        res.json({
            success: true,
            weather
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/weather/forecast
 * 
 * Get weather forecast for a specific date and location
 * 
 * Query params:
 * - date: ISO date string (e.g., "2024-12-15")
 * - location: City,Country code (e.g., "Mumbai,IN")
 */
router.get("/forecast", async (req, res, next) => {
    try {
        const { date, location } = req.query;
        
        if (!date) {
            return res.status(400).json({ 
                error: 'Date parameter is required' 
            });
        }

        const weather = await weatherService.getForecast(
            new Date(date),
            location || process.env.WEATHER_LOCATION || 'New Delhi,IN'
        );

        res.json({
            success: true,
            weather
        });
    } catch (error) {
        next(error);
    }
});

export default router;
