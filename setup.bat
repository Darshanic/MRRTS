@echo off
REM MRRTS Web App - Quick Setup Script for Windows

echo.
echo ================================
echo   MRRTS Timetable Web App Setup
echo ================================
echo.

REM Check if Node.js is installed
echo Checking Node.js installation...
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js is not installed!
    echo Please install Node.js from https://nodejs.org/
    echo Then run this script again.
    pause
    exit /b 1
)

echo Node.js found: 
node --version

echo.
echo Installing npm dependencies...
call npm install

if errorlevel 1 (
    echo ERROR: npm install failed!
    pause
    exit /b 1
)

echo.
echo ================================
echo      Setup Complete!
echo ================================
echo.
echo To start the application, run:
echo   npm start
echo.
echo Then open your browser to:
echo   http://localhost:3000
echo.
pause
