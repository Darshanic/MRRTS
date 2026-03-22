# MRRTS Timetable Web Application

A modern web application for browsing trains and timetables on the Mandya Rapid Rail Transit System (MRRTS), styled similar to indiarailinfo.com.

## Features

✨ **Modern Interface**
- Clean, responsive design similar to indiarailinfo.com
- Real-time train and timetable information
- Mobile-friendly layout

🚂 **Train Search & Browse**
- View all trains running on the MRRTS network
- Filter by train type (Rajdhani, Shatabdi, Express, Local)
- Search trains by number, name, or route
- Detailed train timetables with station stops

🏢 **Station Information**
- Browse all stations on the network
- View timetable for any station
- Sort trains by arrival time

🔍 **Advanced Search**
- Search by train number (e.g., 22126)
- Search by train name (e.g., Varuna Express)
- Search by station name
- Real-time results

## Prerequisites

- Node.js (v14 or higher)
- npm (Node Package Manager)

## Installation

1. **Clone/Navigate to the project directory:**
   ```bash
   cd e:\MRRTS
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

## Running the Application

1. **Start the server:**
   ```bash
   npm start
   ```
   
   Or use:
   ```bash
   node server.js
   ```

2. **Open your browser:**
   - Visit: `http://localhost:3000`
   - The application will load with all MRRTS trains and stations

## Project Structure

```
MRRTS/
├── server.js                 # Express server & API endpoints
├── package.json             # Node.js dependencies
├── public/
│   ├── index.html          # Main HTML page
│   ├── styles.css          # Styling (CSS)
│   └── app.js              # Frontend JavaScript
├── MRRTS Trains.txt        # Train data source
├── Timetable.txt           # Station timetable data source
└── README.md               # This file
```

## API Endpoints

The application provides RESTful API endpoints:

- `GET /api/trains` - Get all trains (supports `?search=` and `?type=` query params)
- `GET /api/trains/:trainNo` - Get specific train details
- `GET /api/stations` - Get list of all stations
- `GET /api/stations/:stationName` - Get timetable for a station
- `GET /api/health` - Health check endpoint

## Usage

### Browse Trains
1. Click on the **"Trains"** tab
2. Use the filter buttons to filter by train type
3. Click on any train card to view detailed timetable

### Check Station Timetable
1. Click on the **"Stations"** tab
2. Select a station from the dropdown
3. View all trains arriving/departing from that station

### Search Trains
1. Click on the **"Search"** tab
2. Enter a train number, name, or station
3. View matching results

## Data Format

### Train Data
Parsed from `MRRTS Trains.txt` with the following structure:
- Train Number (5 digits)
- Train Name
- Origin Station
- Destination Station
- Station Stops with Arrival/Departure times
- Train Type (Rajdhani, Shatabdi, Express, Local)

### Timetable Data
Parsed from `Timetable.txt` with the following structure:
- Station Name
- Train services at each station
- Arrival and Departure times
- Days of operation

## Styling

The application uses a professional color scheme:
- **Primary Color**: Railway Red (#d4421a)
- **Secondary Color**: Rail Blue (#004687)
- **Accent Color**: Gold (#ffb80f)

Responsive breakpoints:
- Desktop: Full layout
- Tablet: Adjusted grid columns
- Mobile: Single column layout

## Browser Compatibility

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Mobile browsers (iOS Safari, Chrome Android)

## Troubleshooting

**Port already in use:**
```bash
# Use a different port
PORT=3001 npm start
```

**Data not loading:**
- Ensure `MRRTS Trains.txt` and `Timetable.txt` are in the project directory
- Check browser console for errors (F12)
- Verify server is running with no errors

**Station/Train not found:**
- Check spelling in search
- Station names are case-insensitive
- Train numbers should be 5 digits

## Future Enhancements

- Real-time delay updates
- Seat availability checking
- Booking integration
- User preferences & saved trips
- SMS/Email notifications
- Export timetable to PDF/Calendar
- Multi-language support

## License

MIT License - Free to use and modify

## Support

For issues or suggestions, contact the MRRTS administration.

---

**MRRTS - Mandya Rapid Rail Transit System**
*Connecting Mandya district with fast, reliable train services since 2025*
