# MRRTS Web App - Quick Start Guide

## 🚀 Getting Started in 5 Minutes

### Step 1: Check Prerequisites ✅
You need Node.js installed. If you don't have it:
1. Visit: https://nodejs.org/
2. Download the LTS version
3. Install with default settings
4. Verify installation - open PowerShell/CMD and type: `node --version`

### Step 2: Automatic Setup (Easiest)

#### Option A: Using PowerShell (Recommended for Windows Users)
1. Open PowerShell as Administrator
2. Navigate to the MRRTS folder:
   ```powershell
   cd e:\MRRTS
   ```
3. Run the setup script:
   ```powershell
   .\setup.ps1
   ```

#### Option B: Using Command Prompt (CMD)
1. Open Command Prompt (cmd.exe)
2. Navigate to the MRRTS folder:
   ```cmd
   cd e:\MRRTS
   ```
3. Run the setup script:
   ```cmd
   setup.bat
   ```

#### Option C: Manual Setup
1. Open PowerShell/CMD in the MRRTS folder
2. Run:
   ```
   npm install
   ```

### Step 3: Start the Web Server

After setup completes, run:
```
npm start
```

You'll see output like:
```
🚂 MRRTS Timetable Server running at http://localhost:3000
📊 Data loaded: 55 trains, 107 stations
```

### Step 4: Open in Browser 🌐

Click the link or open your browser to:
```
http://localhost:3000
```

That's it! The MRRTS Timetable website is now running! 🎉

---

## 📱 Using the Website

### 1. **Browse Trains** 🚂
- Click the "Trains" tab
- See all trains in the network
- Filter by type: Rajdhani, Shatabdi, Express, Local
- Click any train to see detailed timetable

### 2. **Check Station Times** 🏢
- Click the "Stations" tab
- Select a station from dropdown
- See all trains arriving/departing
- Trains are sorted by arrival time

### 3. **Search** 🔍
- Click the "Search" tab
- Type a train number (e.g., 22126)
- Or type train name (e.g., Varuna Express)
- Or type station name (e.g., Mandya)
- Press Enter or click Search button

---

## 🛠️ Troubleshooting

### "npm: command not found"
→ Node.js is not installed. Visit https://nodejs.org/ and install it.

### "Port 3000 already in use"
→ Close other applications using port 3000, or:
```powershell
$env:PORT=3001; npm start
```
Then visit: `http://localhost:3001`

### "Cannot find module 'express'"
→ npm dependencies not installed:
```
npm install
```

### "Data not loading"
→ Make sure these files exist in the MRRTS folder:
- `MRRTS Trains.txt`
- `Timetable.txt`

### Website shows blank/errors
→ Check browser console (F12 key):
1. Press F12
2. Click "Console" tab
3. Look for error messages
4. The server PowerShell window may also show errors

---

## 🎨 Features Overview

| Feature | Description |
|---------|------------|
| **Train Listings** | Browse all 55+ trains with details |
| **Type Filtering** | Filter by Rajdhani, Shatabdi, Express, Local |
| **Station Timetables** | View all trains at any of 107 stations |
| **Search** | Find trains by number, name, or station |
| **Responsive Design** | Works on desktop, tablet, and mobile |
| **Professional UI** | Similar to indiarailinfo.com |

---

## 🌐 Access from Other Computers

To access the website from another computer on the same network:

1. Find your computer's IP address:
   ```powershell
   ipconfig
   ```
   (Look for "IPv4 Address" under your network, e.g., 192.168.1.100)

2. On the other computer, open browser to:
   ```
   http://YOUR_IP_ADDRESS:3000
   ```

---

## 📝 Advanced Settings

### Change Port Number
```powershell
$env:PORT=8080; npm start
```
Then access at: `http://localhost:8080`

### Stop the Server
- Press `Ctrl+C` in the PowerShell/CMD window

### View Server Logs
- Check the PowerShell/CMD window where you ran `npm start`

---

## 📧 Need Help?

- **Installation Issues?** Check the `README.md` file for detailed documentation
- **Data Problems?** Verify `MRRTS Trains.txt` and `Timetable.txt` are present
- **Browser Issues?** Try a different browser (Chrome/Edge work best)
- **Performance?** Close other applications to free up resources

---

## 🎯 What's Next?

Now that you have the web app running, you can:

1. ✅ **Test the interface** - Browse trains and stations
2. ✅ **Share the URL** - Let others on your network access it
3. ✅ **Deploy it** - Host it on a server for wider access
4. ✅ **Customize it** - Edit `public/styles.css` to change colors/styling
5. ✅ **Extend it** - Add more features to the `server.js` and `public/app.js`

---

## 🚀 Deployment (Optional)

To make this website publicly accessible:

### Free Options:
1. **Heroku** - Deploy Node.js apps for free
2. **Railway.app** - Modern Node.js hosting
3. **Replit** - Cloud development environment
4. **Vercel** - For static hosting (requires modifications)

### Paid Options:
1. **AWS** - Scalable cloud hosting
2. **DigitalOcean** - Affordable VPS
3. **Linode** - Fast, reliable hosting

---

**Ready to get started? Run the setup script and open http://localhost:3000! 🎉**

For detailed technical information, see `README.md`
