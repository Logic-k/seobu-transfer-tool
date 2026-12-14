@echo off
chcp 65001 > nul
echo ============================================================
echo  2027학년도 서부교육지원청 유·초등교원 전보지원·검토 시스템
echo ============================================================
if exist "%~dp0release\서부전보지원시스템.exe" (
    start "" "%~dp0release\서부전보지원시스템.exe"
) else if exist "%~dp0dist\index.html" (
    start "" "%~dp0dist\index.html"
) else (
    echo [오류] 실행 파일이 없습니다.
    pause
)
