@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo ============================================================
echo  서부교육지원청 전보업무 지원·검토 시스템 - AutoRAG 원문 서버
echo  기본 주소: http://127.0.0.1:8765  (홈서버 LAN용: start_autorag_server.bat --lan)
echo ============================================================
if "%1"=="--lan" (
  python server.py --lan --port 8765
) else (
  python server.py --host 127.0.0.1 --port 8765
)
pause
