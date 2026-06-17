$ErrorActionPreference = "SilentlyContinue"
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
Set-Location "C:\Projects\DailyGlobeFacts"
npx tsx src/index.ts 2>&1 | Out-File -FilePath "C:\Projects\DailyGlobeFacts\bot.log" -Encoding UTF8
