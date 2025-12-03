/**
 * Weather Service
 * 
 * Provides weather forecast functionality using OpenWeatherMap API.
 * Used to give intelligent seating recommendations based on weather conditions.
 * Falls back to default data if API is unavailable.
 */

import axios from 'axios';

/**
 * WeatherService Class
 * 
 * Handles all weather-related operations including:
 * - Fetching current weather
 * - Getting forecasts for future dates
 * - Generating seating recommendations based on conditions
 */
export class WeatherService {
  constructor() {
    this.apiKey = null;
    this.baseUrl = null;
  }

  /**
   * Lazily loads and returns the API key from environment variables.
   * Logs a warning if the key is not configured.
   * 
   * @returns {string} The OpenWeatherMap API key
   */
  getApiKey() {
    if (!this.apiKey) {
      this.apiKey = process.env.WEATHER_API_KEY || '';
      this.baseUrl = process.env.WEATHER_API_URL || 'https://api.openweathermap.org/data/2.5';
      
      if (!this.apiKey) {
        console.warn('⚠️  OpenWeather API key not set! Weather features will use fallback data.');
      }
    }
    return this.apiKey;
  }

  /**
   * Returns the base URL for weather API calls.
   * Ensures API key is loaded first.
   * 
   * @returns {string} The OpenWeatherMap API base URL
   */
  getBaseUrl() {
    this.getApiKey(); 
    return this.baseUrl;
  }

  /**
   * Fetches weather forecast for a specific date and location.
   * 
   * Uses current weather API for today/tomorrow, forecast API for future dates.
   * Returns fallback data if the API call fails to ensure graceful degradation.
   * 
   * @param {Date} date - The target date for the forecast
   * @param {string} location - Location string (e.g., "New Delhi,IN")
   * @returns {Promise<Object>} Weather data including condition, temperature, and recommendation
   */
  async getForecast(date, location = 'New Delhi,IN') {
    try {
      const apiKey = this.getApiKey();
      const baseUrl = this.getBaseUrl();
      
      const targetDate = new Date(date);
      const today = new Date();
      
      // Determine which API endpoint to use based on how far in the future the date is
      const daysFromNow = Math.ceil((targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const endpoint = daysFromNow <= 1 
        ? `${baseUrl}/weather`      // Current weather for today/tomorrow
        : `${baseUrl}/forecast`;    // 5-day forecast for future dates

      const response = await axios.get(endpoint, {
        params: {
          q: location,
          appid: apiKey,
          units: 'metric'   // Use Celsius for temperature
        }
      });

      let weatherData;
      if (daysFromNow <= 1) {
        // Current weather returns data directly
        weatherData = response.data;
      } else {
        // Forecast returns a list - find the closest match to target date
        const forecasts = response.data.list;
        const targetTimestamp = targetDate.getTime();
        
        // Find the forecast entry closest to the target date/time
        weatherData = forecasts.reduce((closest, current) => {
          const currentTime = new Date(current.dt * 1000).getTime();
          const closestTime = new Date(closest.dt * 1000).getTime();
          return Math.abs(currentTime - targetTimestamp) < Math.abs(closestTime - targetTimestamp)
            ? current
            : closest;
        });
      }

      // Extract relevant weather information
      const condition = weatherData.weather[0].main.toLowerCase(); 
      const temperature = Math.round(weatherData.main.temp);       
      const description = weatherData.weather[0].description;      

      return {
        condition,
        temperature,
        description,
        humidity: weatherData.main.humidity,
        windSpeed: weatherData.wind.speed,
        recommendation: this.getSeatingRecommendation(condition, temperature)
      };
    } catch (error) {
      console.error('Weather API error:', error);

      // Return fallback data to ensure the booking flow continues
      return {
        condition: 'clear',
        temperature: 25,
        description: 'pleasant weather',
        humidity: 60,
        windSpeed: 5,
        recommendation: 'Either indoor or outdoor seating would be great!'
      };
    }
  }

  /**
   * Generates a seating recommendation based on weather conditions.
   * 
   * Considers factors like:
   * - Rain/storm conditions → Indoor
   * - Extreme temperatures → Indoor with climate control
   * - Pleasant weather → Outdoor option
   * 
   * @param {string} condition - Weather condition (e.g., "rain", "clear")
   * @param {number} temp - Temperature in Celsius
   * @returns {string} Human-readable seating recommendation
   */
  getSeatingRecommendation(condition, temp) {
    if (condition.includes('rain') || condition.includes('storm')) {
      return "It might rain on your booking date. I'd recommend our cozy indoor seating area.";
    }
    if (condition.includes('snow')) {
      return "Snow is expected! Our warm indoor area would be perfect.";
    }
    if (temp > 35) {
      return "It'll be quite hot. Our air-conditioned indoor area would be more comfortable.";
    }
    if (temp < 10) {
      return "It'll be cold outside. Indoor seating with our heating would be ideal.";
    }
    if (condition.includes('clear') || condition.includes('sun')) {
      return "Perfect weather for outdoor dining! Would you like a table on our patio?";
    }
    return "The weather looks pleasant. Would you prefer indoor or outdoor seating?";
  }
}

// Export singleton instance for use across the application
export default new WeatherService();

/**
 * Standalone function to get current weather for a location.
 * Alternative to using the class-based service.
 * 
 * @param {string} location - Location string (e.g., "New Delhi,IN")
 * @returns {Promise<Object>} Raw weather data from API
 */
export const getWeather = async (location) => {
  try {
    const apiKey = process.env.WEATHER_API_KEY;
    const apiUrl = process.env.WEATHER_API_URL || 'https://api.openweathermap.org/data/2.5';
    
    if (!apiKey) {
      throw new Error('Weather API key not configured');
    }

    const response = await axios.get(`${apiUrl}/weather`, {
      params: {
        q: location,
        appid: apiKey,
        units: 'metric'
      }
    });

    return response.data;
  } catch (error) {
    console.error('Weather API error:', error.message);
    throw new Error('Failed to fetch weather data');
  }
};

/**
 * Standalone function to get weather forecast for a location.
 * 
 * @param {string} location - Location string
 * @param {number} days - Number of days to forecast (max 5 for free tier)
 * @returns {Promise<Object>} Forecast data from API
 */
export const getForecast = async (location, days = 5) => {
  try {
    const apiKey = process.env.WEATHER_API_KEY;
    const apiUrl = process.env.WEATHER_API_URL || 'https://api.openweathermap.org/data/2.5';
    
    if (!apiKey) {
      throw new Error('Weather API key not configured');
    }

    const response = await axios.get(`${apiUrl}/forecast`, {
      params: {
        q: location,
        appid: apiKey,
        units: 'metric',
        cnt: days * 8   // API returns 3-hour intervals, 8 per day
      }
    });

    return response.data;
  } catch (error) {
    console.error('Weather forecast API error:', error.message);
    throw new Error('Failed to fetch weather forecast');
  }
};