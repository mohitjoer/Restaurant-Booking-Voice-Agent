import axios from 'axios';

export class WeatherService {
  constructor() {
    this.apiKey = null;
    this.baseUrl = null;
  }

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

  getBaseUrl() {
    this.getApiKey(); 
    return this.baseUrl;
  }

 
  async getForecast(date, location = 'New Delhi,IN') {
    try {
      const apiKey = this.getApiKey();
      const baseUrl = this.getBaseUrl();
      
      const targetDate = new Date(date);
      const today = new Date();
      
      const daysFromNow = Math.ceil((targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const endpoint = daysFromNow <= 1 
        ? `${baseUrl}/weather`
        : `${baseUrl}/forecast`;

      const response = await axios.get(endpoint, {
        params: {
          q: location,
          appid: apiKey,
          units: 'metric'
        }
      });

      let weatherData;
      if (daysFromNow <= 1) {
        weatherData = response.data;
      } else {
        const forecasts = response.data.list;
        const targetTimestamp = targetDate.getTime();
        
        weatherData = forecasts.reduce((closest, current) => {
          const currentTime = new Date(current.dt * 1000).getTime();
          const closestTime = new Date(closest.dt * 1000).getTime();
          return Math.abs(currentTime - targetTimestamp) < Math.abs(closestTime - targetTimestamp)
            ? current
            : closest;
        });
      }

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

export default new WeatherService();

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
        cnt: days * 8 
      }
    });

    return response.data;
  } catch (error) {
    console.error('Weather forecast API error:', error.message);
    throw new Error('Failed to fetch weather forecast');
  }
};