@echo off
chcp 65001 >nul
title Publish Iron Curtain to GitHub
powershell -NoProfile -ExecutionPolicy Bypass -File "C:\Users\HP\Documents\deepseek-harness\default-workspace\iron-curtain\publish-github.ps1"
if errorlevel 1 pause
