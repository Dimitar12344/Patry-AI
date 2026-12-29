@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "if (-not $env:OPENAI_API_KEY) { $secret = Read-Host 'OpenAI API key (hidden, Enter for local mode)' -AsSecureString; if ($secret.Length) { $env:OPENAI_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password } }; node server.cjs"
pause
