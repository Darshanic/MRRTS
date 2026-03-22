/**
 * MRRTS Web Application Configuration
 * 
 * This file contains default configuration for the MRRTS Timetable Web App.
 * Modify values as needed for your deployment.
 */

module.exports = {
  // Server Configuration
  server: {
    port: process.env.PORT || 3000,
    host: process.env.HOST || 'localhost',
    enviroment: process.env.NODE_ENV || 'development'
  },

  // Data Files
  dataFiles: {
    trains: 'MRRTS Trains.txt',
    timetable: 'Timetable.txt'
  },

  // Train Types
  trainTypes: {
    Rajdhani: { 
      color: '#dc143c',
      speed: 'High Speed'
    },
    Shatabdi: {
      color: '#4b0082',
      speed: 'Premium Express'
    },
    Express: {
      color: '#0066cc',
      speed: 'Express'
    },
    Local: {
      color: '#6a5acd',
      speed: 'Local Service'
    }
  },

  // UI/Theme Colors
  theme: {
    primary: '#d4421a',      // Railway Red
    secondary: '#004687',    // Rail Blue
    accent: '#ffb80f',       // Gold
    light: '#f5f5f5',
    dark: '#333333'
  },

  // API Response Settings
  api: {
    maxResults: 100,
    cacheTimeout: 3600000,  // 1 hour in milliseconds
    timeout: 5000            // 5 seconds
  },

  // Logging
  logging: {
    enabled: true,
    level: 'info',           // 'error', 'warn', 'info', 'debug'
    format: 'detailed'
  },

  // Features
  features: {
    search: true,
    stationTimetable: true,
    trainDetails: true,
    filters: true,
    responsive: true
  }
};
