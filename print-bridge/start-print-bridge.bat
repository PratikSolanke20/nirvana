@echo off
title Cafe Nirvana - Thermal Print Bridge
echo Starting Cafe Nirvana Thermal Print Bridge...
echo Kitchen Printer IP: 192.168.1.251 (RP3200 plus)
echo Billing USB Share : THERMAL
echo.
node "%~dp0server.js"
pause
