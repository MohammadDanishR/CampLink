@echo off
cd /d "%~dp0"
title CampLink - Demo
if not exist "CampLink-Learn.jar" (
 echo Extract the entire ZIP before starting CampLink.
 pause
 exit /b 1
)
where java >nul 2>&1
if errorlevel 1 (
 echo Install Java JDK 17 with Add to PATH enabled, then reopen this launcher.
 echo https://learn.microsoft.com/en-us/java/openjdk/download
 pause
 exit /b 1
)
echo Wait for Started Application and open http://127.0.0.1:8080
echo After admin sign-in open http://127.0.0.1:8080/learn.html in another tab.
echo Keep this window open. Press Ctrl+C to stop and reset the demo.
echo Set a private password for the local admin account. It resets when you stop the demo.
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $secret=Read-Host 'Choose admin password (12-120 characters)' -AsSecureString; if ($secret.Length -lt 12 -or $secret.Length -gt 120) {throw 'Choose 12 to 120 characters and restart the launcher'}; $env:CAMPLINK_ADMIN_PASSWORD=[System.Net.NetworkCredential]::new('', $secret).Password; java -jar CampLink-Learn.jar --spring.profiles.active=demo,learn" 
pause
